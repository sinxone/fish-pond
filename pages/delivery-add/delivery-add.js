const app = getApp();
const { fetchTable, insertRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { uid, todayStr } = require('../../utils/common');

Page({
  data: {
    form: { customerId: '', customerName: '', date: '', items: '', total: '', address: '' },
    customerNames: [], customerIds: [], custIdx: 0, saving: false,
  },

  onLoad() {
    this.setData({ 'form.date': todayStr() });
    this._formOriginal = JSON.stringify(this.data.form);
    this.loadCustomers();
  },

  async loadCustomers() {
    // 主路径：从数据库表读取
    let customers = [];
    let fromDb = false;
    try {
      customers = await fetchTable('customers', 'cols=id,name&order=name&limit=1000');
      // 表可读即以数据库为准（即使为空），仅在读取失败时走 state 后备
      fromDb = true;
    } catch (e) { /* 忽略，走后备 */ }
    // 从全局状态读取
    if (!fromDb) {
      const state = app.globalData.state || (await app.loadState());
      if (state) customers = state.customers || [];
    }
    this.setData({
      customerNames: ['（散客）', ...customers.map(c => c.name)],
      customerIds: customers.map(c => c.id),
    });
  },

  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onCustomerPick(e) {
    const idx = e.detail.value;
    if (idx === 0) { this.setData({ custIdx: 0, 'form.customerId': '', 'form.customerName': '' }); return; }
    const name = this.data.customerNames[idx];
    const id = this.data.customerIds[idx - 1];
    this.setData({ custIdx: idx, 'form.customerId': id || '', 'form.customerName': name || '' });
  },
  onDatePick(e) { this.setData({ 'form.date': e.detail.value }); },

  async saveDelivery() {
    const { form } = this.data;
    if (!form.items.trim()) { wx.showToast({ title: '请填写货品', icon: 'none' }); return; }
    const items = form.items.split(/[，,、\s]+/).filter(Boolean).map(s => {
      const m = s.match(/^(.+?)(\d+.*)$/);
      return m ? { name: m[1].trim(), qty: parseInt(m[2]) || 1 } : { name: s.trim(), qty: 1 };
    });
    this.setData({ saving: true });

    try {
      // 新增：先插入 deliveries 表
      const newId = await insertRow('deliveries', {
        customer_id: form.customerId || 0, date: form.date || todayStr(),
        address: form.address || '', total: Number(form.total) || 0, status_id: 'ds_todo',
      });
      if (!newId && newId !== 0) { this.setData({ saving: false }); wx.showToast({ title: '保存失败', icon: 'none' }); return; }
      // insertRow 返回 true（拿不到 ID）或数字 ID；用数字 ID 插入明细，拿不到时用临时 ID 同步 state
      const finalId = (typeof newId === 'number') ? newId : uid();
      // 逐条插入 delivery_items 表
      if (typeof newId === 'number') {
        for (const item of items) {
          const ok = await insertRow('delivery_items', { delivery_id: finalId, name: item.name, qty: item.qty || 1 });
          if (!ok) { wx.showToast({ title: '明细写入失败', icon: 'none' }); return; }
        }
      }
      // 同步更新全局状态
      const state = app.globalData.state;
      if (state) {
        state.deliveries = state.deliveries || [];
        state.deliveries.unshift({
          id: finalId, customerId: form.customerId || '', customerName: form.customerName || '',
          date: form.date || todayStr(), items, address: form.address || '',
          statusId: 'ds_todo', total: Number(form.total) || 0, createdAt: Date.now(),
        });
      }
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
    } catch (e) {
      wx.showToast({ title: '保存失败', icon: 'none' });
    } finally {
      this.setData({ saving: false });
    }
  },

  async closeForm() {
    const ok = await confirmDiscard(this, this.data.form, this._formOriginal || JSON.stringify(this.data.form), false);
    if (ok) wx.navigateBack();
  },
  noop() {},
});
