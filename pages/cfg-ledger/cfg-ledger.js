const app = getApp();
const { fetchTable, updateRow, insertRow } = require('../../utils/state-store');

const TAB_INFO = {
  water: { name: '水质检测', domain: '作业技术' }, disease: { name: '病虫害防治', domain: '作业技术' },
  maint: { name: '塘口养护', domain: '作业技术' }, patrol: { name: '巡塘记录', domain: '作业技术' },
  service: { name: '派工单', domain: '作业技术' }, delivery: { name: '送货', domain: '经营交易' },
  sale: { name: '售卖', domain: '经营交易' },
};

const CONFIG_ROW_ID = 1;

// system_config 的 ledger_tabs / ledger_tab_hidden 列为 TEXT（存 JSON 字符串），解析失败回退默认
function parseList(v, fallback) {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string' && v) {
    try { const p = JSON.parse(v); if (Array.isArray(p)) return p; } catch (e) {}
  }
  return fallback;
}

Page({
  data: { tabs: [], saved: false },
  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) { wx.reLaunch({ url: '/pages/login/login' }); return; }
    await this.load();
  },
  async load() {
    let order = Object.keys(TAB_INFO);
    let hidden = [];
    try {
      const rows = await fetchTable('system_config', 'cols=*&limit=1');
      if (rows && rows.length) {
        const cfg = rows[0] || {};
        order = parseList(cfg.ledger_tabs, order);
        hidden = parseList(cfg.ledger_tab_hidden, hidden);
      }
    } catch (e) { /* 表读取失败以默认兜底 */ }
    const tabs = order.filter(id => TAB_INFO[id]).map(id => ({
      id, name: TAB_INFO[id].name, domain: TAB_INFO[id].domain, hidden: hidden.indexOf(id) >= 0,
    }));
    // 补上 order 里没有的（兼容老数据）
    Object.keys(TAB_INFO).forEach(id => { if (!tabs.find(t => t.id === id)) tabs.push({ id, name: TAB_INFO[id].name, domain: TAB_INFO[id].domain, hidden: hidden.indexOf(id) >= 0 }); });
    this.setData({ tabs, saved: false });
  },
  moveUp(e) { this.move(e.currentTarget.dataset.i, -1); },
  moveDown(e) { this.move(e.currentTarget.dataset.i, 1); },
  move(i, dir) {
    const tabs = this.data.tabs.slice();
    const j = i + dir;
    if (j < 0 || j >= tabs.length) return;
    const t = tabs[i]; tabs[i] = tabs[j]; tabs[j] = t;
    this.setData({ tabs, saved: false });
  },
  toggleHidden(e) {
    const i = Number(e.currentTarget.dataset.i);
    const tabs = this.data.tabs.slice();
    tabs[i].hidden = !tabs[i].hidden;
    this.setData({ tabs, saved: false });
  },
  async save() {
    const tabs = this.data.tabs;
    const patch = {
      ledger_tabs: JSON.stringify(tabs.map(t => t.id)),
      ledger_tab_hidden: JSON.stringify(tabs.filter(t => t.hidden).map(t => t.id)),
    };
    let ok = await updateRow('system_config', { id: CONFIG_ROW_ID }, patch);
    if (!ok) ok = await insertRow('system_config', patch);
    if (!ok) { wx.showToast({ title: '保存失败', icon: 'none' }); return; }
    this.setData({ saved: true });
    wx.showToast({ title: '台账配置已保存', icon: 'success' });
  },
});
