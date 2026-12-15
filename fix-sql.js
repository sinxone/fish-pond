const fs = require('fs');
const path = require('path');
const dir = __dirname;

let schema = fs.readFileSync(path.join(dir, 'schema-mysql.sql'), 'utf8');
// 去掉 BOM
if (schema.charCodeAt(0) === 0xFEFF) schema = schema.slice(1);
// JSON 列去掉 DEFAULT 'xxx'，改为可空
schema = schema.replace(/JSON DEFAULT '[^']*'/g, 'JSON');
fs.writeFileSync(path.join(dir, 'schema-mysql.sql'), schema, 'utf8');
console.log('Schema fixed: JSON DEFAULT removed');

// Verify
const check = fs.readFileSync(path.join(dir, 'schema-mysql.sql'), 'utf8');
const remaining = (check.match(/JSON DEFAULT/g) || []).length;
console.log('Remaining JSON DEFAULT: ' + remaining);
