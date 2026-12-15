// ID 生成
function uid(prefix) {
  return (prefix || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// 今日日期
function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// 金额格式化
function money(n) {
  if (n === '' || n == null) return '—';
  const num = Number(n);
  if (isNaN(num)) return '—';
  return num.toFixed(2);
}

// 角色定义
const ROLES = [
  { id: 'admin', name: '管理员' },
  { id: 'operator', name: '操作员' },
  { id: 'viewer', name: '查看者' },
];

// 可授权模块（admin 全量；operator 默认除用户/配置外全开；viewer 只读不授权）
const MODULES = [
  { id: 'customer', name: '客户' }, { id: 'ledger', name: '台账' },
  { id: 'delivery', name: '送货' }, { id: 'service', name: '服务' },
  { id: 'reminder', name: '提醒' }, { id: 'memo', name: '备忘' },
  { id: 'product', name: '产品' }, { id: 'config', name: '配置' },
  { id: 'user', name: '用户' },
];

module.exports = { uid, todayStr, money, ROLES, MODULES };
