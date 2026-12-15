const app = getApp();
const { fetchTable, updateRow, deleteRow } = require('../../utils/state-store');

Page({
  data: {
    loading: true,
    state: null,
    list: [],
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
    // 从数据库表读取备忘录；表为空时展示空列表，不再回退 app.globalData.state
    const rows = await fetchTable('memos', 'cols=*&order=at.desc');
    const customers = rows && rows.length ? await fetchTable('customers', 'cols=id,name&limit=1000') : [];
    const customerMap = {};
    (customers || []).forEach(c => { customerMap[c.id] = c.name; });
    const list = (rows || []).map(m => ({
      id: m.id,
      text: m.content,
      done: !!m.done,
      timeText: m.at || (m.created_at ? new Date(m.created_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''),
      customerName: m.customer_id ? (customerMap[m.customer_id] || '') : '',
    }));
    this.setData({ loading: false, state: app.globalData.state, list });
  },

  openForm(e) {
    const id = e && e.currentTarget && e.currentTarget.dataset.id;
    const url = id ? '/pages/memo-form/memo-form?id=' + id : '/pages/memo-add/memo-add';
    this._skipNextRefresh = true; // 返回时静默刷新数据，不闪 loading
    wx.navigateTo({ url });
  },

  async toggleDone(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.list.find(m => m.id === id);
    if (!item) return;
    const nextDone = !item.done;
    const ok = await updateRow('memos', { id }, { done: nextDone });
    if (!ok) { wx.showToast({ title: '操作失败', icon: 'none' }); return; }
    const list = this.data.list.map(m => m.id === id ? { ...m, done: nextDone } : m);
    this.setData({ list });
    const state = app.globalData.state;
    if (state) {
      app.globalData.state = {
        ...state,
        memos: (state.memos || []).map(m => m.id === id ? { ...m, done: nextDone } : m),
      };
    }
  },

  async removeMemo(e) {
    const id = e.currentTarget.dataset.id;
    const res = await new Promise(resolve => {
      wx.showModal({ title: '删除备忘录', content: '删除后不可恢复，确定？', success: resolve });
    });
    if (!res.confirm) return;
    const ok = await deleteRow('memos', { id });
    if (!ok) { wx.showToast({ title: '删除失败', icon: 'none' }); return; }
    const list = this.data.list.filter(m => m.id !== id);
    this.setData({ list });
    const state = app.globalData.state;
    if (state) {
      app.globalData.state = { ...state, memos: (state.memos || []).filter(m => m.id !== id) };
    }
    wx.showToast({ title: '已删除', icon: 'success' });
  },
});
