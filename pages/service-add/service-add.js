const app = getApp();
const { fetchTable, insertRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { uid, todayStr } = require('../../utils/common');

Page({
  data: {
    form: { customerId: '', customerName: '', workType: '', title: '', amount: '', date: '' },
    customerNames: [], customerIds: [], custIdx: 0, typeNames: ['巡塘', '测水', '病害', '养护', '打样', '其他'], typeIdx: 0,
    saving: false,
  },

  async onLoad(options) {
    this.setData({ 'form.date': todayStr() });
    this._formOriginal = JSON.stringify(this.data.form);
    await this.loadCustomers();
    // 从客户详情跳转时预选中客户
    if (options && options.cid) {
      const cid = String(options.cid);
      const idx = this.data.customerIds.findIndex(c => String(c) === cid);
      if (idx >= 0) {
        const cust = this.data.customerNames[idx + 1]; // +1 因为前面有"（散客）"
        this.setData({ custIdx: idx + 1, 'form.customerId': cid, 'form.customerName': cust || '' });
      }
    }
  },

  // 从数据库表读取客户列表
  async loadCustomers() {
    const db = await this.loadCustomersFromDB();
    if (db) {
      this.setData({ customerNames: ['（散客）', ...db.map(c => c.name)], customerIds: db.map(c => c.id) });
      return;
    }
    const state = app.globalData.state || (await app.loadState());
    if (!state) return;
    const customers = state.customers || [];
    this.setData({ customerNames: ['（散客）', ...customers.map(c => c.name)], customerIds: customers.map(c => c.id) });
  },

  async loadCustomersFromDB() {
    try {
      const rows = await fetchTable('customers', 'cols=id,name&order=name&limit=1000');
      return rows || [];
    } catch (e) { return null; }
  },

  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onCustomerPick(e) { const idx = e.detail.value; if (idx === 0) { this.setData({ custIdx: 0, 'form.customerId': '', 'form.customerName': '' }); return; } const name = this.data.customerNames[idx]; const id = this.data.customerIds[idx - 1]; this.setData({ custIdx: idx, 'form.customerId': id || '', 'form.customerName': name || '' }); },
  onTypePick(e) { this.setData({ 'form.workType': this.data.typeNames[e.detail.value], typeIdx: e.detail.value }); },
  onDatePick(e) { this.setData({ 'form.date': e.detail.value }); },

  // 表单 → services 表记录（数据库列名）
  formToDbRecord(form) {
    return {
      customer_id: form.customerId || 0,
      work_type: form.workType || '',
      title: form.title.trim(),
      amount: form.amount ? Number(form.amount) : null,
      date: form.date || todayStr(),
      status_id: 'ss_todo',
      note: '',
      created_at: new Date().toISOString(),
    };
  },

  async saveService() {
    const { form } = this.data;
    if (!form.title.trim()) { wx.showToast({ title: '请填写派工内容', icon: 'none' }); return; }
    this.setData({ saving: true });
    // 优先写数据库表
    const record = this.formToDbRecord(form);
    let savedId = null;
    let ok = false;
    const newId = await insertRow('services', record);
    if (newId) { ok = true; savedId = (typeof newId === 'number' && newId > 0) ? newId : null; }
    this.setData({ saving: false });
    if (ok) {
      this.syncStateAfterSave(Object.assign({}, record, { id: savedId }));
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
      return;
    }
    // 数据库不可用时写回 app.globalData.state
    const state = app.globalData.state || (await app.loadState());
    if (!state) { wx.showToast({ title: '保存失败', icon: 'none' }); return; }
    app.globalData.state = state;
    const services = (state.services || []).slice();
    const legacyRecord = {
      id: uid(),
      customerId: form.customerId || '', customerName: form.customerName || '',
      workType: form.workType || '', title: form.title.trim(), amount: form.amount || '',
      at: form.date || todayStr(), date: form.date || todayStr(),
      statusId: 'ss_todo', note: '', createdAt: Date.now(),
    };
    services.unshift(legacyRecord);
    const next = { ...state, services };
    console.warn('state-store push 已移除，状态未持久化');
    const res = { ok: false };
    if (!res.ok) { wx.showToast({ title: res.error || '保存失败', icon: 'none' }); return; }
    app.globalData.state = next;
    wx.showToast({ title: '已保存', icon: 'success' });
    setTimeout(() => wx.navigateBack(), 800);
  },

  // 写入后同步全局状态（供未迁移页面读取）
  syncStateAfterSave(record) {
    const state = app.globalData.state;
    if (!state) return;
    const services = (state.services || []).slice();
    const idx = services.findIndex(s => String(s.id) === String(record.id));
    const legacy = {
      id: record.id,
      customerId: record.customer_id || '', customerName: '',
      workType: record.work_type || '', title: record.title || '', amount: record.amount || '',
      at: record.date || '', date: record.date || '',
      statusId: record.status_id || '', note: record.note || '',
      createdAt: record.created_at || (idx >= 0 ? (services[idx].createdAt || Date.now()) : Date.now()),
    };
    if (idx >= 0) services[idx] = Object.assign({}, services[idx], legacy);
    else services.unshift(legacy);
    app.globalData.state = { ...state, services };
  },

  async closeForm() {
    const ok = await confirmDiscard(this, this.data.form, this._formOriginal || JSON.stringify(this.data.form), false);
    if (ok) wx.navigateBack();
  },
  noop() {},
});
