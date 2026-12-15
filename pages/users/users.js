const app = getApp();
const { fetchTable, deleteRow } = require('../../utils/state-store');
const { ROLES, MODULES } = require('../../utils/common');

function defaultPerms(role) {
  if (role === 'admin') return MODULES.map(m => m.id);
  if (role === 'viewer') return [];
  return MODULES.filter(m => m.id !== 'user' && m.id !== 'config').map(m => m.id);
}

Page({
  data: {
    loading: true,
    users: [],
  },

  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    if (this._skipNextRefresh) {
      this._skipNextRefresh = false;
      this.refresh(true); // 静默刷新：不闪 loading
    } else {
      await this.refresh();
    }
  },

  async refresh(silent) {
    if (!silent) this.setData({ loading: true });
    // 直接读取 users 表；表为空时展示空列表，不再回退 globalData.state
    const users = (await fetchTable('users', 'cols=id,username,name,role,perms,active,created_at&order=created_at.desc')) || [];
    const display = users.map(u => {
      const perms = Array.isArray(u.perms) ? u.perms : defaultPerms(u.role);
      return {
        ...u,
        roleText: (ROLES.find(r => r.id === u.role) || {}).name || u.role,
        perms,
        permsText: u.role === 'admin' ? '全部模块' : (perms.length ? '授权 ' + perms.length + ' 个模块' : '未授权（只读）'),
      };
    });
    this.setData({ loading: false, users: display });
  },

  openForm(e) {
    const id = e && e.currentTarget && e.currentTarget.dataset.id;
    const url = id ? '/pages/user-form/user-form?id=' + id : '/pages/user-add/user-add';
    this._skipNextRefresh = true; // 返回时静默刷新数据，不闪 loading
    wx.navigateTo({ url });
  },

  async removeUser(e) {
    const id = e.currentTarget.dataset.id;
    const u = (this.data.users || []).find(x => x.id === id);
    if (!u) return;
    if (u.role === 'admin') {
      const admins = this.data.users.filter(x => x.role === 'admin' && x.active && x.id !== id);
      if (!admins.length) {
        wx.showToast({ title: '至少保留一个管理员', icon: 'none' });
        return;
      }
    }
    const res = await new Promise(resolve => {
      wx.showModal({ title: '删除用户', content: `确定删除 ${u.name}？`, success: resolve });
    });
    if (!res.confirm) return;
    const ok = await deleteRow('users', { id: id });
    if (!ok) { wx.showToast({ title: '删除失败', icon: 'none' }); return; }
    // 同步本地 state 缓存，保持后备数据一致
    const state = app.globalData.state;
    if (state && Array.isArray(state.users)) {
      state.users = state.users.filter(x => x.id !== id);
    }
    wx.showToast({ title: '已删除', icon: 'success' });
    await this.refresh();
  },
});
