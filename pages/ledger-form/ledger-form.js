const app = getApp();
const { resolveSchema, todayStr } = require('../../utils/ledger-form-logic');
const { fetchTable, insertRow, updateRow, deleteRow } = require('../../utils/state-store');

Page({
  data: {
    kind: '', formTitle: '', formSchema: null, form: {}, editingId: '',
    customerNames: [], pondOptions: [], fishSpeciesOptions: [], saving: false, formDirty: false,
  },

  onLoad(options) {
    const kind = options.kind || 'delivery';
    const editingId = options.id || '';
    this.setData({ kind, editingId });
    this.loadState(kind, editingId);
  },

  async loadState(kind, editingId) {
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
    this.setData({ formSchema: schema, formTitle: schema.title + (editingId ? '（编辑）' : ''), customerNames, fishSpeciesOptions });

    // 预填
    if (editingId) {
      const form = await this._prefillFromDb(kind, editingId);
      if (form) {
        const pondOpts = form._pondOptions || [];
        delete form._pondOptions;
        this.setData({ form, pondOptions: pondOpts });
      }
    } else {
      this.setData({ form: this._blankForm(kind, settings) });
    }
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

  // 从数据库表预填表单（编辑已有记录）
  async _prefillFromDb(kind, editingId) {
    let record = null;
    let custId = '';
    let custName = '';

    if (kind === 'delivery') {
      const rows = await fetchTable('deliveries', 'id=eq.' + editingId);
      if (rows.length) { record = rows[0]; custId = record.customer_id || record.customerId || ''; custName = record.customer_name || record.customerName || ''; }
    } else if (kind === 'patrol') {
      const rows = await fetchTable('patrols', 'id=eq.' + editingId);
      if (rows.length) { record = rows[0]; custId = record.customer_id || record.customerId || ''; custName = record.customer_name || record.customerName || ''; }
      const findingsRows = await fetchTable('patrol_details', 'patrol_id=eq.' + editingId);
      if (findingsRows.length && record) record.findings = findingsRows;
    } else if (kind === 'service') {
      const rows = await fetchTable('services', 'id=eq.' + editingId);
      if (rows.length) { record = rows[0]; custId = record.customer_id || record.customerId || ''; custName = record.customer_name || record.customerName || ''; }
    } else if (kind === 'water') {
      const rows = await fetchTable('water_logs', 'id=eq.' + editingId);
      if (rows.length) { record = rows[0]; custId = record.customer_id || ''; custName = record.customer_name || ''; }
    } else if (kind === 'disease') {
      const rows = await fetchTable('disease_logs', 'id=eq.' + editingId);
      if (rows.length) { record = rows[0]; custId = record.customer_id || ''; custName = record.customer_name || ''; }
    } else if (kind === 'maint') {
      const rows = await fetchTable('pond_logs', 'id=eq.' + editingId);
      if (rows.length) { record = rows[0]; custId = record.customer_id || ''; custName = record.customer_name || ''; }
    }

    if (!record) return null;

    // 补全客户名
    if (!custName && custId) {
      const c = (this._customers || []).find(c => c.id === custId);
      if (c) custName = c.name;
    }

    const form = this._blankForm(kind, this._settings || {});
    const schema = this.data.formSchema;
    // DB 行列为 snake_case，表单键为 camelCase，需映射
    const DB_KEY_MAP = {
      waterColor: 'water_color', floatHead: 'float_head',
      triggerReasonId: 'trigger_reason_id', diseaseStatus: 'disease_status',
      medName: 'med_name', medVendor: 'med_vendor', medDose: 'med_dose', medCourse: 'med_course',
    };
    schema.fields.forEach(f => {
      if (f.k === 'customerId') { form.customerId = custId || ''; form.customerName = custName || ''; }
      else if (f.k === 'pondId') { form.pondName = record.pond_name || record.pondName || ''; }
      else {
        const dbKey = DB_KEY_MAP[f.k] || f.k;
        const v = record[dbKey] != null ? record[dbKey] : record[f.k];
        if (v != null) form[f.k] = String(v);
      }
    });
    // 字典型枚举回填名称
    schema.fields.forEach(f => {
      if (Array.isArray(f._optNames) && form[f.k]) {
        const idx = f._optIds.indexOf(form[f.k]);
        if (idx >= 0) form[f.k + 'Name'] = f._optNames[idx];
      }
    });
    // 巡塘：从 findings 提取结构化字段（DB 列为 snake_case）
    if (kind === 'patrol' && Array.isArray(record.findings)) {
      const f0 = record.findings[0] || {};
      const FINDING_MAP = { severity: 'severity', feed: 'feed', death: 'death', weather: 'weather', water_color: 'waterColor', float_head: 'floatHead' };
      Object.keys(FINDING_MAP).forEach(sc => {
        const cc = FINDING_MAP[sc];
        const v = f0[sc] != null ? f0[sc] : f0[cc];
        if (v != null && v !== '') form[cc] = String(v);
      });
    }
    // 加载塘口选项
    if (form.customerId) {
      const ponds = await this._fetchPonds(form.customerId);
      form._pondOptions = ponds.map((p, i) => p.name || p.location || ('塘口 ' + (i + 1)));
      // 反查塘口名：water_logs/disease_logs/pond_logs/patrols/services 表只有 pond_id（数字），无 pond_name 列
      if (record.pond_id != null) {
        const pond = ponds.find(p => String(p.id) === String(record.pond_id));
        form.pondName = pond ? (pond.name || pond.location || '') : '';
      }
    }
    return form;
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
    const { kind, form, editingId } = this.data;
    this.setData({ saving: true });
    try {
      const res = await this._saveToDb(kind, form, editingId);
      this.setData({ saving: false });
      if (!res.ok) { wx.showToast({ title: res.error || '保存失败', icon: 'none' }); return; }
      wx.showToast({ title: editingId ? '已更新' : '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
    } catch (e) {
      this.setData({ saving: false });
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
  },

  // 写入数据库表（insertRow / updateRow 替代 saveRecord 的 push）
  async _saveToDb(kind, form, editingId) {
    const isEdit = !!editingId;
    const custId = form.customerId || '';

    if (kind === 'delivery') {
      if (!custId) return { ok: false, error: '请先选择客户' };
      const items = form.items.split(/[，,、\s]+/).filter(Boolean).map(s => {
        const m = s.match(/^(.+?)(\d+.*)$/);
        return m ? { name: m[1].trim(), qty: parseInt(m[2]) || 1, price: 0 } : { name: s, qty: 1, price: 0 };
      });
      const total = Number(form.total) || 0;
      if (isEdit) {
        // 保留原状态：从旧记录读取 status_id
        const oldRows = await fetchTable('deliveries', 'id=eq.' + editingId);
        const oldStatusId = (oldRows[0] && oldRows[0].status_id) || 'ds_todo';
        // 先删除旧明细，再写入新明细
        await deleteRow('delivery_items', { delivery_id: editingId });
        const ok = await updateRow('deliveries', { id: editingId }, { customer_id: custId, date: form.date || todayStr(), total, status_id: form.statusId || oldStatusId });
        if (ok) {
          for (const item of items) {
            const ok = await insertRow('delivery_items', { delivery_id: editingId, name: item.name, qty: item.qty || 1 });
            if (!ok) { wx.showToast({ title: '明细写入失败', icon: 'none' }); return; }
          }
        }
        return { ok, error: ok ? null : '更新失败' };
      }
      const newId = await insertRow('deliveries', { customer_id: custId, date: form.date || todayStr(), total, status_id: 'ds_todo' });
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
      if (isEdit) {
        // 保留原状态：从旧记录读取 status
        const oldRows = await fetchTable('patrols', 'id=eq.' + editingId);
        const oldStatus = (oldRows[0] && oldRows[0].status) || 'pt_todo';
        // 先删除旧 findings，再写入新 findings
        await deleteRow('patrol_details', { patrol_id: editingId });
        const ok = await updateRow('patrols', { id: editingId }, {
          customer_id: custId, pond_id: await this._resolvePondId(custId, form.pondName),
          trigger_reason_id: form.triggerReasonId || '', origin_group_id: form.originGroupId || '',
          severity: form.severity || '', feed: form.feed || '', death: form.death || '',
          weather: form.weather || '', water_color: form.waterColor || '', float_head: form.floatHead || '',
          content: form.content || '', status: form.status || oldStatus, date: form.date || todayStr(),
        });
        if (ok && form.content) {
          const ok2 = await insertRow('patrol_details', {
            patrol_id: editingId, severity: form.severity || '',
            feed: form.feed || '', death: form.death || '',
            weather: form.weather || '', water_color: form.waterColor || '',
            float_head: form.floatHead || '', description: form.content,
          });
          if (!ok2) { wx.showToast({ title: '巡塘记录写入失败', icon: 'none' }); return; }
        }
        return { ok, error: ok ? null : '更新失败' };
      }
      const newId = await insertRow('patrols', {
        customer_id: custId, pond_id: await this._resolvePondId(custId, form.pondName),
        trigger_reason_id: form.triggerReasonId || '', origin_group_id: form.originGroupId || '',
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
      const metricColMap = { ph: 'ph', o2: 'o2', nh3: 'nh3', no2: 'no2', temp: 'temp', trans: 'transparency', hard: 'hardness', carbon: 'carbon', phosph: 'phosphorus' };
      const waterMetrics = (this._settings || {}).waterMetrics || [];
      waterMetrics.forEach(f => {
        if (f.enabled !== false) {
          const col = metricColMap[f.id] || f.id;
          logData[col] = form[f.id] || null;
        }
      });
      if (isEdit) {
        const ok = await updateRow('water_logs', { id: editingId }, logData);
        return { ok, error: ok ? null : '更新失败' };
      }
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
      if (isEdit) {
        const ok = await updateRow('disease_logs', { id: editingId }, logData);
        return { ok, error: ok ? null : '更新失败' };
      }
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
      if (isEdit) {
        const ok = await updateRow('pond_logs', { id: editingId }, logData);
        return { ok, error: ok ? null : '更新失败' };
      }
      const newId = await insertRow('pond_logs', logData);
      return { ok: newId != null && newId !== false, error: (newId != null && newId !== false) ? null : '插入失败' };
    }

    if (kind === 'service') {
      if (isEdit) {
        // 保留原状态与标题：从旧记录读取 status_id / title
        const oldRows = await fetchTable('services', 'id=eq.' + editingId);
        const old = oldRows[0] || {};
        const ok = await updateRow('services', { id: editingId }, {
          customer_id: custId, pond_id: await this._resolvePondId(custId, form.pondName),
          work_type: form.workType || '',
          title: form.content || old.title || '派工任务',
          status_id: form.statusId || old.status_id || 'ss_todo', date: form.date || todayStr(),
        });
        return { ok, error: ok ? null : '更新失败' };
      }
      const newId = await insertRow('services', {
        customer_id: custId, pond_id: await this._resolvePondId(custId, form.pondName),
        work_type: form.workType || '', title: form.content || '派工任务',
        status_id: 'ss_todo', date: form.date || todayStr(), created_at: new Date().toISOString(),
      });
      return { ok: newId != null && newId !== false, error: (newId != null && newId !== false) ? null : '插入失败' };
    }

    return { ok: false, error: '未知记录类型' };
  },

  async closeForm() {
    if (this.data.formDirty) {
      const ok = await new Promise(resolve => { wx.showModal({ title: '未保存的修改', content: '确定放弃修改？', confirmText: '放弃', cancelText: '继续编辑', success: resolve }); });
      if (!ok) return;
    }
    wx.navigateBack();
  },

  noop() {},
});
