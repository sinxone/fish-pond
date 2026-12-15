const app = getApp();
const { fetchTable, insertRow, updateRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { uid, todayStr } = require('../../utils/common');

Page({
  data: {
    editingId: '', form: { customerId: '', customerName: '', workType: '', title: '', amount: '', date: '' },
    customerNames: [], customerIds: [], custIdx: 0, typeNames: ['巡塘', '测水', '病害', '养护', '打样', '其他'], typeIdx: 0,
    saving: false,
  },

  async onLoad(options) {
    this.setData({ editingId: options.id || '', 'form.date': todayStr() });
    this._formOriginal = JSON.stringify(this.data.form);
    await this.loadCustomers();
    if (options.id) await this.loadService(options.id);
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
      // 表可读即以数据库为准（即使为空），仅在读取失败时返回 null 走 state 后备
      return rows || [];
    } catch (e) { return null; }
  },

  // 优先从数据库表读取派工单；表不可用/未迁移时回退 app.globalData.state
  async loadService(id) {
    const db = await this.loadServiceFromDB(id);
    if (db) {
      const s = db;
      // services 表只有 customer_id，客户名从已加载的客户列表反查
      const custIdx = this.data.customerIds.findIndex(c => String(c) === String(s.customerId || ''));
      const customerName = custIdx >= 0 ? this.data.customerNames[custIdx + 1] : '';
      const typeIdx = this.data.typeNames.indexOf(s.workType || '巡塘');
      this.setData({
        form: { customerId: s.customerId || '', customerName: customerName || '', workType: s.workType || '', title: s.title || '', amount: s.amount || '', date: s.date || todayStr() },
        custIdx: custIdx >= 0 ? custIdx + 1 : 0, typeIdx: typeIdx >= 0 ? typeIdx : 0,
      });
      return;
    }
    const state = app.globalData.state || (await app.loadState());
    if (!state) return;
    const s = (state.services || []).find(x => x.id === id);
    if (!s) return;
    const custIdx = this.data.customerNames.indexOf(s.customerName || '（散客）');
    const typeIdx = this.data.typeNames.indexOf(s.workType || '巡塘');
    this.setData({
      form: { customerId: s.customerId || '', customerName: s.customerName || '', workType: s.workType || '', title: s.title || '', amount: s.amount || '', date: s.at || s.date || todayStr() },
      custIdx: custIdx >= 0 ? custIdx : 0, typeIdx: typeIdx >= 0 ? typeIdx : 0,
    });
  },

  async loadServiceFromDB(id) {
    try {
      const rows = await fetchTable('services', 'id=eq.' + encodeURIComponent(id));
      // 表可读即以数据库为准（即使为空/未命中），仅在读取失败时返回 null 走 state 后备
      const s = (rows || [])[0] || {};
      return {
        id: s.id,
        customerId: s.customer_id || '',
        workType: s.work_type || '',
        title: s.title || '',
        amount: s.amount || '',
        date: s.date || '',
        statusId: s.status_id || '',
        note: s.note || '',
        createdAt: s.created_at || 0,
      };
    } catch (e) { return null; }
  },

  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onCustomerPick(e) { const idx = e.detail.value; if (idx === 0) { this.setData({ custIdx: 0, 'form.customerId': '', 'form.customerName': '' }); return; } const name = this.data.customerNames[idx]; const id = this.data.customerIds[idx - 1]; this.setData({ custIdx: idx, 'form.customerId': id || '', 'form.customerName': name || '' }); },
  onTypePick(e) { this.setData({ 'form.workType': this.data.typeNames[e.detail.value], typeIdx: e.detail.value }); },
  onDatePick(e) { this.setData({ 'form.date': e.detail.value }); },

  // 表单 → services 表记录（数据库列名）；编辑时省略 created_at，避免每次保存重写
  formToDbRecord(form, old, isEdit) {
    const record = {
      customer_id: form.customerId || 0,
      work_type: form.workType || '',
      title: form.title.trim(),
      amount: form.amount ? Number(form.amount) : null,
      date: form.date || todayStr(),
      status_id: old.statusId || 'ss_todo',
      note: old.note || '',
    };
    if (!isEdit) record.created_at = new Date().toISOString();
    return record;
  },

  async saveService() {
    const { form, editingId } = this.data;
    if (!form.title.trim()) { wx.showToast({ title: '请填写派工内容', icon: 'none' }); return; }
    this.setData({ saving: true });
    // 优先写数据库表
    const old = editingId ? (await this.fetchOldService(editingId)) : {};
    const record = this.formToDbRecord(form, old, !!editingId);
    let savedId = editingId || null;
    let ok = false;
    if (editingId) {
      ok = await updateRow('services', { id: editingId }, record);
    } else {
      const newId = await insertRow('services', record);
      if (newId) { ok = true; savedId = (typeof newId === 'number' && newId > 0) ? newId : null; }
    }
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
    const legacyOld = editingId ? (services.find(s => s.id === editingId) || {}) : {};
    const legacyRecord = {
      id: editingId || uid(),
      customerId: form.customerId || '', customerName: form.customerName || '',
      workType: form.workType || '', title: form.title.trim(), amount: form.amount || '',
      at: form.date || todayStr(), date: form.date || todayStr(),
      statusId: legacyOld.statusId || 'ss_todo', note: legacyOld.note || '', createdAt: legacyOld.createdAt || Date.now(),
    };
    if (editingId) { const idx = services.findIndex(s => s.id === editingId); if (idx >= 0) services[idx] = legacyRecord; }
    else services.unshift(legacyRecord);
    const next = { ...state, services };
    console.warn('state-store push 已移除，状态未持久化');
    const res = { ok: false };
    if (!res.ok) { wx.showToast({ title: res.error || '保存失败', icon: 'none' }); return; }
    app.globalData.state = next;
    wx.showToast({ title: '已保存', icon: 'success' });
    setTimeout(() => wx.navigateBack(), 800);
  },

  // 读取旧记录（数据库行 → 旧 state 行格式），用于保留 statusId/note/createdAt
  async fetchOldService(id) {
    const state = app.globalData.state;
    if (state) {
      const s = (state.services || []).find(x => x.id === id);
      if (s) return s;
    }
    try {
      const rows = await fetchTable('services', 'id=eq.' + encodeURIComponent(id));
      const s = (rows || [])[0];
      if (s) return {
        statusId: s.status_id || '', note: s.note || '', createdAt: s.created_at || 0,
      };
    } catch (e) { /* 忽略 */ }
    return {};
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
    const ok = await confirmDiscard(this, this.data.form, this._formOriginal || JSON.stringify(this.data.form), !!this.data.editingId);
    if (ok) wx.navigateBack();
  },
  noop() {},
});
