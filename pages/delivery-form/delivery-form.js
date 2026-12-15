const app = getApp();
const { fetchTable, insertRow, updateRow, deleteRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { uid, todayStr } = require('../../utils/common');

Page({
  data: {
    editingId: '',
    form: { customerId: '', customerName: '', date: '', items: '', total: '', address: '' },
    customerNames: [], customerIds: [], custIdx: 0, saving: false,
  },

  onLoad(options) {
    this.setData({ editingId: options.id || '', 'form.date': todayStr() });
    this._formOriginal = JSON.stringify(this.data.form);
    this.loadCustomers();
    if (options.id) this.loadDelivery(options.id);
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

  async loadDelivery(id) {
    // 主路径：从数据库表读取
    let d = null;
    let fromDb = false;
    try {
      const rows = await fetchTable('deliveries', 'id=eq.' + id + '&cols=*');
      // 表可读即以数据库为准（即使为空），仅在读取失败时走 state 后备
      fromDb = true;
      d = rows && rows.length ? rows[0] : null;
    } catch (e) { /* 忽略，走后备 */ }
    // 从全局状态读取
    if (!fromDb) {
      const state = app.globalData.state || (await app.loadState());
      if (state) d = (state.deliveries || []).find(x => x.id === id) || null;
    }
    if (!d) return;

    // 读取明细：主路径从 delivery_items 表，后备从 d.items
    let items = [];
    if (Array.isArray(d.items) && d.items.length) {
      items = d.items;
    } else {
      try {
        const rows = await fetchTable('delivery_items', 'delivery_id=eq.' + id + '&cols=name,qty');
        items = (rows || []).map(r => ({ name: r.name, qty: r.qty || 1 }));
      } catch (e) { /* 忽略 */ }
    }

    // 客户名单可能尚未加载完（loadCustomers 异步），必要时先补齐
    if (!this.data.customerIds.length) await this.loadCustomers();
    // DB 行只有 customer_id，按 id 反查 customerNames 中的名字（列表首项为“（散客）”）
    const custId = (d.customer_id != null) ? d.customer_id : d.customerId;
    const custIdx = this.data.customerIds.indexOf(custId);
    const custName = custIdx >= 0 ? (this.data.customerNames[custIdx + 1] || '') : '';
    this.setData({
      form: {
        customerId: custId || '', customerName: custName,
        date: d.date || todayStr(),
        items: items.map(i => i.name + (i.qty ? '×' + i.qty : '')).join('，'),
        address: d.address || '',
      },
      custIdx: custIdx >= 0 ? custIdx + 1 : 0,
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
    const { form, editingId } = this.data;
    if (!form.items.trim()) { wx.showToast({ title: '请填写货品', icon: 'none' }); return; }
    const items = form.items.split(/[，,、\s]+/).filter(Boolean).map(s => {
      const m = s.match(/^(.+?)(\d+.*)$/);
      return m ? { name: m[1].trim(), qty: parseInt(m[2]) || 1 } : { name: s.trim(), qty: 1 };
    });
    this.setData({ saving: true });

    try {
      if (editingId) {
        // 编辑：更新 deliveries 表（表无 customer_name 列，客户名仅存于 customers 表）
        const ok = await updateRow('deliveries', { id: editingId }, {
          customer_id: form.customerId || 0, date: form.date || todayStr(),
          address: form.address || '', total: Number(form.total) || 0,
        });
        if (!ok) { wx.showToast({ title: '保存失败', icon: 'none' }); this.setData({ saving: false }); return; }
        // 编辑时明细表也要回写：先删旧明细再插新明细
        await deleteRow('delivery_items', { delivery_id: editingId });
        for (const item of items) {
          const ok = await insertRow('delivery_items', { delivery_id: editingId, name: item.name, qty: item.qty || 1 });
          if (!ok) { wx.showToast({ title: '明细写入失败', icon: 'none' }); return; }
        }
        // 同步更新全局状态
        const state = app.globalData.state;
        if (state) {
          const idx = (state.deliveries || []).findIndex(d => d.id === editingId);
          if (idx >= 0) {
            state.deliveries[idx] = {
              ...state.deliveries[idx],
              customerId: form.customerId || '', customerName: form.customerName || '',
              date: form.date || todayStr(), address: form.address || '',
              total: Number(form.total) || 0, items,
            };
          }
        }
      } else {
        // 新增：先插入 deliveries 表
        const newId = await insertRow('deliveries', {
          customer_id: form.customerId || 0, date: form.date || todayStr(),
          address: form.address || '', total: Number(form.total) || 0, status_id: 'ds_todo',
        });
        if (!newId && newId !== 0) { this.setData({ saving: false }); wx.showToast({ title: '保存失败', icon: 'none' }); return; }
        const finalId = (typeof newId === 'number') ? newId : uid();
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
    const ok = await confirmDiscard(this, this.data.form, this._formOriginal || JSON.stringify(this.data.form), !!this.data.editingId);
    if (ok) wx.navigateBack();
  },
  noop() {},
});
