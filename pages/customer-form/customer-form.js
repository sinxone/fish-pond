const app = getApp();
const { fetchTable, insertRow, updateRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');
const { uid } = require('../../utils/common');
const { profileToText } = require('../../utils/customer-model');

Page({
  data: {
    editingId: '',
    form: { name: '', phone: '', wechat: '', address: '', town: '', village: '', tags: [], custType: '', level: '', settle: '', noteTop: '', lat: '', lng: '' },
    tagOptions: [], typeOptions: [], levelOptions: [], settleOptions: [], townOptions: [], villageOptions: [],
    townIdx: 0, villageIdx: 0, typeIdx: 0, levelIdx: 0, settleIdx: 0,
    newTag: '', saving: false,
  },

  onLoad(options) {
    this.setData({ editingId: options.id || '' });
    this.loadData(options.id);
  },

  // 从数据库表读取；读取失败时回退 app.globalData.state
  async loadData(editingId) {
    const db = await this.loadFromDB(editingId);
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
      let customer = db.customer;
      if (editingId && !customer) {
        // 兼容旧 state 中的字符串 id
        const state = app.globalData.state || (await app.loadState());
        if (state) {
          app.globalData.state = state;
          customer = (state.customers || []).find(x => x.id === editingId) || null;
        }
      }
      if (customer) { this._oldProfile = customer.profile; this.fillForm(customer); }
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
    if (editingId) {
      const c = (state.customers || []).find(x => x.id === editingId);
      if (c) { this._oldProfile = c.profile; this.fillForm(c); }
    }
    this._formOriginal = JSON.stringify(this.data.form);
  },

  // 加载客户选项字典和当前编辑的客户记录；数据库读取失败时返回 null
  async loadFromDB(editingId) {
    let typeRows, levelRows, settleRows, tagRows, towns, villages, customer = null;
    try {
      [typeRows, levelRows, settleRows, tagRows, towns, villages] = await Promise.all([
        fetchTable('customer_options', 'category=eq.cust_type', 'cols=name&order=sort_order'),
        fetchTable('customer_options', 'category=eq.level', 'cols=name&order=sort_order'),
        fetchTable('customer_options', 'category=eq.settle_method', 'cols=name&order=sort_order'),
        fetchTable('customer_tags', 'cols=name&order=sort_order'),
        fetchTable('admin_regions', 'level=eq.4', 'cols=id,code,name,parent_id,sort_order&order=sort_order'),
        fetchTable('admin_regions', 'level=eq.5', 'cols=id,code,name,parent_id,sort_order&order=sort_order'),
      ]);
      if (editingId) {
        const rows = await fetchTable('customers', 'id=eq.' + encodeURIComponent(editingId));
        customer = (rows || [])[0] || null;
      }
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
      towns, villages, customer,
      regionByCode, townById, villagesByTownName,
    };
  },

  // 兼容数据库行（cust_type/settle_method/region_code）与旧 state 行（custType/settle/region）
  fillForm(c) {
    const isDb = c.cust_type !== undefined || c.settle_method !== undefined || c.region_code !== undefined;
    let town = '', village = '';
    if (isDb && c.region_code && this._regionByCode) {
      const r = this._regionByCode[c.region_code];
      if (r) {
        if (r.level === 5) {
          const t = this._townById[r.parent_id];
          town = t ? t.name : '';
          village = r.name;
        } else {
          town = r.name;
        }
      }
    } else if (c.region) {
      town = c.region.town || '';
      village = c.region.village || '';
    }
    const form = {
      name: c.name || '', phone: c.phone || '', wechat: c.wechat || '',
      address: c.address || '', town, village,
      tags: Array.isArray(c.tags) ? c.tags : [],
      custType: isDb ? (c.cust_type || '') : (c.custType || ''),
      level: c.level || '',
      settle: isDb ? (c.settle_method || '') : (c.settle || ''),
      noteTop: isDb ? profileToText(c.profile) : (c.noteTop || ''),
      lat: c.lat != null ? String(c.lat) : '', lng: c.lng != null ? String(c.lng) : '',
    };
    // 计算选择器索引
    const townIdx = this.data.townOptions.indexOf(form.town);
    const typeIdx = this.data.typeOptions.indexOf(form.custType);
    const levelIdx = this.data.levelOptions.indexOf(form.level);
    const settleIdx = this.data.settleOptions.indexOf(form.settle);
    const villageList = this.villagesOfTown(form.town);
    const villageIdx = villageList.indexOf(form.village);
    this.setData({
      form,
      townIdx: townIdx >= 0 ? townIdx : 0,
      villageIdx: villageIdx >= 0 ? villageIdx : 0,
      typeIdx: typeIdx >= 0 ? typeIdx : 0,
      levelIdx: levelIdx >= 0 ? levelIdx : 0,
      settleIdx: settleIdx >= 0 ? settleIdx : 0,
      villageOptions: villageList,
    });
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
      profile: (() => {
        let existing = {};
        try {
          const raw = this.data.editingId ? this._oldProfile : null;
          if (typeof raw === 'string') {
            const parsed = JSON.parse(raw);
            existing = (parsed && typeof parsed === 'object') ? parsed : {};
          } else if (raw && typeof raw === 'object') {
            existing = raw;
          }
        } catch (e) { /* 旧数据损坏时忽略 */ }
        const merged = { ...existing };
        if (form.noteTop) merged.noteTop = form.noteTop;
        return JSON.stringify(merged);
      })(),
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
    const { form, editingId } = this.data;
    if (!form.name.trim()) { wx.showToast({ title: '请填写客户名称', icon: 'none' }); return; }
    this.setData({ saving: true });
    // 优先写数据库表
    const record = this.formToDbRecord(form);
    let newId = null;
    let ok = false;
    if (editingId) {
      ok = await updateRow('customers', { id: editingId }, record);
    } else {
      newId = await insertRow('customers', record);
      ok = newId != null && newId !== false;
    }
    this.setData({ saving: false });
    if (ok) {
      const id = (typeof newId === 'number' && newId > 0) ? newId : editingId;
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
    const old = editingId ? (customers.find(c => c.id === editingId) || {}) : {};
    const legacyRecord = {
      id: editingId || uid(),
      name: record.name, phone: record.phone || '', wechat: record.wechat || '',
      address: record.address || '', region: { town: form.town || '', village: form.village || '' },
      tags: form.tags || [], custType: record.cust_type || '', level: record.level || '',
      settle: record.settle_method || '', noteTop: profileToText(record.profile),
      lat: form.lat || '', lng: form.lng || '',
      ponds: old.ponds || [], pondLogs: old.pondLogs || [], waterLogs: old.waterLogs || [],
      diseaseLogs: old.diseaseLogs || [], createdAt: old.createdAt || Date.now(),
    };
    if (editingId) { const idx = customers.findIndex(c => c.id === editingId); if (idx >= 0) customers[idx] = legacyRecord; }
    else customers.unshift(legacyRecord);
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
    const ok = await confirmDiscard(this, this.data.form, this._formOriginal || JSON.stringify(this.data.form), !!this.data.editingId);
    if (ok) wx.navigateBack();
  },
  noop() {},
});
