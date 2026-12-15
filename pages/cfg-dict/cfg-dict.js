const app = getApp();
const { fetchTable, insertRow, updateRow, deleteRow } = require('../../utils/state-store');
const { DICTS, STATUS_GROUPS, SUBTYPE_GROUPS } = require('../../utils/dict-meta.js');

function uid() { return 'cfg_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

// 把「A → B → C」拆成可视化步骤数组
function splitFlow(flow) {
  return String(flow || '').split(/[→>》]/).map(s => s.trim()).filter(Boolean);
}

// ===== DB 表映射 =====
// 返回 { table, where, kind, special? } 或 null（表示从 settings 读取，如 remindCat）
function getSpec(d) {
  if (d.type === 'status') {
    const gk = d.groupKeys[d.groupIdx];
    return { table: 'status_machines', where: { group_name: gk }, kind: 'status' };
  }
  if (d.type === 'subtypes') {
    const gk = d.subGroups[d.subIdx].key;
    return { table: 'ledger_sub_types', where: { group_key: gk }, kind: 'str' };
  }
  const map = {
    brand:       { table: 'brands',             where: {},                                kind: 'obj', hasColor: false },
    tag:         { table: 'customer_tags',      where: {},                                kind: 'obj', hasColor: true },
    level:       { table: 'customer_options',   where: { category: 'level' },             kind: 'str' },
    custType:    { table: 'customer_options',   where: { category: 'cust_type' },         kind: 'str' },
    category:    { table: 'product_categories', where: {},                                kind: 'obj', hasColor: true },
    pondLog:     { table: 'action_options',    where: { category: 'pond_log_type' },     kind: 'str' },
    fishSpecies: { table: 'fish_disease',       where: {},                                kind: 'obj', hasColor: false },
    opMode:      { table: 'pond_options',       where: { category: 'op_mode' },           kind: 'str' },
    farmMode:    { table: 'pond_options',       where: { category: 'farm_mode' },         kind: 'str' },
    waterSrc:    { table: 'pond_options',       where: { category: 'water_src' },         kind: 'str' },
    settleMethod:{ table: 'customer_options',   where: { category: 'settle_method' },     kind: 'str' },
    collection:  { table: 'customer_options',   where: { category: 'collection_reason' }, kind: 'str' },
    trigger:     { table: 'trigger_reasons',    where: {},                                kind: 'str' },
    taboo:       { table: 'taboo_rules',        where: {},                                kind: 'str' },
    medication:  { table: 'medication_spec',    where: {},                                kind: 'str' },
    patrolIssue: { table: 'patrol_types', where: {},                                kind: 'obj', special: 'patrolIssue' },
    originGroup: { table: 'patrol_groups',      where: {},                                kind: 'obj', hasColor: true },
    actions:     { table: 'action_options',     where: { category: 'action' },             kind: 'obj', hasColor: false },
  };
  return map[d.type] || null;
}

// DB 行 → 显示行
function dbToDisplay(row, i, spec) {
  if (spec.special === 'patrolIssue') {
    return { i, id: row.group_code || uid(), name: row.item_name || '', color: 'blue', done: false, extra: row };
  }
  if (spec.kind === 'str') {
    return { i, name: row.name || '', value: row.name || '' };
  }
  return {
    i,
    id: row.code || row.id || uid(),
    name: row.name || '',
    color: row.color || 'blue',
    done: !!row.done,
    extra: row,
  };
}

// 显示值 → DB 记录
function valueToDb(value, index, spec) {
  if (spec.kind === 'str') {
    const record = { name: value, sort_order: index };
    // 合并 where 条件中的 NOT NULL 列（如 category, group_key）
    Object.keys(spec.where || {}).forEach(k => { record[k] = spec.where[k]; });
    return record;
  }
  if (spec.special === 'patrolIssue') {
    const record = { ...value };
    record.item_name = value.name;
    record.sort_order = index;
    // 补 NOT NULL 列
    Object.keys(spec.where || {}).forEach(k => { record[k] = spec.where[k]; });
    // patrol_types 仅 id(SERIAL)/group_code/group_name/item_name/sort_order 列，
    // rowsToValues 的 value 还会带 id/name/color 等非表字段，剔除避免 Supabase 写入 400
    delete record.id;    // SERIAL 列不接受字符串 id
    delete record.name;  // 表无 name 列（字段为 item_name）
    delete record.color; // 表无 color 列
    return record;
  }
  const record = { ...value };
  if (value.id) record.code = value.id;
  delete record.id; // SERIAL 列不接受字符串 id
  if (spec.hasColor === false) delete record.color; // 表无 color 列（如 brands/fish_disease/action_options）
  record.name = value.name;
  if (value.color && spec.hasColor !== false) record.color = value.color;
  if (spec.kind === 'status') record.done = !!value.done;
  record.sort_order = index;
  // 合并 where 条件中的 NOT NULL 列（如 category, group_name, group_code）
  Object.keys(spec.where || {}).forEach(k => { record[k] = spec.where[k]; });
  return record;
}

Page({
  noop() {},
  data: {
    type: '', title: '', desc: '',
    rows: [], kind: 'str', color: false,
    // 状态组模式
    groupKeys: [], groupIdx: 0, groupTitle: '', groupFlow: '', groupDesc: '', flowSteps: [],
    // 子类型模式
    subGroups: [], subIdx: 0,
    showAdd: false, editIdx: -1,
    formName: '', formColor: 'blue', formDone: false,
    colors: [
      { k: 'red', n: '红', bg: '#fdecea', fg: '#c0392b' },
      { k: 'blue', n: '蓝', bg: '#e8f1fb', fg: '#2874a6' },
      { k: 'green', n: '绿', bg: '#e8f6ef', fg: '#0f766e' },
      { k: 'warn', n: '橙', bg: '#fdf3e2', fg: '#b06a1c' },
      { k: 'gray', n: '灰', bg: '#eef1f0', fg: '#667' },
    ],
  },

  onLoad(options) {
    const type = options.type || '';
    const meta = DICTS[type];
    if (!meta) { wx.showToast({ title: '未知配置项', icon: 'none' }); return; }

    // 状态管理：多组切换（含业务流程迷你图）
    if (type === 'status') {
      const groupKeys = Object.keys(STATUS_GROUPS);
      const first = STATUS_GROUPS[groupKeys[0]];
      this.setData({
        type, kind: 'status', color: true,
        title: '状态管理', desc: meta.desc,
        groupKeys, groupIdx: 0,
        groupTitle: first.title,
        groupFlow: first.flow || '',
        groupDesc: first.desc || '',
        flowSteps: splitFlow(first.flow),
      });
      return;
    }

    // 台账流程：子类型分组
    if (type === 'subtypes') {
      const subKeys = Object.keys(SUBTYPE_GROUPS);
      this.setData({
        type, kind: 'str', title: '台账流程', desc: meta.desc || '技术流程细分字典',
        subGroups: subKeys.map(k => ({ key: k, title: SUBTYPE_GROUPS[k].title })),
        subIdx: 0,
      });
      return;
    }

    this.setData({
      type, title: meta.title, desc: meta.desc,
      kind: meta.kind, color: !!meta.color,
    });
  },

  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    await this.loadRows();
  },

  async loadRows() {
    const d = this.data;
    const spec = getSpec(d);

    if (!spec) {
      // remindCat 等无 DB 表类型：从 settings 读取
      const state = app.globalData.state || (await app.loadState()) || {};
      app.globalData.state = state;
      const s = state.settings || {};
      const key = DICTS[d.type].key;
      const raw = s[key] || [];
      const rows = (Array.isArray(raw) ? raw : []).map((v, i) => {
        if (typeof v === 'string') return { i, name: v, value: v };
        return { i, id: v.id || uid(), name: v.name || '', color: v.color || 'blue', done: !!v.done, extra: v };
      });
      this.setData({ rows });
      return;
    }

    // 从 DB 表读取
    const whereFilter = Object.keys(spec.where).map(k => k + '=eq.' + spec.where[k]).join('&');
    const data = await fetchTable(spec.table, whereFilter, 'cols=*&order=sort_order');
    const rows = (data || []).map((row, i) => dbToDisplay(row, i, spec));
    this.setData({ rows });
  },

  switchGroup(e) {
    const idx = Number(e.currentTarget.dataset.i);
    const g = STATUS_GROUPS[this.data.groupKeys[idx]];
    this.setData({ groupIdx: idx, groupTitle: g.title, groupFlow: g.flow || '', groupDesc: g.desc || '', flowSteps: splitFlow(g.flow) }, () => this.loadRows());
  },
  onGroupTitle(e) { this.setData({ groupTitle: e.detail.value }); },
  onGroupFlow(e) { this.setData({ groupFlow: e.detail.value, flowSteps: splitFlow(e.detail.value) }); },
  onGroupDesc(e) { this.setData({ groupDesc: e.detail.value }); },
  switchSub(e) {
    const idx = Number(e.currentTarget.dataset.i);
    this.setData({ subIdx: idx }, () => this.loadRows());
  },

  // ===== 行内编辑（对齐 H5：改在输入框直接改，点保存统一落库）=====
  onRowName(e) {
    const i = Number(e.currentTarget.dataset.i);
    const rows = this.data.rows.slice();
    rows[i].name = e.detail.value;
    this.setData({ rows });
  },
  pickColor(e) {
    const { i, k } = e.currentTarget.dataset;
    const rows = this.data.rows.slice();
    rows[Number(i)].color = k;
    this.setData({ rows });
  },
  toggleDone(e) {
    const i = Number(e.currentTarget.dataset.i);
    const rows = this.data.rows.slice();
    rows[Number(i)].done = e.detail.value;
    this.setData({ rows });
  },
  moveUp(e) {
    const i = Number(e.currentTarget.dataset.i);
    if (i <= 0) return;
    const rows = this.data.rows.slice();
    [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]];
    this.setData({ rows: rows.map((r, idx) => ({ ...r, i: idx })) });
  },
  moveDown(e) {
    const i = Number(e.currentTarget.dataset.i);
    const rows = this.data.rows.slice();
    if (i >= rows.length - 1) return;
    [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]];
    this.setData({ rows: rows.map((r, idx) => ({ ...r, i: idx })) });
  },

  // 把当前 rows（含行内修改）统一持久化
  rowsToValues(rows) {
    const d = this.data;
    return rows.map(r => {
      if (d.kind === 'str') return (r.name || '').trim();
      const old = r.extra || {};
      return { ...old, id: old.id || uid(), name: (r.name || '').trim(), color: r.color || 'blue', ...(d.kind === 'status' ? { done: !!r.done } : {}) };
    }).filter(v => typeof v === 'string' ? v : v.name);
  },

  async saveAll() {
    const rows = this.data.rows;
    if (!rows.length) { wx.showToast({ title: '请先添加项', icon: 'none' }); return; }
    // 状态组模式：保存组元信息（名称/流程/说明）→ settings.statusGroups
    if (this.data.type === 'status') {
      const key = this.data.groupKeys[this.data.groupIdx];
      const state = app.globalData.state || {};
      const settings = { ...(state.settings || {}) };
      const groups = { ...(settings.statusGroups || {}) };
      if (groups[key]) {
        groups[key] = { ...groups[key], title: this.data.groupTitle, flow: this.data.groupFlow, desc: this.data.groupDesc };
        settings.statusGroups = groups;
        const next = { ...state, settings };
        console.warn('state-store push 已移除，状态仅写入内存');
        app.globalData.state = next;
      }
    }
    await this.persist(this.rowsToValues(rows));
    wx.showToast({ title: '已保存', icon: 'success' });
  },

  // ===== 新增弹层 =====
  openAdd() {
    this.setData({ showAdd: true, editIdx: -1, formName: '', formColor: 'blue', formDone: false });
    this._addOriginal = JSON.stringify({ formName: '', formColor: 'blue', formDone: false });
  },
  async closeAdd() {
    const { confirmDiscard } = require('../../utils/form-guard');
    const cur = { formName: this.data.formName, formColor: this.data.formColor, formDone: this.data.formDone };
    const ok = await confirmDiscard(this, cur, this._addOriginal, this.data.editIdx >= 0);
    if (ok) this.setData({ showAdd: false });
  },
  onName(e) { this.setData({ formName: e.detail.value }); },
  pickFormColor(e) { this.setData({ formColor: e.currentTarget.dataset.k }); },
  toggleFormDone(e) { this.setData({ formDone: e.detail.value }); },

  async saveRow() {
    const name = (this.data.formName || '').trim();
    if (!name) { wx.showToast({ title: '请输入名称', icon: 'none' }); return; }
    const d = this.data;
    const rows = d.rows.slice();
    const val = d.kind === 'str' ? name
      : { id: uid(), name, color: d.formColor, ...(d.kind === 'status' ? { done: d.formDone } : {}) };
    rows.push({ i: rows.length, name, value: val, extra: val, color: d.formColor, done: d.formDone });
    await this.persist(this.rowsToValues(rows));
    this.setData({ showAdd: false });
    wx.showToast({ title: '已添加', icon: 'success' });
  },

  async removeRow(e) {
    const i = Number(e.currentTarget.dataset.i);
    const r = this.data.rows[i];
    const confirm = await new Promise(res => wx.showModal({ title: '删除', content: `确定删除「${r.name}」？`, success: x => res(x.confirm) }));
    if (!confirm) return;
    const rows = this.data.rows.slice();
    rows.splice(i, 1);
    await this.persist(this.rowsToValues(rows.map((x, idx) => ({ ...x, i: idx }))));
    wx.showToast({ title: '已删除', icon: 'success' });
  },

  async persist(values) {
    const d = this.data;
    const spec = getSpec(d);

    if (!spec) {
      // remindCat 等无 DB 表类型：写入 settings
      const state = app.globalData.state;
      if (!state) return;
      const s = { ...(state.settings || {}) };
      s[DICTS[d.type].key] = values;
      const next = { ...state, settings: s };
      console.warn('state-store push 已移除，状态未持久化');
      const res = { ok: false };
      if (res.ok) app.globalData.state = next;
      await this.loadRows();
      return;
    }

    // DB 表模式：先清空旧行，再批量插入新行
    const delOk = await deleteRow(spec.table, spec.where);
    if (!delOk) { wx.showToast({ title: '清除旧数据失败', icon: 'none' }); return; }
    for (let i = 0; i < values.length; i++) {
      const record = valueToDb(values[i], i, spec);
      if (record) {
        const insOk = await insertRow(spec.table, record);
        if (!insOk) { wx.showToast({ title: '写入失败', icon: 'none' }); return; }
      }
    }
    await this.loadRows();
  },

  // 恢复默认
  async resetDefault() {
    const confirm = await new Promise(res => wx.showModal({ title: '恢复默认', content: '确定恢复为系统默认配置？当前修改将丢失。', success: x => res(x.confirm) }));
    if (!confirm) return;
    const DICTS2 = require('../../utils/seed-dicts.js');
    const MAP = {
      brand: 'DEFAULT_BRANDS', tag: 'DEFAULT_CUSTOMER_TAGS', level: 'DEFAULT_LEVELS', custType: 'DEFAULT_CUST_TYPES',
      category: 'DEFAULT_PRODUCT_CATEGORIES', remindCat: 'DEFAULT_REMINDER_CATEGORIES', pondLog: 'DEFAULT_POND_LOG_TYPES',
      fishSpecies: 'DEFAULT_FISH_SPECIES', opMode: 'DEFAULT_OP_MODES', farmMode: 'DEFAULT_FARM_MODES',
      waterSrc: 'DEFAULT_WATER_SRCS', settleMethod: 'DEFAULT_SETTLE_METHODS', collection: 'DEFAULT_COLLECTION_REASONS',
      trigger: 'DEFAULT_TRIGGER_REASONS', taboo: 'DEFAULT_TABOO_RULES', medication: 'DEFAULT_MEDICATION_SPEC',
      patrolIssue: 'DEFAULT_PATROL_ISSUE_TYPES', originGroup: 'DEFAULT_ORIGIN_GROUPS', actions: 'DEFAULT_ACTIONS',
    };
    let values;
    if (this.data.type === 'status') {
      const SM = { delivery: 'DEFAULT_DELIVERY_STATUSES', service: 'DEFAULT_SERVICE_STATUSES', payment: 'DEFAULT_PAYMENT_STATUSES', settle: 'DEFAULT_SETTLE_STATUSES', patrol: 'DEFAULT_PATROL_STATUSES' };
      values = JSON.parse(JSON.stringify(DICTS2[SM[this.data.groupKeys[this.data.groupIdx]]] || []));
    } else if (this.data.type === 'subtypes') {
      values = [];
    } else {
      values = JSON.parse(JSON.stringify(DICTS2[MAP[this.data.type]] || []));
    }
    await this.persist(values);
    wx.showToast({ title: '已恢复默认', icon: 'success' });
  },
});
