/**
 * Supabase 兼容 REST API 中间层 → 平凯云 MySQL
 *
 * 小程序代码几乎不改，只改 state-store.js 里的 URL
 *
 * 启动：node server.js
 * 端口：3000
 */

const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
app.use(cors());
app.use(express.json());

// ===== 配置 =====
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || 'fish-pond-dev-key';

// 平凯云 MySQL 连接配置
const DB_CONFIG = {
  host: process.env.DB_HOST || 'gateway01.ap-guangzhou.tencentcloud.pingkai.cn',
  port: Number(process.env.DB_PORT) || 4000,
  user: process.env.DB_USER || '3Wv7Zomp3sLh3MW.root',
  password: process.env.DB_PASSWORD || 'YSMElhyVWwRzKT47',
  database: process.env.DB_NAME || 'fish_pond',
  ssl: { rejectUnauthorized: false }, // 平凯云 SSL
};

// 连接池
const pool = mysql.createPool({
  ...DB_CONFIG,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// ===== 认证中间件 =====
app.use((req, res, next) => {
  const key = req.headers['apikey'] || req.headers['x-api-key'] || '';
  if (key !== API_KEY) {
    return res.status(401).json({ error: 'Invalid API key' });
  }
  next();
});

// ===== 解析 Supabase 风格查询参数 =====

// 解析 select 参数 → 列名数组
function parseSelect(select) {
  if (!select || select === '*') return null; // null = SELECT *
  return select.split(',').map(s => s.trim());
}

// 解析 order 参数 → { column, direction }
function parseOrder(order) {
  if (!order) return null;
  const parts = order.split('.');
  const column = parts[0];
  const direction = (parts[1] || 'asc').toUpperCase();
  return { column, direction };
}

// 解析 where 过滤参数 → { conditions: [{ column, op, value }], params: [] }
function parseFilters(query) {
  const conditions = [];
  const params = [];
  const skipParams = new Set(['select', 'order', 'limit', 'offset', 'apikey']);

  for (const [key, value] of Object.entries(query)) {
    if (skipParams.has(key)) continue;

    // 解析操作符：key=eq.value, key=neq.value, key=like.value, key=in.(v1,v2)
    let op = '=';
    let val = value;

    if (value.startsWith('eq.')) {
      op = '='; val = value.slice(3);
    } else if (value.startsWith('neq.')) {
      op = '!='; val = value.slice(4);
    } else if (value.startsWith('like.')) {
      op = 'LIKE'; val = value.slice(5);
    } else if (value.startsWith('in.')) {
      op = 'IN'; val = value.slice(3);
    } else if (value.startsWith('gte.')) {
      op = '>='; val = value.slice(4);
    } else if (value.startsWith('lte.')) {
      op = '<='; val = value.slice(4);
    } else if (value.startsWith('gt.')) {
      op = '>'; val = value.slice(3);
    } else if (value.startsWith('lt.')) {
      op = '<'; val = value.slice(3);
    }

    if (op === 'IN') {
      // in.(v1,v2,v3) → IN (?, ?, ?)
      const vals = val.slice(1, -1).split(',').map(v => v.trim());
      const placeholders = vals.map(() => '?').join(', ');
      conditions.push(`${key} ${op} (${placeholders})`);
      params.push(...vals);
    } else {
      conditions.push(`${key} ${op} ?`);
      params.push(val);
    }
  }

  return { conditions, params };
}

// ===== 路由 =====

// GET /rest/v1/:table?select=*&order=created_at.desc&id=eq.5&limit=100
app.get('/rest/v1/:table', async (req, res) => {
  try {
    const table = req.params.table;
    const query = req.query;

    const columns = parseSelect(query.select);
    const order = parseOrder(query.order);
    const { conditions, params } = parseFilters(query);
    const limit = query.limit ? Number(query.limit) : null;
    const offset = query.offset ? Number(query.offset) : 0;

    // 构建 SQL
    let sql = `SELECT ${columns ? columns.join(', ') : '*'} FROM ${table}`;
    if (conditions.length) {
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }
    if (order) {
      sql += ` ORDER BY ${order.column} ${order.direction}`;
    }
    if (limit) {
      sql += ` LIMIT ${limit}`;
      if (offset) sql += ` OFFSET ${offset}`;
    }

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('GET error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /rest/v1/:table
app.post('/rest/v1/:table', async (req, res) => {
  try {
    const table = req.params.table;
    const body = req.body;

    // 构建 INSERT
    const cols = Object.keys(body);
    const vals = Object.values(body);
    const placeholders = cols.map(() => '?').join(', ');

    const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`;
    const [result] = await pool.query(sql, vals);

    // 返回 Location 头（小程序 insertRow 解析新 ID）
    const newId = result.insertId;
    res.set('Location', `/rest/v1/${table}?id=eq.${newId}`);
    res.status(201).json(body);
  } catch (err) {
    console.error('POST error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /rest/v1/:table?id=eq.5
app.patch('/rest/v1/:table', async (req, res) => {
  try {
    const table = req.params.table;
    const body = req.body;
    const query = req.query;

    const { conditions, params } = parseFilters(query);
    if (!conditions.length) {
      return res.status(400).json({ error: 'PATCH requires WHERE clause (e.g. ?id=eq.5)' });
    }

    // 构建 UPDATE
    const setClause = Object.keys(body).map(k => `${k} = ?`).join(', ');
    const setValues = Object.values(body);

    const sql = `UPDATE ${table} SET ${setClause} WHERE ${conditions.join(' AND ')}`;
    const [result] = await pool.query(sql, [...setValues, ...params]);

    res.json({ updated: result.affectedRows });
  } catch (err) {
    console.error('PATCH error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /rest/v1/:table?id=eq.5
app.delete('/rest/v1/:table', async (req, res) => {
  try {
    const table = req.params.table;
    const query = req.query;

    const { conditions, params } = parseFilters(query);
    if (!conditions.length) {
      return res.status(400).json({ error: 'DELETE requires WHERE clause' });
    }

    const sql = `DELETE FROM ${table} WHERE ${conditions.join(' AND ')}`;
    const [result] = await pool.query(sql, params);

    res.status(204).send();
  } catch (err) {
    console.error('DELETE error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ===== 启动 =====
app.listen(PORT, () => {
  console.log(`REST API running on http://localhost:${PORT}/rest/v1`);
  console.log(`MySQL → ${DB_CONFIG.host}:${DB_CONFIG.port}/${DB_CONFIG.database}`);
});
