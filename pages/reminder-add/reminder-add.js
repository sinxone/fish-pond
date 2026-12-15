const { insertRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { uid } = require('../../utils/common');

Page({
  data: {
    form: { title: '', at: '', note: '', advance: 10 }, saving: false,
    advanceOptions: [0, 5, 10, 30, 60, 120], advanceIdx: 2,
  },

  onLoad() {
    this._formOriginal = JSON.stringify(this.data.form);
  },

  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onAdvancePick(e) {
    const idx = e.detail.value;
    this.setData({ 'form.advance': this.data.advanceOptions[idx], advanceIdx: idx });
  },
  onDatePick(e) { this.setData({ 'form.at': e.detail.value }); },

  async saveReminder() {
    const { form } = this.data;
    if (!form.title.trim()) { wx.showToast({ title: '请填写标题', icon: 'none' }); return; }
    this.setData({ saving: true });

    const record = {
      title: form.title.trim(),
      at: form.at || null,
      note: form.note || '',
      advance: Number(form.advance) || 10,
      created_at: new Date().toISOString(),
    };

    try {
      const ok = await insertRow('reminders', record);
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
    const reminders = (state.reminders || []).slice();
    const full = { ...record, id: uid(), done: false, cat: '', createdAt: Date.now() };
    reminders.unshift(full);
    const next = { ...state, reminders };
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
