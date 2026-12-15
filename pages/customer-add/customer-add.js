const app = getApp();
const { fetchTable, insertRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { uid } = require('../../utils/common');
const { profileToText } = require('../../utils/customer-model');

Page({
  data: {
    form: { name: '', phone: '', wechat: '', address: '', town: '', village: '', tags: [], custType: '', level: '', settle: '', noteTop: '', lat: '', lng: '' },
    tagOptions: [], typeOptions: [], levelOptions: [], settleOptions: [], townOptions: [], villageOptions: [],
    townIdx: 0, villageIdx: 0, typeIdx: 0, levelIdx: 0, settleIdx: 0,
    newTag: '', saving: false,
  },

  onLoad() {
    this.loadData();
  },

  // 从数据库表读取字典；读取失败时回退 app.globalData.state
  async loadData() {
    const db = await this.loadFromDB();
    if (db) {
      this._dbTowns = db.towns;
      this._dbVillages = db.villages;
      this._regionByCode = db.regionByCode;
      this._townById = db.townById;
      this._villagesByTownName = db.villagesByTownName;
      this.setData({
        tagOptions: db.tagOptions,
        typeOptions: db.typeOptions,
        levelOptions: db.levelOptions,
        settleOptions: db.settleOptions,
        townOptions: db.townOptions,
      });
      this._formOriginal = JSON.stringify(this.data.form);
      return;
    }

    // 从全局状态读取
    const state = app.globalData.state || (await app.loadState());
    if (!state) { this._formOriginal = JSON.stringify(this.data.form); return; }
    app.globalData.state = state;
    const s = state.settings || {};
    // 乡镇列表 + 乡镇→村 映射
    const villagesByTownName = {};
    (s.regions || []).forEach(r => (r.counties || []).forEach(co => (co.towns || []).forEach(t => {
      if (t.name) villagesByTownName[t.name] = (villagesByTownName[t.name] || []).concat(t.villages || []);
    })));
    this._villagesByTownName = villagesByTownName;
    const towns = [];
    (s.regions || []).forEach(r => (r.counties || []).forEach(co => (co.towns || []).forEach(t => { if (t.name && towns.indexOf(t.name) < 0) towns.push(t.name); })));
    this.setData({
      tagOptions: s.customerTags || [],
      typeOptions: s.customerTypes || [],
      levelOptions: s.customerLevels || [],
      settleOptions: s.settleMethods || [],
      townOptions: towns,
    });
    this._formOriginal = JSON.stringify(this.data.form);
  },

  // 加载分类、标签、地区等字典
  async loadFromDB() {
    let typeRows, levelRows, settleRows, tagRows, towns, villages;
    try {
      [typeRows, levelRows, settleRows, tagRows, towns, villages] = await Promise.all([
        fetchTable('customer_options', 'category=eq.cust_type', 'cols=name&order=sort_order'),
        fetchTable('customer_options', 'category=eq.level', 'cols=name&order=sort_order'),
        fetchTable('customer_options', 'category=eq.settle_method', 'cols=name&order=sort_order'),
        fetchTable('customer_tags', 'cols=name&order=sort_order'),
        fetchTable('admin_regions', 'level=eq.4', 'cols=id,code,name,parent_id,sort_order&order=sort_order'),
        fetchTable('admin_regions', 'level=eq.5', 'cols=id,code,name,parent_id,sort_order&order=sort_order'),
      ]);
    } catch (e) { return null; }
    typeRows = typeRows || []; levelRows = levelRows || []; settleRows = settleRows || [];
    tagRows = tagRows || []; towns = towns || []; villages = villages || [];
    const typeOptions = typeRows.map(r => r.name).filter(Boolean);
    const levelOptions = levelRows.map(r => r.name).filter(Boolean);
    const settleOptions = settleRows.map(r => r.name).filter(Boolean);
    const tagOptions = tagRows.map(r => r.name).filter(Boolean);
    // region_code → 地区信息；乡镇 id → 乡镇行；乡镇名 → 村名列表
    const townById = {};
    towns.forEach(t => { townById[t.id] = t; });
    const regionByCode = {};
    towns.forEach(t => { regionByCode[t.code || String(t.id)] = { name: t.name, level: 4, parent_id: t.parent_id }; });
    villages.forEach(v => { regionByCode[v.code || String(v.id)] = { name: v.name, level: 5, parent_id: v.parent_id }; });
    const villagesByTownName = {};
    villages.forEach(v => {
      const town = townById[v.parent_id];
      if (town && town.name) (villagesByTownName[town.name] = villagesByTownName[town.name] || []).push(v.name);
    });

    return {
      tagOptions, typeOptions, levelOptions, settleOptions,
      townOptions: towns.map(t => t.name),
      towns, villages,
      regionByCode, townById, villagesByTownName,
    };
  },

  villagesOfTown(town) {
    if (!town || !this._villagesByTownName) return [];
    return this._villagesByTownName[town] || [];
  },

  // 表单 → customers 表记录（数据库列名）
  formToDbRecord(form) {
    const record = {
      name: form.name.trim(),
      phone: form.phone || '',
      wechat: form.wechat || '',
      address: form.address || '',
      cust_type: form.custType || '',
      level: form.level || '',
      settle_method: form.settle || '',
      tags: form.tags || [],
      profile: form.noteTop ? JSON.stringify({ noteTop: form.noteTop }) : '{}',
    };
    const code = this.regionToCode(form.town, form.village);
    if (code) record.region_code = code;
    if (form.lat) record.lat = Number(form.lat);
    if (form.lng) record.lng = Number(form.lng);
    return record;
  },

  // 乡镇/村 → admin_regions.code
  regionToCode(town, village) {
    if (!town) return '';
    const t = (this._dbTowns || []).find(x => x.name === town);
    if (!t) return '';
    if (!village) return t.code || String(t.id);
    const v = (this._dbVillages || []).find(x => x.name === village && x.parent_id === t.id);
    return v ? (v.code || String(v.id)) : (t.code || String(t.id));
  },

  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onTagInput(e) { this.setData({ newTag: e.detail.value }); },

  onTagPick(e) {
    const idx = e.currentTarget.dataset.i;
    const tag = this.data.tagOptions[idx];
    if (tag && this.data.form.tags.indexOf(tag) < 0) {
      this.setData({ 'form.tags': [...this.data.form.tags, tag] });
    }
  },
  removeTag(e) {
    const idx = e.currentTarget.dataset.i;
    const tags = [...this.data.form.tags];
    tags.splice(idx, 1);
    this.setData({ 'form.tags': tags });
  },
  addTag() {
    const name = (this.data.newTag || '').trim();
    if (!name) return;
    if (this.data.form.tags.indexOf(name) < 0) {
      this.setData({ 'form.tags': [...this.data.form.tags, name], newTag: '' });
    }
  },
  onTypePick(e) { this.setData({ 'form.custType': this.data.typeOptions[e.detail.value] || '', typeIdx: e.detail.value }); },
  onLevelPick(e) { this.setData({ 'form.level': this.data.levelOptions[e.detail.value] || '', levelIdx: e.detail.value }); },
  onSettlePick(e) { this.setData({ 'form.settle': this.data.settleOptions[e.detail.value] || '', settleIdx: e.detail.value }); },
  onTownPick(e) {
    const idx = e.detail.value;
    const town = this.data.townOptions[idx];
    this.setData({ 'form.town': town || '', townIdx: idx, 'form.village': '', villageIdx: 0, villageOptions: this.villagesOfTown(town) });
  },
  onVillagePick(e) { this.setData({ 'form.village': this.data.villageOptions[e.detail.value] || '', villageIdx: e.detail.value }); },

  async saveCustomer() {
    const { form } = this.data;
    if (!form.name.trim()) { wx.showToast({ title: '请填写客户名称', icon: 'none' }); return; }
    this.setData({ saving: true });
    // 优先写数据库表（仅新增）
    const record = this.formToDbRecord(form);
    const newId = await insertRow('customers', record);
    this.setData({ saving: false });
    if (newId) {
      const id = typeof newId === 'number' ? newId : null;
      this.syncStateAfterSave(Object.assign({}, record, { id }));
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
      return;
    }
    // 数据库不可用时写回 app.globalData.state
    const state = app.globalData.state || (await app.loadState());
    if (!state) { wx.showToast({ title: '保存失败', icon: 'none' }); return; }
    app.globalData.state = state;
    const customers = (state.customers || []).slice();
    const legacyRecord = {
      id: uid(),
      name: record.name, phone: record.phone || '', wechat: record.wechat || '',
      address: record.address || '', region: { town: form.town || '', village: form.village || '' },
      tags: form.tags || [], custType: record.cust_type || '', level: record.level || '',
      settle: record.settle_method || '', noteTop: profileToText(record.profile),
      lat: form.lat || '', lng: form.lng || '',
      ponds: [], pondLogs: [], waterLogs: [], diseaseLogs: [], createdAt: Date.now(),
    };
    customers.unshift(legacyRecord);
    const next = { ...state, customers };
    console.warn('state-store push 已移除，状态未持久化');
    const res = { ok: false };
    if (!res.ok) { wx.showToast({ title: res.error || '保存失败', icon: 'none' }); return; }
    app.globalData.state = next;
    wx.showToast({ title: '已保存', icon: 'success' });
    setTimeout(() => wx.navigateBack(), 800);
  },

  // 写入后同步全局状态（供未迁移页面读取）
  syncStateAfterSave(record) {
    const state = app.globalData.state;
    if (!state) return;
    const customers = (state.customers || []).slice();
    const idx = customers.findIndex(c => String(c.id) === String(record.id));
    const legacy = {
      id: record.id,
      name: record.name, phone: record.phone || '', wechat: record.wechat || '',
      address: record.address || '', region: { town: this.data.form.town || '', village: this.data.form.village || '' },
      tags: Array.isArray(record.tags) ? record.tags : [],
      custType: record.cust_type || '', level: record.level || '',
      settle: record.settle_method || '', noteTop: profileToText(record.profile),
      lat: record.lat != null ? String(record.lat) : '', lng: record.lng != null ? String(record.lng) : '',
      createdAt: idx >= 0 ? (customers[idx].createdAt || Date.now()) : Date.now(),
    };
    if (idx >= 0) customers[idx] = Object.assign({}, customers[idx], legacy);
    else customers.unshift(legacy);
    app.globalData.state = { ...state, customers };
  },

  getLocation() {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        this.setData({ 'form.lat': String(res.latitude), 'form.lng': String(res.longitude) });
      },
      fail: () => { wx.showToast({ title: '获取定位失败', icon: 'none' }); },
    });
  },
  clearLocation() { this.setData({ 'form.lat': '', 'form.lng': '' }); },

  async closeForm() {
    const ok = await confirmDiscard(this, this.data.form, this._formOriginal || JSON.stringify(this.data.form), false);
    if (ok) wx.navigateBack();
  },
  noop() {},
});
