const app = getApp();
const { fetchTable, updateRow, insertRow } = require('../../utils/state-store');

// 表为空时的兜底默认（与旧 settings 默认一致）
const DEFAULT_DELIVERY_STATUSES = [{ id: 'ds_todo', name: '待送', done: false }, { id: 'ds_done', name: '已送达', done: true }];
const DEFAULT_SERVICE_STATUSES = [{ id: 'ss_todo', name: '待处理', done: false }, { id: 'ss_done', name: '已完成', done: true }];
const DEFAULT_TAGS = [{ id: 'tag_key', name: '重点客户' }, { id: 'tag_old', name: '老客户' }, { id: 'tag_new', name: '新客户' }, { id: 'tag_credit', name: '月结' }];
const DEFAULT_WATER_METRICS = [
  { id: 'ph', name: 'pH 值', unit: '', tip: '最佳 7.5–8.5，过酸过碱影响摄食与药效' },
  { id: 'o2', name: '溶氧', unit: 'mg/L', tip: '理想≥5，<4 浮头，<2 死亡线' },
  { id: 'nh3', name: '氨氮', unit: 'mg/L', tip: '安全<0.2，高 pH 时毒性放大' },
  { id: 'no2', name: '亚硝酸盐', unit: 'mg/L', tip: '安全<0.1，偏高致褐血病' },
  { id: 'temp', name: '水温', unit: '℃', tip: '影响摄食与药效' },
  { id: 'trans', name: '透明度', unit: 'cm', tip: '水色肥瘦参考，一般 20–40cm' },
];
const CONFIG_ROW_ID = 1;

Page({
  data: {
    loading: true,
    state: null,
    user: {},
    statusGroups: [],
    statusCount: 0,
    tags: [],
    settings: { shopName: '', owner: '', remindBefore: 10 },
    remindOpts: ['不提前', '提前 5 分钟', '提前 10 分钟', '提前 30 分钟', '提前 60 分钟', '提前 120 分钟'],
    remindIdx: 2,
    ledgerTabs: ['水质检测', '病虫害防治', '塘口养护', '巡塘记录', '派工单', '送货', '售卖'],
    waterMetrics: [],
  },

  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    await this.refresh();
  },

  async refresh() {
    this.setData({ loading: true });
    // 1) system_config：店铺信息 / 提醒提前量（表为空时也以表为准，不回退旧 settings）
    let cfg = {};
    try {
      const rows = await fetchTable('system_config', 'cols=*&limit=1');
      if (rows && rows.length) cfg = rows[0] || {};
    } catch (e) { /* 表读取失败以默认值兜底 */ }

    // 2) 状态机 / 客户标签 / 水质指标
    const [dbDelivery, dbService, dbTags, dbWater] = await Promise.all([
      fetchTable('status_machines', 'group_name=eq.delivery&cols=code,name,color,done&order=sort_order'),
      fetchTable('status_machines', 'group_name=eq.service&cols=code,name,color,done&order=sort_order'),
      fetchTable('customer_tags', 'cols=code,name,color&order=sort_order'),
      fetchTable('water_metrics', 'cols=metric_id,name,unit,tip&order=sort_order'),
    ]);

    const statusGroups = [
      { key: 'delivery', name: '送货状态', statuses: (dbDelivery || []).map(s => ({ id: s.code, name: s.name, done: !!s.done })) },
      { key: 'service', name: '服务状态', statuses: (dbService || []).map(s => ({ id: s.code, name: s.name, done: !!s.done })) },
    ];
    // 表为空时兜底默认
    if (!statusGroups[0].statuses.length) statusGroups[0].statuses = DEFAULT_DELIVERY_STATUSES;
    if (!statusGroups[1].statuses.length) statusGroups[1].statuses = DEFAULT_SERVICE_STATUSES;
    const statusCount = statusGroups.reduce((n, g) => n + g.statuses.length, 0);

    const tags = (dbTags || []).map(t => ({ id: t.code, name: t.name }));
    const waterMetrics = (dbWater || []).map(m => ({ id: m.metric_id, name: m.name, unit: m.unit || '', tip: m.tip || '' }));

    const before = cfg.remind_before !== undefined && cfg.remind_before !== null ? cfg.remind_before : 10;
    this.setData({
      loading: false,
      state: {}, // wxml 以 {{state}} 作为渲染开关
      user: app.globalData.sessionUser || {},
      statusGroups,
      statusCount,
      tags: tags.length ? tags : DEFAULT_TAGS,
      settings: {
        shopName: cfg.shop_name || '',
        owner: cfg.owner || '',
        remindBefore: before,
      },
      remindIdx: [0, 5, 10, 30, 60, 120].indexOf(before),
      waterMetrics: waterMetrics.length ? waterMetrics : DEFAULT_WATER_METRICS,
    });
  },

  onShopInput(e) { this.setData({ 'settings.shopName': e.detail.value }); },
  onOwnerInput(e) { this.setData({ 'settings.owner': e.detail.value }); },
  onRemindPick(e) { this.setData({ remindIdx: e.detail.value }); },

  async saveSettings() {
    const { settings, remindIdx } = this.data;
    const remindBefore = [0, 5, 10, 30, 60, 120][remindIdx];
    const patch = {
      shop_name: settings.shopName,
      owner: settings.owner,
      remind_before: remindBefore,
    };
    let ok = await updateRow('system_config', { id: CONFIG_ROW_ID }, patch);
    if (!ok) ok = await insertRow('system_config', patch);
    if (!ok) { wx.showToast({ title: '保存失败', icon: 'none' }); return; }
    wx.showToast({ title: '配置已保存', icon: 'success' });
  },

  goProducts() { wx.navigateTo({ url: '/pages/products/products' }); },
  goUsers() { wx.navigateTo({ url: '/pages/users/users' }); },
  goRegion() { wx.navigateTo({ url: '/pages/cfg-region/cfg-region' }); },
  goHub() { wx.navigateTo({ url: '/pages/cfg-hub/cfg-hub' }); },

  async pullNow() {
    wx.showLoading({ title: '同步中…' });
    const state = await app.loadState(true);
    wx.hideLoading();
    if (state) {
      app.globalData.state = state;
      wx.showToast({ title: '已同步', icon: 'success' });
      this.refresh();
    } else {
      wx.showToast({ title: '同步失败', icon: 'none' });
    }
  },

  exportData() {
    const state = app.globalData.state;
    if (!state) return;
    wx.setClipboardData({
      data: JSON.stringify(state),
      success: () => wx.showToast({ title: '已复制到剪贴板', icon: 'success' }),
    });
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
