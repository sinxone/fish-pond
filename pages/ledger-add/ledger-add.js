const app = getApp();
const { resolveSchema, todayStr } = require('../../utils/ledger-form-logic');
const { confirmDiscard } = require('../../utils/form-guard');
const { fetchTable, insertRow } = require('../../utils/state-store');

Page({
  data: {
    kind: '', formTitle: '', formSchema: null, form: {},
    customerNames: [], pondOptions: [], fishSpeciesOptions: [], saving: false, formDirty: false,
  },

  onLoad(options) {
    const kind = options.kind || 'delivery';
    this.setData({ kind });
    this.loadState(kind);
  },

  async loadState(kind) {
    let customers = [];
    let settings = {};
    let fromDb = false;

    // 优先从数据库表读取
    try {
      customers = await fetchTable('customers', 'cols=id,name&order=name&limit=1000');
      // 表可读即以数据库为准（即使为空），仅在读取失败时走 state 后备
      fromDb = true;
      settings = await this._buildSettingsFromDb();
    } catch (e) { /* fallback */ }

    // 从全局状态读取
    if (!fromDb) {
      const state = app.globalData.state || (await app.loadState());
      if (!state) return;
      app.globalData.state = state;
      customers = (state.customers || []).map(c => ({ id: c.id, name: c.name }));
      settings = state.settings || {};
    }

    this._customers = customers;
    this._settings = settings;

    const schema = resolveSchema(kind, settings);
    const customerNames = ['（散客）', ...customers.map(c => c.name)];
    const fishSpeciesOptions = (settings.fishSpecies || []).map(x => typeof x === 'string' ? x : (x.name || ''));
    this.setData({ formSchema: schema, formTitle: schema.title, customerNames, fishSpeciesOptions });

    // 预填空白表单
    this.setData({ form: this._blankForm(kind, settings) });
    this._formOriginal = JSON.stringify(this.data.form);
  },

  // 从数据库表构建 settings 对象（供 resolveSchema 使用）
  async _buildSettingsFromDb() {
    const [fishSpecies, waterMetrics, triggerReasons, originGroups] = await Promise.all([
      fetchTable('fish_disease', 'cols=id,name&order=name'),
      fetchTable('water_metrics', 'cols=id,name,unit,tip,basis,enabled,order&order=order'),
      fetchTable('trigger_reasons', 'cols=id,name&order=name'),
      fetchTable('patrol_groups', 'cols=id,name&order=name'),
    ]);
    return {
      fishSpecies: fishSpecies.map(r => ({ id: r.id, name: r.name })),
      waterMetrics: waterMetrics.map(r => ({ id: r.id, name: r.name, unit: r.unit, tip: r.tip, basis: r.basis, enabled: r.enabled, order: r.order })),
      triggerReasons: triggerReasons.map(r => ({ id: r.id, name: r.name })),
      originGroups: originGroups.map(r => ({ id: r.id, name: r.name })),
    };
  },

  // 读取客户塘口列表（DB 优先，state 后备）
  async _fetchPonds(customerId) {
    try {
      const rows = await fetchTable('customer_ponds', 'customer_id=eq.' + customerId + '&cols=id,name&order=id');
      if (rows.length) return rows;
    } catch (e) { /* fallback */ }
    const state = app.globalData.state || {};
    const c = (state.customers || []).find(c => c.id === customerId);
    return c ? (Array.isArray(c.ponds) ? c.ponds : []) : [];
  },

  // 解析塘口名 → 塘口 ID
  async _resolvePondId(customerId, pondName) {
    if (!pondName) return null;
    const ponds = await this._fetchPonds(customerId);
    const p = ponds.find(p => (p.name || p.location) === pondName);
    return p ? p.id : null;
  },

  _blankForm(kind, settings) {
    const schema = resolveSchema(kind, settings);
    const form = {};
    schema.fields.forEach(f => { form[f.k] = ''; });
    form.date = todayStr();
    return form;
  },

  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value, formDirty: true }); },

  async onCustomerPick(e) {
    const customers = this._customers || [];
    const c = customers[e.detail.value];
    if (!c) { this.setData({ 'form.customerId': '', 'form.customerName': '', pondOptions: [], formDirty: false }); return; }
    const ponds = await this._fetchPonds(c.id);
    this.setData({ 'form.customerId': c.id, 'form.customerName': c.name, formDirty: true, pondOptions: ponds.map((p, i) => p.name || p.location || ('塘口 ' + (i + 1))) });
  },

  onPondPick(e) { this.setData({ 'form.pondName': this.data.pondOptions[e.detail.value] || '', formDirty: true }); },

  onEnumPick(e) {
    const k = e.currentTarget.dataset.k;
    const field = this.data.formSchema.fields.find(f => f.k === k);
    if (!field) return;
    if (Array.isArray(field._optNames)) {
      this.setData({ [`form.${k}`]: field._optIds[e.detail.value] || '', [`form.${k}Name`]: field._optNames[e.detail.value] || '', formDirty: true });
    } else if (field.options === 'fishSpecies') {
      this.setData({ [`form.${k}`]: this.data.fishSpeciesOptions[e.detail.value] || '', formDirty: true });
    } else {
      this.setData({ [`form.${k}`]: field.options[e.detail.value] || '', formDirty: true });
    }
  },

  onDatePick(e) { this.setData({ 'form.date': e.detail.value, formDirty: true }); },

  async saveRecord() {
    const { kind, form } = this.data;
    this.setData({ saving: true });
    try {
      const res = await this._saveToDb(kind, form);
      this.setData({ saving: false });
      if (!res.ok) { wx.showToast({ title: res.error || '保存失败', icon: 'none' }); return; }
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
    } catch (e) {
      this.setData({ saving: false });
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
  },

  // 写入数据库表（仅新增：insertRow）
  async _saveToDb(kind, form) {
    const custId = form.customerId || '';
    const custName = form.customerName || '';

    if (kind === 'delivery') {
      if (!custId) return { ok: false, error: '请先选择客户' };
      const items = form.items.split(/[，,、\s]+/).filter(Boolean).map(s => {
        const m = s.match(/^(.+?)(\d+.*)$/);
        return m ? { name: m[1].trim(), qty: parseInt(m[2]) || 1, price: 0 } : { name: s, qty: 1, price: 0 };
      });
      const total = Number(form.total) || 0;
      const newId = await insertRow('deliveries', {
        customer_id: custId, date: form.date || todayStr(),
        total, status_id: 'ds_todo',
      });
      if (!newId && newId !== 0) return { ok: false, error: '插入失败' };
      if (typeof newId === 'number') {
        for (const item of items) {
          const ok = await insertRow('delivery_items', { delivery_id: newId, name: item.name, qty: item.qty || 1 });
          if (!ok) { wx.showToast({ title: '明细写入失败', icon: 'none' }); return; }
        }
      }
      return { ok: true };
    }

    if (kind === 'patrol') {
      if (!custId) return { ok: false, error: '请先选择客户' };
      const newId = await insertRow('patrols', {
        customer_id: custId, pond_id: await this._resolvePondId(custId, form.pondName),
        trigger_reason_id: form.triggerReasonId || '',
        origin_group_id: form.originGroupId || '',
        severity: form.severity || '', feed: form.feed || '', death: form.death || '',
        weather: form.weather || '', water_color: form.waterColor || '', float_head: form.floatHead || '',
        content: form.content || '', status: 'pt_todo', date: form.date || todayStr(),
      });
      if (!newId && newId !== 0) return { ok: false, error: '插入失败' };
      if (typeof newId === 'number' && form.content) {
        const ok = await insertRow('patrol_details', {
          patrol_id: newId, severity: form.severity || '',
          feed: form.feed || '', death: form.death || '',
          weather: form.weather || '', water_color: form.waterColor || '',
          float_head: form.floatHead || '', description: form.content,
        });
        if (!ok) { wx.showToast({ title: '巡塘记录写入失败', icon: 'none' }); return; }
      }
      return { ok: true };
    }

    if (kind === 'water') {
      if (!custId) return { ok: false, error: '请先选择客户' };
      const logData = {
        customer_id: custId,
        pond_id: await this._resolvePondId(custId, form.pondName),
        date: form.date || todayStr(),
        period: form.period || '',
        note: form.note || '',
      };
      // 测水动态指标：metric_id → 实际列名映射
      const metricColMap = { ph: 'ph', o2: 'o2', nh3: 'nh3', no2: 'no2', temp: 'temp', trans: 'transparency', hard: 'hardness', carbon: 'carbon', phosph: 'phosphorus' };
      const waterMetrics = (this._settings || {}).waterMetrics || [];
      waterMetrics.forEach(f => {
        if (f.enabled !== false) {
          const col = metricColMap[f.id] || f.id;
          logData[col] = form[f.id] || null;
        }
      });
      const newId = await insertRow('water_logs', logData);
      return { ok: newId != null && newId !== false, error: (newId != null && newId !== false) ? null : '插入失败' };
    }

    if (kind === 'disease') {
      if (!custId) return { ok: false, error: '请先选择客户' };
      const logData = {
        customer_id: custId,
        pond_id: await this._resolvePondId(custId, form.pondName),
        fish: form.fish || '',
        type: form.content || '',
        name: form.content || '',
        content: form.content || '',
        symptom: form.symptom || '',
        sample: form.sample || '',
        med_name: form.medName || '',
        med_vendor: form.medVendor || '',
        med_dose: form.medDose || '',
        med_course: form.medCourse || '',
        withdraw: Number(form.withdraw) || 0,
        disease_status: form.diseaseStatus || '',
        closed: false,
        date: form.date || todayStr(),
      };
      const newId = await insertRow('disease_logs', logData);
      return { ok: newId != null && newId !== false, error: (newId != null && newId !== false) ? null : '插入失败' };
    }

    if (kind === 'maint') {
      if (!custId) return { ok: false, error: '请先选择客户' };
      const logData = {
        customer_id: custId,
        pond_id: await this._resolvePondId(custId, form.pondName),
        type: form.maintType || '',
        content: form.content || '',
        date: form.date || todayStr(),
      };
      const newId = await insertRow('pond_logs', logData);
      return { ok: newId != null && newId !== false, error: (newId != null && newId !== false) ? null : '插入失败' };
    }

    if (kind === 'service') {
      if (!custId) return { ok: false, error: '请先选择客户' };
      const newId = await insertRow('services', {
        customer_id: custId, pond_id: await this._resolvePondId(custId, form.pondName),
        work_type: form.workType || '',
        title: form.content || '派工任务',
        status_id: 'ss_todo',
        date: form.date || todayStr(),
        created_at: new Date().toISOString(),
      });
      return { ok: newId != null && newId !== false, error: (newId != null && newId !== false) ? null : '插入失败' };
    }

    return { ok: false, error: '未知记录类型' };
  },

  async closeForm() {
    const ok = await confirmDiscard(this, this.data.form, this._formOriginal, false);
    if (!ok) return;
    wx.navigateBack();
  },

  noop() {},
});
