const app = getApp();
const { fetchTable, updateRow } = require('../../utils/state-store');

Page({
  data: {
    loading: true,
    state: null,
    groups: [],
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

    // 优先从数据库表读取
    const dbResult = await this.loadFromDB();
    if (dbResult) {
      this.setData({ loading: false, state: dbResult.state, groups: dbResult.groups });
      return;
    }

    // 从全局状态读取
    const state = app.globalData.state || (await app.loadState());
    if (!state) { this.setData({ loading: false }); return; }
    app.globalData.state = state;

    const services = (state.services || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const svcStatuses = (state.settings || {}).serviceStatuses || [];
    const groupMap = {};
    services.forEach(s => {
      const cid = s.customerId || '';
      const st = svcStatuses.find(x => x.id === s.statusId);
      (groupMap[cid] = groupMap[cid] || []).push({
        ...s,
        dateText: (s.date || '').slice(5),
        statusText: st ? st.name : (s.done ? '已完成' : '进行中'),
      });
    });
    const groups = Object.keys(groupMap).map(cid => ({
      customerId: cid,
      customerName: (state.customers || []).find(c => c.id === cid)?.name || '散客',
      services: groupMap[cid],
    })).filter(g => g.services.length > 0);

    this.setData({ loading: false, state, groups });
  },

  // 从数据库表加载派工单、状态字典、客户名
  async loadFromDB() {
    try {
      const [dbServices, statusRows, dbCustomers] = await Promise.all([
        fetchTable('services', 'cols=*&order=date.desc'),
        fetchTable('status_machines', 'group_name=eq.service&order=sort_order'),
        fetchTable('customers', 'cols=id,name&limit=1000'),
      ]);
      // 状态字典：code → { id, name }
      const svcStatuses = (statusRows || []).map(r => ({ id: r.code, name: r.name }));

      // 客户名映射：id → name
      const customerNames = {};
      (dbCustomers || []).forEach(c => { customerNames[c.id] = c.name; });

      // 数据库派工单记录映射为页面 UI 所需格式
      const services = (dbServices || []).map(s => ({
        id: s.id,
        customerId: s.customer_id,
        pondId: s.pond_id,
        type: s.work_type || '',
        title: s.title,
        amount: s.amount,
        statusId: s.status_id || '',
        date: s.date || '',
        done: !!s.done,
        note: s.note || '',
        createdAt: s.created_at || 0,
      }));

      const groupMap = {};
      services.forEach(s => {
        const cid = s.customerId || '';
        const st = svcStatuses.find(x => x.id === s.statusId);
        (groupMap[cid] = groupMap[cid] || []).push({
          ...s,
          dateText: (s.date || '').slice(5),
          statusText: st ? st.name : (s.done ? '已完成' : '进行中'),
        });
      });
      const groups = Object.keys(groupMap).map(cid => ({
        customerId: cid,
        customerName: customerNames[cid] || '散客',
        services: groupMap[cid],
      })).filter(g => g.services.length > 0);

      return { state: { services, settings: { serviceStatuses: svcStatuses } }, groups };
    } catch (e) {
      return null;
    }
  },

  openForm(e) {
    const id = e && e.currentTarget && e.currentTarget.dataset.id;
    const cid = e && e.currentTarget && e.currentTarget.dataset.cid;
    this._skipNextRefresh = true; // 返回时静默刷新数据，不闪 loading
    if (id) {
      wx.navigateTo({ url: '/pages/service-form/service-form?id=' + id + (cid ? '&cid=' + cid : '') });
    } else {
      wx.navigateTo({ url: '/pages/service-add/service-add' + (cid ? '?cid=' + cid : '') });
    }
  },

  async toggleDone(e) {
    const id = e.currentTarget.dataset.id;
    const s = ((this.data.state || {}).services || []).find(x => x.id === id);
    if (!s) return;
    const ok = await updateRow('services', { id: id }, { done: !s.done });
    if (!ok) { wx.showToast({ title: '操作失败', icon: 'none' }); return; }
    await this.refresh();
  },

  openDetail(e) {
    const id = e.currentTarget.dataset.id;
    const s = ((this.data.state || {}).services || []).find(x => x.id === id);
    if (!s) return;
    wx.showModal({
      title: s.title || '派工单',
      content: `${s.type || ''}\n${s.date || ''}\n${s.note || ''}`,
      showCancel: false,
    });
  },
});
