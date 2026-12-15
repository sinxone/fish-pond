const { insertRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { uid } = require('../../utils/common');

Page({
  data: {
    form: { text: '', at: '' }, saving: false,
  },

  onLoad() {
    this._formOriginal = JSON.stringify(this.data.form);
  },

  onInput(e) { this.setData({ 'form.text': e.detail.value }); },
  onDatePick(e) { this.setData({ 'form.at': e.detail.value }); },

  async saveMemo() {
    const { form } = this.data;
    if (!form.text.trim()) { wx.showToast({ title: '请填写内容', icon: 'none' }); return; }
    this.setData({ saving: true });

    const record = {
      content: form.text.trim(),
      at: form.at || null,
      done: false,
      created_at: new Date().toISOString(),
    };

    try {
      const ok = await insertRow('memos', record);
      if (ok) {
        this.setData({ saving: false });
        wx.showToast({ title: '已保存', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 800);
        return;
      }
    } catch (e) { /* fallthrough */ }

    // 后备：走旧 push 流程
    const app = getApp();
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
  },

  async closeForm() {
    const ok = await confirmDiscard(this, this.data.form, this._formOriginal || JSON.stringify(this.data.form), false);
    if (ok) wx.navigateBack();
  },
  noop() {},
});
