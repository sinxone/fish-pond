const mysql = require('mysql2/promise');

const DB_CONFIG = {
  host: 'gateway01.ap-guangzhou.tencentcloud.pingkai.cn',
  port: 4000,
  user: '3Wv7Zomp3sLh3MW.root',
  password: 'qQiL8YBWYNzc3ugZ',
  ssl: { rejectUnauthorized: false },
  connectTimeout: 10000,
};

async function main() {
  const conn = await mysql.createConnection(DB_CONFIG);

  // 1. 查看所有数据库
  console.log('=== SHOW DATABASES ===');
  try {
    const [dbs] = await conn.query('SHOW DATABASES');
    dbs.forEach(d => console.log('  ' + d.Database));
  } catch (e) { console.log('  失败: ' + e.message); }

  // 2. 尝试建库
  console.log('\n=== CREATE DATABASE fish_pond ===');
  try {
    await conn.query('CREATE DATABASE fish_pond');
    console.log('  建库成功！');
  } catch (e) { console.log('  失败: ' + e.message); }

  // 3. 切换到 fish_pond 建表
  console.log('\n=== USE fish_pond + 建表 ===');
  try {
    await conn.query('USE fish_pond');
    console.log('  USE 成功');
    // 建一张小表测试
    await conn.query('CREATE TABLE test_ping (id INT PRIMARY KEY, name VARCHAR(50))');
    console.log('  建表成功！');
  } catch (e) { console.log('  失败: ' + e.message); }

  await conn.end();
}

main();
