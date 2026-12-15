const app = getApp();
const { fetchTable, insertRow, updateRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { uid } = require('../../utils/common');

Page({
  data: {
    editingId: '', form: { text: '', at: '' }, saving: false,
  },

  onLoad(options) {
    this.setData({ editingId: options.id || '' });
    this._formOriginal = JSON.stringify(this.data.form);
    if (options.id) this.loadMemo(options.id);
  },

  async loadMemo(id) {
    // 优先从数据库表 memos 读取（表可读即以数据库为准，即使为空，仅在读取失败时走 state 后备）
    let fromDb = false;
    try {
      const rows = await fetchTable('memos', 'id=eq.' + id);
      fromDb = true;
      if (rows && rows.length) {
        const m = rows[0];
        this.setData({ form: { text: m.content || '', at: m.at || '' } });
      }
    } catch (e) { /* fallthrough */ }

    if (fromDb) return;

    // 从全局状态读取
    const state = app.globalData.state || (await app.loadState());
    if (!state) return;
    const m = (state.memos || []).find(x => x.id === id);
    if (!m) return;
    this.setData({ form: { text: m.text || '', at: m.at || '' } });
  },

  onInput(e) { this.setData({ 'form.text': e.detail.value }); },
  onDatePick(e) { this.setData({ 'form.at': e.detail.value }); },

  async saveMemo() {
    const { form, editingId } = this.data;
    if (!form.text.trim()) { wx.showToast({ title: '请填写内容', icon: 'none' }); return; }
    this.setData({ saving: true });

    const record = {
      content: form.text.trim(),
      at: form.at || null,
    };

    if (editingId) {
      // 编辑：优先走数据库表
      try {
        const ok = await updateRow('memos', { id: editingId }, record);
        if (ok) {
          this.setData({ saving: false });
          wx.showToast({ title: '已保存', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 800);
          return;
        }
      } catch (e) { /* fallthrough */ }

      // 后备：走旧 push 流程
      const state = app.globalData.state;
      const memos = (state.memos || []).slice();
      const old = memos.find(m => m.id === editingId) || {};
      const full = { ...record, id: editingId, text: record.content, done: old.done || false, customer_id: old.customer_id || null, createdAt: old.createdAt || Date.now() };
      const idx = memos.findIndex(m => m.id === editingId);
      if (idx >= 0) memos[idx] = full; else memos.unshift(full);
      const next = { ...state, memos };
      console.warn('state-store push 已移除，状态未持久化');
      const res = { ok: false };
      this.setData({ saving: false });
      if (!res.ok) { wx.showToast({ title: res.error || '保存失败', icon: 'none' }); return; }
      app.globalData.state = next;
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
    } else {
      // 新增：优先走数据库表
      const newRecord = { content: record.content, at: record.at, done: false, created_at: new Date().toISOString() };
      try {
        const newId = await insertRow('memos', newRecord);
        if (newId) {
          this.setData({ saving: false });
          wx.showToast({ title: '已保存', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 800);
          return;
        }
      } catch (e) { /* fallthrough */ }

      // 后备：走旧 push 流程
      const state = app.globalData.state;
      const memos = (state.memos || []).slice();
      const full = { id: uid(), text: record.content, at: record.at, done: false, createdAt: Date.now() };
      memos.unshift(full);
      const next = { ...state, memos };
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
