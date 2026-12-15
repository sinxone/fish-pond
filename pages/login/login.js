const { sha256Hex } = require('../../utils/sha256');
const { fetchTable } = require('../../utils/state-store');

Page({
  data: { username: '', password: '', error: '', loading: false, showPass: false },

  onLoad() {
    // 记住上次登录的账号密码，自动填好，免去重复输入
    try {
      const saved = wx.getStorageSync('fishcrm_login_remember');
      if (saved && saved.username) {
        this.setData({ username: saved.username, password: saved.password || '' });
      }
    } catch (e) { /* 忽略读取失败 */ }
  },

  onUserInput(e) { this.setData({ username: e.detail.value, error: '' }); },
  onPassInput(e) { this.setData({ password: e.detail.value, error: '' }); },
  togglePass() { this.setData({ showPass: !this.data.showPass }); },

  async doLogin() {
    let username = (this.data.username || '').trim();
    let password = this.data.password || '';
    if (!username || !password) {
      this.setData({ error: '请输入账号和密码' });
      return;
    }

    this.setData({ loading: true, error: '' });
    try {
      const users = await fetchTable('users', 'cols=*');
      const user = (users || []).find(u => u.username.toLowerCase() === username.toLowerCase());
      if (!user) { this.setData({ loading: false, error: '账号不存在' }); return; }
      if (!user.active) { this.setData({ loading: false, error: '该账号已停用' }); return; }
      const hash = sha256Hex((user.salt || '') + '::' + password);
      if (hash !== (user.hash || '')) { this.setData({ loading: false, error: '密码错误' }); return; }
      app.globalData.sessionUser = user;
      wx.setStorageSync('fishcrm_session_uid', user.id);
      // 记住本次账号密码，下次登录自动填
      wx.setStorageSync('fishcrm_login_remember', { username: username, password: password });
      wx.switchTab({ url: '/pages/dashboard/dashboard' });
    } catch (e) {
      this.setData({ loading: false, error: '登录异常：' + (e.message || '') });
    }
  },
});
