const app = getApp();
const { fetchTable, insertRow, updateRow } = require('../../utils/state-store');

const DASH_ITEMS = [
  { key: 'showTechRisk', name: '技术风险总览', desc: '高风险塘 / 病害 / 测水超标 / 休药期' },
  { key: 'showDelivery', name: '送货状态', desc: '待送 / 在途 / 已送达统计' },
  { key: 'showTodo', name: '现在要处理', desc: '逾期 / 今天 / 未来 7 天待办' },
  { key: 'showPlans', name: '接下来的计划', desc: '未来待办计划列表' },
  { key: 'showSummary', name: '经营汇总', desc: '销售额 / 待收款 / 客户数' },
  { key: 'showQuick', name: '快捷操作', desc: '常用操作入口' },
];
const REMIND_OPTS = [
  { v: 0, t: '不提前' }, { v: 5, t: '提前 5 分钟' }, { v: 10, t: '提前 10 分钟' },
  { v: 30, t: '提前 30 分钟' }, { v: 60, t: '提前 60 分钟' }, { v: 120, t: '提前 120 分钟' },
];
const CAT_COLORS = [
  { k: 'red', n: '红' }, { k: 'blue', n: '蓝' }, { k: 'green', n: '绿' },
  { k: 'gray', n: '灰' }, { k: 'orange', n: '橙' }, { k: 'purple', n: '紫' },
];

// system_config 列名 ↔ 页面字段映射
const DASH_KEY_TO_COL = {
  showTechRisk: 'show_tech_risk',
  showDelivery: 'show_delivery',
  showTodo: 'show_todo',
  showPlans: 'show_plans',
  showSummary: 'show_summary',
  showQuick: 'show_quick',
};
const CONFIG_ROW_ID = 1;

function uid() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

Page({
  data: {
    dashItems: [], remindOpts: REMIND_OPTS, remindIdx: 2,
    cats: [], shopName: '', owner: '',
    colorNames: CAT_COLORS.map(c => c.n),
  },
  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) { wx.reLaunch({ url: '/pages/login/login' }); return; }
    await this.load();
  },
  async load() {
    // 1) 从 system_config 表读取（表为空时也以表为准，不回退旧 settings）
    let cfg = {};
    try {
      const rows = await fetchTable('system_config', 'cols=*&limit=1');
      if (rows && rows.length) cfg = rows[0] || {};
    } catch (e) { /* 表读取失败以空对象兜底 */ }

    // 2) 提醒类别无独立 DB 表，仍从 settings 读取（空数组兜底）
    const state = app.globalData.state || (await app.loadState()) || {};
    app.globalData.state = state;
    const s = state.settings || {};

    const dash = {};
    DASH_ITEMS.forEach(x => { dash[x.key] = cfg[DASH_KEY_TO_COL[x.key]] !== false; });
    const before = cfg.remind_before !== undefined && cfg.remind_before !== null ? cfg.remind_before : 10;
    const cats = (s.reminderCategories || []).map(c => ({
      ...c,
      colorIdx: Math.max(0, CAT_COLORS.findIndex(x => x.k === (c.color || 'gray'))),
    }));
    this.setData({
      dashItems: DASH_ITEMS.map(x => ({ ...x, on: dash[x.key] !== false })),
      remindIdx: Math.max(0, REMIND_OPTS.findIndex(o => o.v === before)),
      cats, shopName: cfg.shop_name || '', owner: cfg.owner || '',
    });
  },
  toggleDash(e) {
    const i = Number(e.currentTarget.dataset.i);
    const dashItems = this.data.dashItems.slice();
    dashItems[i].on = !dashItems[i].on;
    this.setData({ dashItems });
  },
  onRemind(e) { this.setData({ remindIdx: Number(e.detail.value) }); },
  onShop(e) { this.setData({ shopName: e.detail.value }); },
  onOwner(e) { this.setData({ owner: e.detail.value }); },

  // ===== 提醒类别编辑（对齐 H5 catEditorHTML）=====
  onCatName(e) {
    const i = Number(e.currentTarget.dataset.i);
    const cats = this.data.cats.slice();
    cats[i].name = e.detail.value;
    this.setData({ cats });
  },
  onCatColor(e) {
    const i = Number(e.currentTarget.dataset.i);
    const cats = this.data.cats.slice();
    cats[i].color = CAT_COLORS[e.detail.value].k;
    cats[i].colorIdx = e.detail.value;
    this.setData({ cats });
  },
  addCat() {
    const cats = this.data.cats.slice();
    cats.push({ id: uid(), name: '', color: 'gray', colorIdx: 3 });
    this.setData({ cats });
  },
  removeCat(e) {
    const i = Number(e.currentTarget.dataset.i);
    const cats = this.data.cats.slice();
    cats.splice(i, 1);
    this.setData({ cats });
  },
  moveCatUp(e) {
    const i = Number(e.currentTarget.dataset.i);
    if (i === 0) return;
    const cats = this.data.cats.slice();
    [cats[i - 1], cats[i]] = [cats[i], cats[i - 1]];
    this.setData({ cats });
  },
  moveCatDown(e) {
    const i = Number(e.currentTarget.dataset.i);
    const cats = this.data.cats.slice();
    if (i === cats.length - 1) return;
    [cats[i + 1], cats[i]] = [cats[i], cats[i + 1]];
    this.setData({ cats });
  },
  async save() {
    // dashboard → system_config 列
    const patch = {
      shop_name: this.data.shopName,
      owner: this.data.owner,
      remind_before: REMIND_OPTS[this.data.remindIdx].v,
    };
    this.data.dashItems.forEach(x => { patch[DASH_KEY_TO_COL[x.key]] = !!x.on; });

    // 优先 updateRow(id=1)，失败则 insertRow
    let ok = await updateRow('system_config', { id: CONFIG_ROW_ID }, patch);
    if (!ok) {
      ok = await insertRow('system_config', patch);
    }
    if (!ok) {
      wx.showToast({ title: '保存失败', icon: 'none' });
      return;
    }

    // 后备：同步 app.globalData.state.settings（reminderCategories 仍存于此）
    const state = app.globalData.state;
    if (state) {
      const dashboard = {};
      this.data.dashItems.forEach(x => { dashboard[x.key] = x.on; });
      const cats = this.data.cats
        .map(c => ({ ...c, name: (c.name || '').trim() }))
        .filter(c => c.name);
      state.settings = {
        ...(state.settings || {}),
        dashboard,
        remindBefore: REMIND_OPTS[this.data.remindIdx].v,
        shopName: this.data.shopName,
        owner: this.data.owner,
        reminderCategories: cats,
      };
      app.globalData.state = state;
    }

    wx.showToast({ title: '配置已保存', icon: 'success' });
  },
});
