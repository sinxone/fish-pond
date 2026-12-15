const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

const DB_CONFIG = {
  host: 'gateway01.ap-guangzhou.tencentcloud.pingkai.cn',
  port: 4000,
  user: '3Wv7Zomp3sLh3MW.root',
  password: 'qQiL8YBWYNzc3ugZ',
  ssl: { rejectUnauthorized: false },
  multipleStatements: true,
  connectTimeout: 15000,
};

async function main() {
  const conn = await mysql.createConnection(DB_CONFIG);

  // 1. 建库
  console.log('=== CREATE DATABASE fish_pond ===');
  try {
    await conn.query('CREATE DATABASE IF NOT EXISTS fish_pond');
    console.log('  成功');
  } catch (e) { console.log('  失败: ' + e.message); process.exit(1); }

  // 2. 切换库
  await conn.query('USE fish_pond');

  // 3. 建表
  console.log('\n=== 建表：39 张表 ===');
  let schema = fs.readFileSync(path.join(__dirname, 'schema-mysql.sql'), 'utf8');
  // 去掉 BOM
  if (schema.charCodeAt(0) === 0xFEFF) schema = schema.slice(1);
  try {
    await conn.query(schema);
    console.log('  全部建表成功');
  } catch (e) {
    console.log('  部分错误: ' + e.message.substring(0, 200));
    // 继续执行（可能部分表已存在）
  }

  // 4. 导入数据
  console.log('\n=== 导入数据 ===');
  let data = fs.readFileSync(path.join(__dirname, 'migrate-data.sql'), 'utf8');
  if (data.charCodeAt(0) === 0xFEFF) data = data.slice(1);
  // 替换 [col] 为 `col`
  data = data.replace(/\[(\w+)\]/g, '`$1`');
  try {
    const [result] = await conn.query(data);
    console.log('  数据导入完成');
  } catch (e) {
    console.log('  部分错误: ' + e.message.substring(0, 200));
  }

  // 5. 验证
  console.log('\n=== 验证 ===');
  const tables = ['customers', 'admin_regions', 'product_catalog', 'product_categories',
    'customer_options', 'status_machines', 'water_metrics', 'users', 'products', 'brands'];
  for (const t of tables) {
    try {
      const [rows] = await conn.query(`SELECT COUNT(*) as cnt FROM \`${t}\``);
      console.log(`  ${t}: ${rows[0].cnt} 行`);
    } catch (e) {
      console.log(`  ${t}: 失败 - ${e.message.substring(0, 60)}`);
    }
  }

  await conn.end();
  console.log('\n=== 迁移完成 ===');
}

main();
