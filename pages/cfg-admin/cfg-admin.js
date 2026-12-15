const app = getApp();
const { fetchTable, updateRow } = require('../../utils/state-store');
const { sha256Hex } = require('../../utils/sha256');

const REMIND = [
  { label: '不提前，到点提醒', v: 0 },
  { label: '提前 5 分钟', v: 5 },
  { label: '提前 10 分钟', v: 10 },
  { label: '提前 30 分钟', v: 30 },
  { label: '提前 60 分钟', v: 60 },
  { label: '提前 120 分钟', v: 120 },
];

function newSalt() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

Page({
  data: {
    loading: true,
    user: {}, roleLabel: '管理员',
    oldP: '', newP: '', newP2: '',
    shopName: '', owner: '',
    remindLabels: REMIND.map(r => r.label),
    remindIdx: 2,
  },

  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    const user = app.globalData.sessionUser || {};

    // 优先从 system_config 表读取配置（表为空时也以表为准，不回退旧 settings）
    let shopName = '', owner = '', remindBefore = 10;
    try {
      const rows = await fetchTable('system_config', 'cols=*&limit=1');
      if (rows && rows.length) {
        const cfg = rows[0];
        shopName = cfg.shop_name || '';
        owner = cfg.owner || '';
        remindBefore = cfg.remind_before !== undefined ? cfg.remind_before : 10;
      }
    } catch (e) { /* 忽略，以默认值兜底 */ }

    let idx = REMIND.findIndex(r => r.v === remindBefore);
    if (idx < 0) idx = 2;
    this.setData({
      loading: false, user,
      roleLabel: user.role === 'admin' ? '管理员' : (user.roleName || '操作员'),
      shopName, owner, remindIdx: idx,
    });
  },

  onOld(e) { this.setData({ oldP: e.detail.value }); },
  onNew(e) { this.setData({ newP: e.detail.value }); },
  onNew2(e) { this.setData({ newP2: e.detail.value }); },
  onShop(e) { this.setData({ shopName: e.detail.value }); },
  onOwner(e) { this.setData({ owner: e.detail.value }); },
  onRemind(e) { this.setData({ remindIdx: Number(e.detail.value) }); },

  async changePassword() {
    const { oldP, newP, newP2 } = this.data;
    if (!oldP) { wx.showToast({ title: '请输入当前密码', icon: 'none' }); return; }
    if (newP.length < 4) { wx.showToast({ title: '新密码至少 4 位', icon: 'none' }); return; }
    if (newP !== newP2) { wx.showToast({ title: '两次输入不一致', icon: 'none' }); return; }

    const userId = this.data.user.id;

    // 优先从 users 表读取用户信息（表为空时也以表为准，不回退旧 state.users）
    let salt = '', hash = '', algo = 'sha256';
    try {
      const rows = await fetchTable('users', 'id=eq.' + userId + '&cols=salt,hash,algo');
      if (rows && rows.length) {
        salt = rows[0].salt || '';
        hash = rows[0].hash || '';
        algo = rows[0].algo || 'sha256';
      }
    } catch (e) { /* 忽略，以默认值兜底 */ }

    const checkHash = sha256Hex((salt || '') + '::' + oldP);
    if (checkHash !== hash) { wx.showToast({ title: '当前密码不正确', icon: 'none' }); return; }

    const newSalt = newSalt();
    const newHash = sha256Hex(newSalt + '::' + newP);
    try {
      const ok = await updateRow('users', { id: userId }, { salt: newSalt, hash: newHash, algo: 'sha256' });
      if (!ok) throw new Error('update failed');
    } catch (e) {
      // 后备：写入 app.globalData.state
      const state = app.globalData.state;
      const next = { ...state, users: (state.users || []).map(u => u.id === userId
        ? { ...u, salt: newSalt, hash: newHash, algo: 'sha256' } : u) };
      app.globalData.state = next;
    }
    this.setData({ oldP: '', newP: '', newP2: '' });
    wx.showToast({ title: '密码已修改', icon: 'success' });
  },

  async saveInfo() {
    const { shopName, owner, remindIdx } = this.data;
    const remindBefore = REMIND[remindIdx].v;
    try {
      const ok = await updateRow('system_config', { id: 1 }, {
        shop_name: shopName, owner, remind_before: remindBefore,
      });
      if (!ok) throw new Error('update failed');
    } catch (e) {
      // 后备：写入 app.globalData.state.settings
      const state = app.globalData.state;
      const next = {
        ...state,
        settings: {
          ...state.settings,
          shopName, owner, remindBefore,
        },
      };
      app.globalData.state = next;
    }
    wx.showToast({ title: '信息已保存', icon: 'success' });
  },
});
