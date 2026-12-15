const app = getApp();
const { fetchTable, insertRow, updateRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { uid } = require('../../utils/common');

Page({
  data: {
    editingId: '', form: { title: '', at: '', note: '', advance: 10 }, saving: false,
    advanceOptions: [0, 5, 10, 30, 60, 120], advanceIdx: 2,
  },

  onLoad(options) {
    this.setData({ editingId: options.id || '' });
    this._formOriginal = JSON.stringify(this.data.form);
    if (options.id) this.loadReminder(options.id);
  },

  async loadReminder(id) {
    // 优先从数据库表读取（表可读即以数据库为准，即使为空，仅在读取失败时走 state 后备）
    let fromDb = false;
    try {
      const rows = await fetchTable('reminders', 'id=eq.' + id);
      fromDb = true;
      if (rows && rows.length) {
        const r = rows[0];
        const advIdx = this.data.advanceOptions.indexOf(r.advance || 10);
        this.setData({ form: { title: r.title || '', at: r.at || '', note: r.note || '', advance: r.advance || 10 }, advanceIdx: advIdx >= 0 ? advIdx : 2 });
      }
    } catch (e) { /* fallthrough */ }

    if (fromDb) return;

    // 从全局状态读取
    const state = app.globalData.state || (await app.loadState());
    if (!state) return;
    const r = (state.reminders || []).find(x => x.id === id);
    if (!r) return;
    const advIdx = this.data.advanceOptions.indexOf(r.advance || 10);
    this.setData({ form: { title: r.title || '', at: r.at || '', note: r.note || '', advance: r.advance || 10 }, advanceIdx: advIdx >= 0 ? advIdx : 2 });
  },

  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onAdvancePick(e) {
    const idx = e.detail.value;
    this.setData({ 'form.advance': this.data.advanceOptions[idx], advanceIdx: idx });
  },
  onDatePick(e) { this.setData({ 'form.at': e.detail.value }); },

  async saveReminder() {
    const { form, editingId } = this.data;
    if (!form.title.trim()) { wx.showToast({ title: '请填写标题', icon: 'none' }); return; }
    this.setData({ saving: true });

    const record = {
      title: form.title.trim(),
      at: form.at || null,
      note: form.note || '',
      advance: Number(form.advance) || 10,
    };

    if (editingId) {
      // 编辑：优先走数据库表
      try {
        const ok = await updateRow('reminders', { id: editingId }, record);
        if (ok) {
          this.setData({ saving: false });
          wx.showToast({ title: '已保存', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 800);
          return;
        }
      } catch (e) { /* fallthrough */ }

      // 后备：走旧 push 流程
      const state = app.globalData.state;
      const reminders = (state.reminders || []).slice();
      const old = reminders.find(r => r.id === editingId) || {};
      const full = { ...record, id: editingId, done: old.done || false, cat: old.cat || '', createdAt: old.createdAt || Date.now() };
      const idx = reminders.findIndex(r => r.id === editingId);
      if (idx >= 0) reminders[idx] = full; else reminders.unshift(full);
      const next = { ...state, reminders };
      console.warn('state-store push 已移除，状态未持久化');
      const res = { ok: false };
      this.setData({ saving: false });
      if (!res.ok) { wx.showToast({ title: res.error || '保存失败', icon: 'none' }); return; }
      app.globalData.state = next;
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
    } else {
      // 新增：优先走数据库表
      const newRecord = { ...record, created_at: new Date().toISOString() };
      try {
        const newId = await insertRow('reminders', newRecord);
        if (newId) {
          this.setData({ saving: false });
          wx.showToast({ title: '已保存', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 800);
          return;
        }
      } catch (e) { /* fallthrough */ }

      // 后备：走旧 push 流程
      const state = app.globalData.state;
      const reminders = (state.reminders || []).slice();
      const full = { ...newRecord, id: uid(), done: false, cat: '', createdAt: Date.now() };
      reminders.unshift(full);
      const next = { ...state, reminders };
      console.warn('state-store push 已移除，状态未持久化');
      const res = { ok: false };
      this.setData({ saving: false });
      if (!res.ok) { wx.showToast({ title: res.error || '保存失败', icon: 'none' }); return; }
      app.globalData.state = next;
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
    }
  },

  async closeForm() {
    const ok = await confirmDiscard(this, this.data.form, this._formOriginal || JSON.stringify(this.data.form), !!this.data.editingId);
    if (ok) wx.navigateBack();
  },
  noop() {},
});
