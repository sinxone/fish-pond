const mysql = require('mysql2/promise');

async function main() {
  const conn = await mysql.createConnection({
    host: 'gateway01.ap-guangzhou.tencentcloud.pingkai.cn',
    port: 4000,
    user: '3Wv7Zomp3sLh3MW.root',
    password: 'YSMElhyVWwRzKT47',
    database: 'fish_pond',
    ssl: { rejectUnauthorized: false },
    connectTimeout: 10000,
  });
  console.log('连接成功');

  const [rows] = await conn.query('SELECT COUNT(*) as cnt FROM customers');
  console.log('customers:', rows[0].cnt, '行');

  const [rows2] = await conn.query('SELECT COUNT(*) as cnt FROM admin_regions');
  console.log('admin_regions:', rows2[0].cnt, '行');

  await conn.end();
}

main().catch(e => console.log('失败:', e.message));
