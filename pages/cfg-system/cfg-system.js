const app = getApp();
const { fetchTable } = require('../../utils/state-store');

Page({
  data: { stats: {}, mode: '本地+云端（自动降级）', syncInfo: {} },
  onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) { wx.reLaunch({ url: '/pages/login/login' }); return; }
    this.loadStats();
  },
  async loadStats() {
    const [customers, deliveries, services, products, users, reminders] = await Promise.all([
      fetchTable('customers', 'cols=*&limit=1'),
      fetchTable('deliveries', 'cols=*&limit=1'),
      fetchTable('services', 'cols=*&limit=1'),
      fetchTable('products', 'cols=*&limit=1'),
      fetchTable('users', 'cols=*&limit=1'),
      fetchTable('reminders', 'cols=*&limit=1'),
    ]);
    this.setData({
      stats: {
        customers: customers.length,
        sales: '暂无',
        deliveries: deliveries.length,
        services: services.length,
        products: products.length,
        users: users.length,
        reminders: reminders.length,
      },
      syncInfo: {
        version: '—',
        cloud: wx.getStorageSync('fishcrm_cloud_ok') ? '已连接' : '本地快照',
      },
    });
  },

  exportData() {
    const state = app.globalData.state;
    if (!state) return;
    wx.setClipboardData({
      data: JSON.stringify(state),
      success: () => wx.showToast({ title: '数据已复制，可粘贴保存', icon: 'success' }),
    });
  },

  goUsers() { wx.navigateTo({ url: '/pages/users/users' }); },
  goHub() { wx.navigateTo({ url: '/pages/cfg-hub/cfg-hub' }); },
  logout() {
    wx.showModal({
      title: '退出登录', content: '确定退出当前账号？',
      success: r => {
        if (!r.confirm) return;
        app.globalData.sessionUser = null;
        wx.removeStorageSync('fishcrm_session_uid');
        wx.reLaunch({ url: '/pages/login/login' });
      },
    });
  },
});
