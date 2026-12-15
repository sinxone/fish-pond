const app = getApp();
const { fetchTable, updateRow } = require('../../utils/state-store');

function money(n) {
  return Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

const COLOR_MAP = {
  warn: { color: '#d9822b', bg: '#fdf3e3' },
  blue: { color: '#3b6ca8', bg: '#eef3fb' },
  ok: { color: '#0f766e', bg: '#e6f2f0' },
  danger: { color: '#c0392b', bg: '#fdecea' },
};

const DEFAULT_ST = { name: '待送', color: COLOR_MAP.blue.color, bg: COLOR_MAP.blue.bg, next: '', nextName: '' };

function buildStatusMap(statuses) {
  const map = {};
  (statuses || []).forEach((s, i) => {
    const c = COLOR_MAP[s.color] || COLOR_MAP.blue;
    const next = statuses[i + 1];
    map[s.id] = {
      name: s.name,
      color: c.color,
      bg: c.bg,
      next: next ? next.id : '',
      nextName: next ? next.name : '',
    };
  });
  return map;
}

Page({
  data: {
    loading: true,
    state: null,
    filter: 'all',
    filterTitle: '',
    list: [],
    filtered: [],
    statusChips: [],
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
      this._statusMap = dbResult.statusMap;
      this.setData({
        loading: false,
        state: dbResult.state,
        list: dbResult.list,
        statusChips: dbResult.statusChips,
        filterTitle: '',
      });
      this.applyFilter();
      return;
    }

    // 从全局状态读取
    const state = app.globalData.state || (await app.loadState());
    if (!state) { this.setData({ loading: false }); return; }
    app.globalData.state = state;

    const deliveryStatuses = (state.settings || {}).deliveryStatuses || [];
    const STATUS_MAP = buildStatusMap(deliveryStatuses);
    this._statusMap = STATUS_MAP;
    const doneId = (deliveryStatuses.find(s => s.done) || {}).id || '';

    const list = (state.deliveries || [])
      .slice()
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .map(d => {
        const st = STATUS_MAP[d.statusId] || DEFAULT_ST;
        const total = d.total || (Array.isArray(d.items) ? d.items.reduce((s, i) => s + (i.qty || 0) * (i.price || 0), 0) : 0);
        const cust = (state.customers || []).find(c => c.id === d.customerId);
        const at = (d.date || '') + ' ' + (d.time || '09:00');
        const done = d.statusId === doneId;
        const over = !done && !!d.date && new Date(at.replace(/-/g,'/')) < new Date();
        return {
          ...d,
          name: cust?.name?.[0] || '客',
          customerName: d.customerName || cust?.name || '散客',
          wechat: cust?.wechat || '',
          statusText: st.name,
          statusColor: st.color,
          statusBg: st.bg,
          nextStatus: st.next,
          nextStatusName: st.nextName,
          done, over,
          dateText: (d.date || '').slice(5),
          itemsText: Array.isArray(d.items) ? d.items.map(i => `${i.name}×${i.qty}`).join('、') : '',
          totalText: money(total),
          addrFull: [cust?.region?.town, cust?.region?.village, d.address].filter(Boolean).join(' '),
        };
      });

    const statusChips = Object.entries(STATUS_MAP).map(([id, st]) => ({
      id,
      name: st.name,
      count: list.filter(d => d.statusId === id).length,
    }));

    this.setData({
      loading: false,
      state,
      list,
      statusChips,
      filterTitle: '',
    });
    this.applyFilter();
  },

  // 从数据库表加载：deliveries + delivery_items + status_machines(delivery) + customers
  async loadFromDB() {
    try {
      const [dbDeliveries, dbItems, dbStatuses, dbCustomers] = await Promise.all([
        fetchTable('deliveries', 'cols=*&order=date.desc'),
        fetchTable('delivery_items', 'cols=*&order=id'),
        fetchTable('status_machines', 'group_name=eq.delivery&order=sort_order'),
        fetchTable('customers', 'cols=id,name&limit=1000'),
      ]);

      // 状态字典：status_machines 行 → { id: code, name, color, done }
      const statuses = (dbStatuses || []).map(s => ({
        id: s.code || s.id,
        name: s.name || '',
        color: s.color || 'blue',
        done: !!s.done,
      }));
      const STATUS_MAP = buildStatusMap(statuses);
      const doneId = (statuses.find(s => s.done) || {}).id || '';

      // 客户 id → name 映射
      const custByName = {};
      (dbCustomers || []).forEach(c => { custByName[c.id] = c.name; });

      // 送货明细：一次性拉取后按 delivery_id 分组
      const itemsByDelivery = {};
      (dbItems || []).forEach(it => {
        if (!itemsByDelivery[it.delivery_id]) itemsByDelivery[it.delivery_id] = [];
        itemsByDelivery[it.delivery_id].push({ name: it.name, qty: it.qty, price: it.price });
      });

      // DB 行 → 页面使用的旧字段结构（UI 映射逻辑保持不变）
      const rows = (dbDeliveries || []).map(d => ({
        id: d.id,
        customerId: d.customer_id,
        total: d.total,
        statusId: d.status_id,
        date: d.date || '',
        time: d.time || '',
        address: d.address || '',
        lat: d.lat,
        lng: d.lng,
        note: d.note || '',
        items: itemsByDelivery[d.id] || [],
        createdAt: d.created_at || 0,
      }));

      const list = rows.map(d => {
        const st = STATUS_MAP[d.statusId] || DEFAULT_ST;
        const total = d.total || (Array.isArray(d.items) ? d.items.reduce((s, i) => s + (i.qty || 0) * (i.price || 0), 0) : 0);
        const custName = custByName[d.customerId];
        const at = (d.date || '') + ' ' + (d.time || '09:00');
        const done = d.statusId === doneId;
        const over = !done && !!d.date && new Date(at.replace(/-/g,'/')) < new Date();
        return {
          ...d,
          name: custName?.[0] || '客',
          customerName: custName || '散客',
          wechat: '',
          statusText: st.name,
          statusColor: st.color,
          statusBg: st.bg,
          nextStatus: st.next,
          nextStatusName: st.nextName,
          done, over,
          dateText: (d.date || '').slice(5),
          itemsText: Array.isArray(d.items) ? d.items.map(i => `${i.name}×${i.qty}`).join('、') : '',
          totalText: money(total),
          addrFull: d.address || '',
        };
      });

      const statusChips = Object.entries(STATUS_MAP).map(([id, st]) => ({
        id,
        name: st.name,
        count: list.filter(d => d.statusId === id).length,
      }));

      return {
        state: { deliveries: rows, settings: { deliveryStatuses: statuses } },
        list,
        statusChips,
        statusMap: STATUS_MAP,
      };
    } catch (e) {
      return null;
    }
  },

  switchFilter(e) {
    const f = e.currentTarget.dataset.f;
    const title = f === 'all' ? '' : ' · ' + (this.data.statusChips.find(s => s.id === f) || {}).name;
    this.setData({ filter: f, filterTitle: title });
    this.applyFilter();
  },

  goLedger() { wx.switchTab({ url: '/pages/ledger/ledger' }); },

  applyFilter() {
    const { filter, list } = this.data;
    const filtered = filter === 'all' ? list : list.filter(d => d.statusId === filter);
    this.setData({ filtered });
  },

  openForm(e) {
    const id = e && e.currentTarget && e.currentTarget.dataset.id;
    // 有 id 走编辑页（delivery-form），无 id 走新增页（delivery-add）
    const url = id
      ? '/pages/delivery-form/delivery-form?id=' + id
      : '/pages/delivery-add/delivery-add';
    this._skipNextRefresh = true; // 返回时静默刷新数据，不闪 loading
    wx.navigateTo({ url });
  },
  callPhone(e) {
    const phone = e.currentTarget.dataset.phone;
    if (phone) wx.makePhoneCall({ phoneNumber: phone });
  },
  copyWechat(e) {
    const w = e.currentTarget.dataset.w;
    if (w) wx.setClipboardData({ data: w });
  },
  openMap(e) {
    const { lat, lng, name, address } = e.currentTarget.dataset;
    if (lat && lng) {
      wx.openLocation({ latitude: Number(lat), longitude: Number(lng), name: name || '', address: address || '' });
    } else {
      wx.showToast({ title: '未记录坐标', icon: 'none' });
    }
  },
  showDeliveryPaper(e) {
    const id = e.currentTarget.dataset.id;
    const d = this.data.list.find(x => x.id === id);
    if (!d) return;
    const lines = [`送货单 · ${d.customerName}`, `日期：${d.date || ''} ${d.time || ''}`, `状态：${d.statusText}`, '', '货品：'];
    (Array.isArray(d.items) ? d.items : []).forEach(i => lines.push(`  ${i.name} × ${i.qty} @ ¥${i.price} = ¥${(i.qty||0)*(i.price||0)}`));
    lines.push('', `合计：¥${d.totalText}`);
    if (d.address) lines.push(`地址：${d.address}`);
    if (d.note) lines.push(`备注：${d.note}`);
    wx.showModal({
      title: '送货单详情', content: lines.join('\n'), showCancel: false, confirmText: '关闭',
    });
  },

  async advanceStatus(e) {
    const id = e.currentTarget.dataset.id;
    const d = this.data.list.find(x => x.id === id);
    if (!d) return;
    const st = (this._statusMap || {})[d.statusId];
    if (!st || !st.next) return;
    const ok = await updateRow('deliveries', { id }, { status_id: st.next });
    if (!ok) { wx.showToast({ title: '操作失败', icon: 'none' }); return; }
    wx.showToast({ title: '已标记 ' + st.nextName, icon: 'success' });
    await this.refresh();
  },
});
