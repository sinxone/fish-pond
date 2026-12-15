const app = getApp();
const { insertRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { sha256Hex } = require('../../utils/sha256');
const { uid, ROLES, MODULES } = require('../../utils/common');

Page({
  data: {
    form: { username: '', name: '', role: 'operator', roleName: '操作员', password: '', perms: [] },
    roleNames: ROLES.map(r => r.name), roleIdx: 1,
    modules: MODULES, saving: false,
  },

  onLoad() {
    this._formOriginal = JSON.stringify(this.data.form);
  },

  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onRolePick(e) { const r = ROLES[e.detail.value]; this.setData({ 'form.role': r.id, 'form.roleName': r.name, roleIdx: e.detail.value }); },
  togglePerm(e) {
    if (this.data.form.role === 'admin') return;
    const m = e.currentTarget.dataset.m;
    const perms = this.data.form.perms.slice();
    const idx = perms.indexOf(m);
    if (idx >= 0) perms.splice(idx, 1); else perms.push(m);
    this.setData({ 'form.perms': perms });
  },

  async saveUser() {
    const { form } = this.data;
    if (!form.username.trim() || !form.name.trim()) { wx.showToast({ title: '请填写账号和姓名', icon: 'none' }); return; }
    if (!form.password) { wx.showToast({ title: '请填写密码', icon: 'none' }); return; }
    this.setData({ saving: true });

    const salt = 's' + Math.random().toString(36).slice(2);
    const hash = sha256Hex(salt + '::' + form.password);
    const record = {
      username: form.username.trim(),
      name: form.name.trim(),
      role: form.role,
      perms: form.role === 'admin' ? [] : form.perms,
      salt, hash, algo: 'sha256',
      active: true,
      created_at: new Date().toISOString(),
    };

    // 优先走数据库表
    try {
      const newId = await insertRow('users', record);
      if (newId) {
        this.setData({ saving: false });
        wx.showToast({ title: '已保存', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 800);
        return;
      }
    } catch (e) { /* fallthrough */ }

    // 后备：走旧 push 流程
    const state = app.globalData.state;
    const users = (state.users || []).slice();
    const full = { ...record, id: uid(), createdAt: record.created_at };
    users.push(full);
    const next = { ...state, users };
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
