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
  await conn.query('USE fish_pond');

  // 1. 补 category_code 列
  console.log('=== 补列 ===');
  try {
    await conn.query("ALTER TABLE product_catalog ADD COLUMN IF NOT EXISTS category_code VARCHAR(20)");
    console.log('  product_catalog.category_code 已添加');
  } catch (e) { console.log('  ' + e.message.substring(0, 100)); }

  // 2. 重新导入 product_catalog 数据
  console.log('\n=== 重新导入 product_catalog ===');
  let data = fs.readFileSync(path.join(__dirname, 'migrate-data.sql'), 'utf8');
  if (data.charCodeAt(0) === 0xFEFF) data = data.slice(1);
  data = data.replace(/\[(\w+)\]/g, '`$1`');

  // 只提取 product_catalog 的 INSERT 语句
  const stmts = data.split(';').map(s => s.trim()).filter(s => s && s.includes('product_catalog'));
  for (const stmt of stmts) {
    try {
      await conn.query(stmt);
      console.log('  成功');
    } catch (e) {
      console.log('  错误: ' + e.message.substring(0, 120));
    }
  }

  // 3. 重新导入 admin_regions（检查是否有数据）
  console.log('\n=== 重新导入 admin_regions ===');
  const regionStmts = data.split(';').map(s => s.trim()).filter(s => s && s.includes('admin_regions'));
  let regionOk = 0;
  for (const stmt of regionStmts) {
    try {
      await conn.query(stmt);
      regionOk++;
    } catch (e) {
      console.log('  错误: ' + e.message.substring(0, 120));
    }
  }
  console.log(`  ${regionOk} 条语句成功`);

  // 4. 验证全部表
  console.log('\n=== 验证 ===');
  const tables = ['customers', 'admin_regions', 'product_catalog', 'product_categories',
    'customer_options', 'status_machines', 'water_metrics', 'users', 'products',
    'brands', 'fish_species', 'pond_options', 'action_options', 'origin_groups',
    'trigger_reasons', 'taboo_rules', 'medication_spec', 'patrol_issue_types',
    'water_metrics', 'ledger_sub_types', 'system_config', 'risk_rules',
    'product_units', 'customer_tags'];
  let total = 0;
  for (const t of tables) {
    try {
      const [rows] = await conn.query(`SELECT COUNT(*) as cnt FROM \`${t}\``);
      total += rows[0].cnt;
      console.log(`  ${t}: ${rows[0].cnt} 行`);
    } catch (e) {
      console.log(`  ${t}: 失败`);
    }
  }
  console.log(`\n总行数: ${total}`);

  await conn.end();
}

main();
