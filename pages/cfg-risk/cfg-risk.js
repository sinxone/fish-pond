const app = getApp();
const { fetchTable, updateRow, insertRow } = require('../../utils/state-store');

const CATS = [
  { key: 'water', name: 'A. 水质风险', desc: '测水指标 → 风险等级（氨氮/亚硝酸盐/pH/溶氧等）' },
  { key: 'env', name: 'B. 硬性环境', desc: '塘口物理条件 → 风险标记（淤泥/密度/水色）' },
  { key: 'bio', name: 'C. 生物风险', desc: '病害/虫害/中毒 → 判别口径' },
  { key: 'patrol', name: 'D. 巡塘发现', desc: '巡塘时观察到的异常 → 风险判定' },
];
const LEVELS = [
  { v: 0, t: '正常', c: '#0f766e' }, { v: 1, t: '关注', c: '#b06a1c' },
  { v: 2, t: '预警', c: '#e67e22' }, { v: 3, t: '高危', c: '#c0392b' },
];
const OPS = ['<', '<=', '>', '>=', '='];

Page({
  noop() {},
  data: { cats: CATS, catIdx: 0, rules: [], levels: LEVELS, ops: OPS, showAdd: false, editIdx: -1,
    form: { metric: '', op: '>', value: '', level: 1, text: '', basis: '', enabled: true } },

  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) { wx.reLaunch({ url: '/pages/login/login' }); return; }
    await this.load();
  },
  async load() {
    // 从 risk_rules 表读取
    let rrRow = null;
    try {
      const rows = await fetchTable('risk_rules', 'cols=*&limit=1');
      if (rows && rows.length) rrRow = rows[0];
    } catch (e) { /* 表读取失败兜底 */ }

    const rr = rrRow || {};
    const metricRules = Array.isArray(rr.metric_rules) ? rr.metric_rules : [];
    const cat = CATS[this.data.catIdx].key;
    const rules = metricRules.filter(r => (r.category || 'water') === cat);
    this.setData({ rules, ruleCount: metricRules.length });
  },
  switchCat(e) { this.setData({ catIdx: Number(e.currentTarget.dataset.i) }, () => this.load()); },
  levelText(v) { const l = LEVELS.find(x => x.v === Number(v)); return l ? l.t : '正常'; },

  openAdd() { this.setData({ showAdd: true, editIdx: -1, form: { metric: '', op: '>', value: '', level: 1, text: '', basis: '', enabled: true } }); },
  openEdit(e) {
    const i = Number(e.currentTarget.dataset.i);
    this.setData({ showAdd: true, editIdx: i, form: { ...this.data.rules[i] } });
  },
  closeAdd() { this.setData({ showAdd: false }); },
  onForm(e) { this.setData({ ['form.' + e.currentTarget.dataset.k]: e.detail.value }); },
  toggleEnabled(e) { this.setData({ 'form.enabled': e.detail.value }); },
  pickLevel(e) { this.setData({ 'form.level': Number(e.currentTarget.dataset.v) }); },
  pickOp(e) { this.setData({ 'form.op': e.currentTarget.dataset.op }); },

  async saveRule() {
    const f = this.data.form;
    if (!f.metric || f.value === '') { wx.showToast({ title: '请填指标和阈值', icon: 'none' }); return; }
    const cat = CATS[this.data.catIdx].key;
    const rule = {
      id: f.id || ('rr_' + Date.now().toString(36)),
      category: cat, metric: f.metric, op: f.op, value: Number(f.value),
      level: Number(f.level), text: f.text || '', basis: f.basis || '', enabled: f.enabled !== false,
    };

    // 读取当前 risk_rules 行
    let rrRow = null;
    try {
      const rows = await fetchTable('risk_rules', 'cols=*&limit=1');
      if (rows && rows.length) rrRow = rows[0];
    } catch (e) {}

    const all = Array.isArray(rrRow && rrRow.metric_rules) ? rrRow.metric_rules.slice() : [];
    const exist = all.findIndex(x => x.id === rule.id);
    if (exist >= 0) all[exist] = rule; else all.push(rule);

    // 写回 risk_rules 表
    const ok = rrRow
      ? await updateRow('risk_rules', { id: rrRow.id }, { metric_rules: all })
      : await insertRow('risk_rules', { metric_rules: all });
    if (!ok) { wx.showToast({ title: '保存失败', icon: 'none' }); return; }

    this.setData({ showAdd: false });
    wx.showToast({ title: '已保存', icon: 'success' });
    await this.load();
  },
  async removeRule(e) {
    const i = Number(e.currentTarget.dataset.i);
    const r = this.data.rules[i];
    const ok = await new Promise(res => wx.showModal({ title: '删除规则', content: `删除「${r.metric}」规则？`, success: x => res(x.confirm) }));
    if (!ok) return;

    // 读取当前 risk_rules 行
    let rrRow = null;
    try {
      const rows = await fetchTable('risk_rules', 'cols=*&limit=1');
      if (rows && rows.length) rrRow = rows[0];
    } catch (e) {}

    const all = Array.isArray(rrRow && rrRow.metric_rules) ? rrRow.metric_rules.filter(x => x.id !== r.id) : [];
    const ok2 = rrRow
      ? await updateRow('risk_rules', { id: rrRow.id }, { metric_rules: all })
      : await insertRow('risk_rules', { metric_rules: all });
    if (!ok2) { wx.showToast({ title: '删除失败', icon: 'none' }); return; }

    await this.load();
  },

  // 试算：从 water_logs 表取最近一条测水记录
  async tryRules() {
    let lastWater = null;
    try {
      const rows = await fetchTable('water_logs', 'cols=*&order=date.desc&limit=1');
      if (rows && rows.length) lastWater = rows[0];
    } catch (e) {}

    if (!lastWater) { wx.showToast({ title: '暂无测水记录可试算', icon: 'none' }); return; }

    const hits = this.data.rules.filter(r => {
      if (r.enabled === false) return false;
      const v = Number(lastWater[r.metric] !== undefined ? lastWater[r.metric] : (lastWater.values && lastWater.values[r.metric]));
      if (isNaN(v)) return false;
      const t = Number(r.value);
      switch (r.op) { case '<': return v < t; case '<=': return v <= t; case '>': return v > t; case '>=': return v >= t; case '=': return v === t; default: return false; }
    });
    wx.showModal({ title: '试算结果', content: `最近测水 ${lastWater.date || ''}：命中 ${hits.length} 条规则${hits.length ? '\n' + hits.map(h => h.metric + h.op + h.value + ' → ' + this.levelText(h.level)).join('\n') : ''}`, showCancel: false });
  },

  async resetRules() {
    const ok = await new Promise(res => wx.showModal({ title: '恢复默认', content: '恢复原版默认风险规则？', success: x => res(x.confirm) }));
    if (!ok) return;
    const DICTS = require('../../utils/seed-dicts.js');
    const defaults = DICTS.DEFAULT_RISK_RULES;
    const metricRules = Array.isArray(defaults.metricRules) ? defaults.metricRules : [];

    // 读取当前 risk_rules 行
    let rrRow = null;
    try {
      const rows = await fetchTable('risk_rules', 'cols=*&limit=1');
      if (rows && rows.length) rrRow = rows[0];
    } catch (e) {}

    const ok2 = rrRow
      ? await updateRow('risk_rules', { id: rrRow.id }, { metric_rules: metricRules })
      : await insertRow('risk_rules', { metric_rules: metricRules });
    if (!ok2) { wx.showToast({ title: '恢复失败', icon: 'none' }); return; }

    wx.showToast({ title: '已恢复默认', icon: 'success' });
    await this.load();
  },
});
