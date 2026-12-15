const app = getApp();
const { fetchTable, updateRow, insertRow } = require('../../utils/state-store');
const SEED = require('../../utils/seed-dicts.js');

// 配置页的分区导航分组
const SECTIONS = [
  {
    key: 'data', t: '业务数据', sub: '常用字典与业务资料', icon: '',
    items: [
      { page: 'cfg-brand', t: '品牌厂家', icon: '牌', desc: '品牌/厂家字典，产品统一引用', url: '/pages/cfg-dict/cfg-dict?type=brand' },
      { page: 'products', t: '产品管理', icon: '货', desc: '分类下的产品及规格、单价', url: '/pages/products/products' },
      { page: 'memos', t: '备忘录', icon: '记', desc: '随手记，可设提醒时间', url: '/pages/memos/memos' },
      { page: 'cfg-region', t: '地区管理', icon: '区', desc: '省/市/县归属地，可三级联动', url: '/pages/cfg-region/cfg-region' },
    ],
  },
  {
    key: 'cfg', t: '业务配置', sub: '字典与开关，配好后基本不再改动', icon: '',
    items: [
      { page: 'cfg-hub', t: '配置中枢', icon: '总', desc: '所有配置项的分层总览与跳转', url: '/pages/cfg-hub/cfg-hub' },
      { page: 'cfg-risk', t: '风险规则', icon: '险', desc: '水质/环境/生物/巡塘四类规则', url: '/pages/cfg-risk/cfg-risk' },
      { page: 'cfg-atlas', t: '水质比色卡', icon: '水', desc: 'pH/氨氮/亚盐等，点色块出读数', url: '/pages/cfg-atlas/cfg-atlas' },
      { page: 'cfg-algae', t: '藻类图鉴', icon: '藻', desc: '六门藻类分类图鉴', url: '/pages/cfg-algae/cfg-algae' },
      { page: 'cfg-remind', t: '提示与看板', icon: '醒', desc: '提醒类别、看板显示项开关', url: '/pages/cfg-remind/cfg-remind' },
      { page: 'cfg-status', t: '状态管理', icon: '态', desc: '送货/服务/收款/巡塘状态', url: '/pages/cfg-dict/cfg-dict?type=status' },
      { page: 'cfg-subtypes', t: '台账流程', icon: '流', desc: '水质/病害/养护/服务细分字典', url: '/pages/cfg-dict/cfg-dict?type=subtypes' },
      { page: 'cfg-tag', t: '客户标签', icon: '签', desc: '标签库（VIP、老客户、月结）', url: '/pages/cfg-dict/cfg-dict?type=tag' },
      { page: 'cfg-ledger', t: '台账配置', icon: '账', desc: '台账页签显示与顺序', url: '/pages/cfg-ledger/cfg-ledger' },
      { page: 'dq', t: '数据质检', icon: '检', desc: '扫描流程缺口、字段矛盾与异常', url: '/pages/dq/dq' },
    ],
  },
  {
    key: 'sys', t: '系统运维', sub: '账号权限与系统数据', icon: '',
    items: [
      { page: 'users', t: '用户管理', icon: '权', desc: '员工账号、角色、模块权限', url: '/pages/users/users' },
      { page: 'cfg-system', t: '系统与数据', icon: '系', desc: '数据备份/恢复、运行模式', url: '/pages/cfg-system/cfg-system' },
    ],
  },
];

// system_config 列（导出/导入/恢复默认只针对系统配置表）
const CONFIG_COLS = [
  'id', 'shop_name', 'owner', 'remind_before',
  'show_tech_risk', 'show_delivery', 'show_todo', 'show_plans', 'show_summary', 'show_quick',
  'ledger_tabs', 'ledger_tab_hidden',
];
const CONFIG_ROW_ID = 1;

// settings 键 ↔ system_config 列名（导入时兼容 camelCase JSON）
const KEY_TO_COL = {
  shopName: 'shop_name', owner: 'owner', remindBefore: 'remind_before',
  showTechRisk: 'show_tech_risk', showDelivery: 'show_delivery', showTodo: 'show_todo',
  showPlans: 'show_plans', showSummary: 'show_summary', showQuick: 'show_quick',
  ledgerTabs: 'ledger_tabs', ledgerTabHidden: 'ledger_tab_hidden',
};

function sqlEscape(v) {
  return "'" + String(v === undefined || v === null ? '' : v).replace(/'/g, "''") + "'";
}

// 导入值 → 列类型（SQL 导出的是字符串，JSON 导入是原生类型）；返回 undefined 表示跳过
function coerceCol(col, v) {
  if (v === undefined || v === null || v === '') return undefined;
  if (col === 'remind_before') { const n = Number(v); return isNaN(n) ? undefined : n; }
  if (col.indexOf('show_') === 0) return v !== 'false' && v !== false && v !== 0 && v !== '0';
  if (col === 'ledger_tabs' || col === 'ledger_tab_hidden') {
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return undefined; } }
    return Array.isArray(v) ? JSON.stringify(v) : undefined;
  }
  return v;
}

