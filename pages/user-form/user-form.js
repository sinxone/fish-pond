const app = getApp();
const { fetchTable, insertRow, updateRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { sha256Hex } = require('../../utils/sha256');
const { uid, ROLES, MODULES } = require('../../utils/common');

Page({
  data: {
    editingId: '',
    form: { username: '', name: '', role: 'operator', roleName: '操作员', password: '', perms: [] },
    roleNames: ROLES.map(r => r.name), roleIdx: 1,
    modules: MODULES, saving: false,
  },

  onLoad(options) {
    this.setData({ editingId: options.id || '' });
    this._formOriginal = JSON.stringify(this.data.form);
    if (options.id) this.loadUser(options.id);
  },

  async loadUser(id) {
    // 优先从数据库表读取（表可读即以数据库为准，即使为空，仅在读取失败时走 state 后备）
    let fromDb = false;
    try {
      const rows = await fetchTable('users', 'id=eq.' + id);
      fromDb = true;
      if (rows && rows.length) {
        const u = rows[0];
        const roleIdx = ROLES.findIndex(r => r.id === u.role);
        this.setData({
          form: { username: u.username || '', name: u.name || '', role: u.role || 'operator', roleName: (ROLES.find(r => r.id === u.role) || {}).name || '操作员', password: '', perms: Array.isArray(u.perms) ? u.perms : [] },
          roleIdx: roleIdx >= 0 ? roleIdx : 1,
        });
      }
    } catch (e) { /* fallthrough */ }

    if (fromDb) return;

    // 从全局状态读取
    const state = app.globalData.state || (await app.loadState());
    if (!state) return;
    const u = (state.users || []).find(x => x.id === id);
    if (!u) return;
    const roleIdx = ROLES.findIndex(r => r.id === u.role);
    this.setData({
      form: { username: u.username || '', name: u.name || '', role: u.role || 'operator', roleName: (ROLES.find(r => r.id === u.role) || {}).name || '操作员', password: '', perms: Array.isArray(u.perms) ? u.perms : [] },
      roleIdx: roleIdx >= 0 ? roleIdx : 1,
    });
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
    const { form, editingId } = this.data;
    if (!form.username.trim() || !form.name.trim()) { wx.showToast({ title: '请填写账号和姓名', icon: 'none' }); return; }
    if (!editingId && !form.password) { wx.showToast({ title: '请填写密码', icon: 'none' }); return; }
    this.setData({ saving: true });

    const salt = 's' + Math.random().toString(36).slice(2);
    const hash = form.password ? sha256Hex(salt + '::' + form.password) : '';
    const record = {
      username: form.username.trim(),
      name: form.name.trim(),
      role: form.role,
      perms: form.role === 'admin' ? [] : form.perms,
      salt, hash, algo: 'sha256',
      active: true,
    };

    if (editingId) {
      // 编辑：优先从数据库表读取旧记录（保留 salt/hash/active/created_at）
      let old = {};
      try {
        const rows = await fetchTable('users', 'id=eq.' + editingId);
        if (rows && rows.length) old = rows[0];
      } catch (e) { /* fallthrough */ }
      if (!old.id) {
        const state = app.globalData.state;
        old = (state.users || []).find(u => u.id === editingId) || {};
      }
      record.salt = old.salt || salt;
      record.hash = old.hash || sha256Hex(salt + form.password + salt);
      record.active = old.active !== false;
      record.created_at = old.created_at || old.createdAt || new Date().toISOString();

      // 优先走数据库表
      try {
        const ok = await updateRow('users', { id: editingId }, record);
        if (ok) {
          this.setData({ saving: false });
          wx.showToast({ title: '已保存', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 800);
          return;
        }
      } catch (e) { /* fallthrough */ }

      // 后备：走旧 push 流程
      const state = app.globalData.state;
      const users = (state.users || []).slice();
      const full = { ...record, id: editingId, createdAt: record.created_at };
      const idx = users.findIndex(u => u.id === editingId);
      if (idx >= 0) users[idx] = full; else users.push(full);
      const next = { ...state, users };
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
        const newId = await insertRow('users', newRecord);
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
      const full = { ...newRecord, createdAt: newRecord.created_at };
      users.push(full);
      const next = { ...state, users };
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