Page({
  data: {
    loading: true,
    sections: SECTIONS,
    user: {},
    roleLabel: '管理员',
  },

  async onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 4 });
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    const user = app.globalData.sessionUser || {};
    const roleLabel = user.role === 'admin' ? '管理员' : (user.roleName || '操作员');
    this.setData({ loading: false, user, roleLabel });
  },

  go(e) {
    const url = e.currentTarget.dataset.url;
    if (url) wx.navigateTo({ url });
  },
  goAdmin() { wx.navigateTo({ url: '/pages/cfg-admin/cfg-admin' }); },

  // 导出配置：读取 system_config 行，生成 SQL INSERT 语句（SQL 格式）
  async cfgExport() {
    let row = null;
    try {
      const rows = await fetchTable('system_config', 'cols=*&limit=1');
      if (rows && rows.length) row = rows[0];
    } catch (e) { /* 读取失败提示暂无配置 */ }
    if (!row) { wx.showToast({ title: '暂无配置可导出', icon: 'none' }); return; }
    const cols = CONFIG_COLS;
    const values = cols.map(c => sqlEscape(row[c]));
    const updates = cols.filter(c => c !== 'id').map(c => c + ' = EXCLUDED.' + c);
    const sql = '-- 鱼塘客户管理 · 系统配置导出\n' +
      '-- 导出时间: ' + new Date().toLocaleString() + '\n\n' +
      'INSERT INTO system_config (' + cols.join(', ') + ') VALUES\n' +
      '  (' + values.join('), (') + ')\n' +
      'ON CONFLICT (id) DO UPDATE SET ' + updates.join(', ') + ';\n';
    wx.setClipboardData({
      data: sql,
      success: () => wx.showToast({ title: 'SQL 配置已复制', icon: 'success' }),
    });
  },

  // 导入配置：从剪贴板读取 SQL 或 JSON，按列写入 system_config
  cfgImport() {
    wx.getClipboardData({
      success: (res) => {
        const text = (res.data || '').trim();
        if (!text) { wx.showToast({ title: '剪贴板为空', icon: 'none' }); return; }
        const patch = {};
        const apply = (key, v) => {
          const col = KEY_TO_COL[key] || (CONFIG_COLS.indexOf(key) >= 0 ? key : null);
          if (!col) return;
          const val = coerceCol(col, v);
          if (val !== undefined) patch[col] = val;
        };
        // 解析 SQL INSERT：('col', 'value') 对
        const regex = /\(\s*'([^']+)'\s*,\s*'([^']*)'\s*\)/g;
        let m;
        while ((m = regex.exec(text)) !== null) apply(m[1], m[2]);
        // 也支持 JSON 格式（兼容旧版 settings JSON）
        if (!Object.keys(patch).length) {
          try {
            const j = JSON.parse(text);
            if (j && typeof j === 'object' && !Array.isArray(j)) {
              // system_config 行（snake_case 列名）
              CONFIG_COLS.forEach(c => apply(c, j[c]));
              // 旧版 settings（camelCase 键或 key/value 表）
              if (!Object.keys(patch).length) Object.keys(j).forEach(k => apply(k, j[k]));
            }
          } catch (e) {}
        }
        const keys = Object.keys(patch);
        if (!keys.length) { wx.showToast({ title: '未识别到有效配置', icon: 'none' }); return; }
        this.writeConfig(patch, '已导入 ' + keys.length + ' 项');
      },
      fail: () => wx.showToast({ title: '读取剪贴板失败', icon: 'none' }),
    });
  },

  // 恢复默认：仅重置 system_config 系统配置，业务记录不受影响
  async cfgRestore() {
    const confirm = await new Promise(res => wx.showModal({
      title: '确认操作',
      content: '恢复全部配置为默认值？自定义字典会丢失（业务记录不受影响）。建议先导出配置留底。',
      success: r => res(r.confirm),
    }));
    if (!confirm) return;
    // 保留店铺信息（KEEP_KEYS：shopName/owner/remindBefore，apiBase 无消费者已随迁移移除）
    let current = {};
    try {
      const rows = await fetchTable('system_config', 'cols=*&limit=1');
      if (rows && rows.length) current = rows[0] || {};
    } catch (e) { /* 读取失败以默认兜底 */ }
    const patch = {
      shop_name: current.shop_name !== undefined && current.shop_name !== null ? current.shop_name : '',
      owner: current.owner !== undefined && current.owner !== null ? current.owner : '',
      remind_before: current.remind_before !== undefined && current.remind_before !== null ? current.remind_before : 10,
    };
    // 看板开关默认值
    const dash = SEED.DEFAULT_DASHBOARD_CFG || {};
    patch.show_tech_risk = dash.showTechRisk !== false;
    patch.show_delivery = dash.showDelivery !== false;
    patch.show_todo = dash.showTodo !== false;
    patch.show_plans = dash.showPlans !== false;
    patch.show_summary = !!dash.showSummary;
    patch.show_quick = !!dash.showQuick;
    // 台账页签默认值
    patch.ledger_tabs = JSON.stringify(SEED.DEFAULT_LEDGER_TABS || ['water', 'disease', 'maint', 'patrol', 'service', 'delivery', 'sale']);
    patch.ledger_tab_hidden = '[]';
    this.writeConfig(patch, '已恢复默认配置');
  },

  // system_config 写入：优先 updateRow(id=1)，失败则 insertRow
  async writeConfig(patch, okMsg) {
    let ok = await updateRow('system_config', { id: CONFIG_ROW_ID }, patch);
    if (!ok) ok = await insertRow('system_config', patch);
    if (!ok) { wx.showToast({ title: '保存失败', icon: 'none' }); return; }
    wx.showToast({ title: okMsg, icon: 'success' });
  },

  async pullNow() {
    wx.showLoading({ title: '同步中…' });
    const state = await app.loadState(true);
    wx.hideLoading();
    if (state) { app.globalData.state = state; wx.showToast({ title: '已同步', icon: 'success' }); this.onShow(); }
    else wx.showToast({ title: '同步失败', icon: 'none' });
  },

  logout() {
    wx.showModal({
      title: '退出登录',
      content: '确定退出当前账号？',
      success: r => {
        if (!r.confirm) return;
        app.globalData.sessionUser = null;
        wx.removeStorageSync('fishcrm_session_uid');
        wx.reLaunch({ url: '/pages/login/login' });
      },
    });
  },
});
