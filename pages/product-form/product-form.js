const app = getApp();
const { fetchTable, insertRow, updateRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');

const FALLBACK_UNITS = ['袋', '包', '瓶', '桶', '箱', '万尾', '斤', '公斤', '吨'];
const FALLBACK_SUB_UNITS = ['小袋', '小包', '小瓶', '小桶', '小箱', '小罐'];
const WEIGHT_UNITS = ['g', 'Kg', 'T', '克', '千克', '吨'];
const WEIGHT_TO_GRAM = { 'g': 1, 'Kg': 1000, 'T': 1000000, '克': 1, '千克': 1000, '吨': 1000000 };

const { uid, money } = require('../../utils/common');

// DB products 行 → 页面 UI 所需格式（specs 数组等；detail 存于 specs[0].detail）
function dbProductToUi(p) {
  let specs = [];
  const raw = p.spec;
  if (Array.isArray(raw)) specs = raw;
  else if (raw && typeof raw === 'object') specs = [raw];
  else if (typeof raw === 'string' && raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) specs = parsed;
      else if (parsed && typeof parsed === 'object') specs = [parsed];
    } catch (e) { /* 纯文本规格，走下面兜底 */ }
  }
  if (!specs.length && (p.unit || p.sub_spec_unit)) {
    specs = [{
      unit: p.unit || '',
      price: p.price,
      weight: '',
      weightUnit: p.weight_unit || '千克',
      subSpecs: p.sub_spec_unit ? [{ name: p.sub_spec_unit, qty: 1, weight: 0, weightUnit: p.sub_weight_unit || '克' }] : [],
    }];
  }
  return {
    id: p.id,
    name: p.name || '',
    catId: p.cat_id || '',
    brandId: p.brand_id || '',
    price: p.price,
    stock: p.stock,
    specs,
    desc: p.desc || '',
    detail: (specs[0] && specs[0].detail) || '',
    enabled: p.enabled !== false,
    createdAt: p.created_at || 0,
  };
}

Page({
  data: {
    editingId: '',
    form: { name: '', desc: '', detail: '', catId: '', catName: '', brandId: '', brandName: '', unit: '', weight: '', weightUnit: '千克', price: '', subQty: '', subName: '', subWeightUnit: '克', stock: '' },
    categories: [], categoryNames: [], catIdx: 0,
    brands: [], brandNames: [], brandIdx: 0,
    unitOptions: FALLBACK_UNITS.slice(), unitIdx: 0,
    weightUnits: WEIGHT_UNITS.slice(), weightUnitIdx: 0,
    subUnitIdx: 0, subWeightUnitIdx: 0,
    formSubWeight: 0, formSubPriceText: '', formSubStock: 0, formPriceText: '0.00',
    formCalcText: '', bigCalcText: '', subCalcText: '',
    formPriceEditing: true, formStockEditing: true,
    priceFocus: false, stockFocus: false,
    formSuggestions: [], productCatalog: [],
    saving: false,
  },

  onLoad(options) {
    const id = options.id || '';
    this.setData({ editingId: id });
    wx.setNavigationBarTitle({ title: id ? '编辑产品' : '新增产品' });
    this.loadData(id);
  },

  async loadData(editingId) {
    // 优先从数据库表读取
    const dbResult = await this.loadFromDB(editingId);
    this._dbMode = !!dbResult;
    if (dbResult) {
      const ep = dbResult.editingProduct;
      const rawBrandNames = (ep && ep.brand_id && String(ep.brand_id).indexOf('__raw__') === 0) ? [ep.brand_id.slice(7)] : [];
      this.setData({
        categories: dbResult.categories,
        categoryNames: dbResult.categoryNames,
        brands: dbResult.brands,
        brandNames: ['（不填）', ...dbResult.brands.map(b => b.name), ...rawBrandNames],
        unitOptions: dbResult.unitOptions,
        weightUnits: WEIGHT_UNITS.slice(),
        productCatalog: dbResult.catalog,
      });
      if (ep) {
        this.fillForm(dbProductToUi(ep));
      } else {
        this.setData({ form: { name: '', desc: '', detail: '', catId: '', catName: '', brandId: '', brandName: '', unit: '', weight: '', weightUnit: '千克', price: '', subQty: '', subName: '', subWeightUnit: '克', stock: '' }, formPriceEditing: true, formStockEditing: true });
      }
      this._formOriginal = JSON.stringify(this.data.form);
      return;
    }

    // 从全局状态读取（原逻辑不变）
    const state = app.globalData.state || (await app.loadState());
    if (!state) return;
    app.globalData.state = state;
    const cats = (state.settings && state.settings.productCategories) || [];
    const brands = (state.settings && state.settings.brands) || [];
    const savedUnits = state.settings && state.settings.productUnits;
    const unitOptions = (Array.isArray(savedUnits) && savedUnits.length) ? savedUnits.slice() : FALLBACK_UNITS.slice();
    const savedSubUnits = state.settings && state.settings.subSpecUnits;
    const subUnitOptions = (Array.isArray(savedSubUnits) && savedSubUnits.length) ? savedSubUnits.slice() : FALLBACK_SUB_UNITS.slice();
    let catalog = (state.settings && state.settings.productCatalog) || (require('../../utils/seed-dicts').DEFAULT_PRODUCT_CATALOG) || [];
    // 如果 state 里没有 productCatalog，直接从数据库表读取
    if (!catalog.length) {
      try {
        const dbCatalog = await fetchTable('product_catalog', 'cols=name,desc,detail&order=sort_order');
        catalog = (dbCatalog || []).map(c => ({ name: c.name || '', desc: c.desc || '', detail: c.detail || '' }));
      } catch (e) { /* 忽略 */ }
    }
    this.setData({
      categories: cats, categoryNames: cats.map(c => c.name),
      brands, brandNames: ['（不填）', ...brands.map(b => b.name), ...Array.from(new Set((state.products || []).filter(p => p.brandId && p.brandId.indexOf('__raw__') === 0).map(p => p.brandId.slice(7))))],
      unitOptions, weightUnits: WEIGHT_UNITS.slice(),
      productCatalog: catalog,
    });
    if (editingId) {
      const p = (state.products || []).find(x => x.id === editingId);
      if (p) this.fillForm(p);
    } else {
      this.setData({ form: { name: '', desc: '', detail: '', catId: '', catName: '', brandId: '', brandName: '', unit: '', weight: '', weightUnit: '千克', price: '', subQty: '', subName: '', subWeightUnit: '克', stock: '' }, formPriceEditing: true, formStockEditing: true });
    }
    this._formOriginal = JSON.stringify(this.data.form);
  },

  // 从数据库表加载：分类、品牌、单位、产品目录；编辑时另取整行
  async loadFromDB(editingId) {
    try {
      // 新增模式不需要查 products 表（只用于联想，编辑模式才需要）
      const queries = [
        fetchTable('product_categories', 'cols=code,name,color&order=sort_order'),
        fetchTable('brands', 'cols=code,name&order=sort_order'),
        fetchTable('product_units', 'category=eq.spec_unit&cols=name&order=sort_order'),
        fetchTable('product_units', 'category=eq.sub_spec_unit&cols=name&order=sort_order'),
        fetchTable('product_catalog', 'cols=name,desc,detail&order=sort_order'),
      ];
      if (editingId) queries.unshift(fetchTable('products', 'cols=name,spec&limit=1000'));
      const dbResults = await Promise.all(queries);
      const dbProducts = editingId ? dbResults[0] : [];
      const [dbCats, dbBrands, dbSpecUnits, dbSubUnits, dbCatalog] = dbResults.slice(editingId ? 1 : 0);
      const categories = (dbCats || []).map(c => ({ id: c.code || String(c.id), name: c.name || '', color: c.color || 'blue' }));
      const brands = (dbBrands || []).map(b => ({ id: b.code || String(b.id), name: b.name || '' }));
      const unitOptions = ((dbSpecUnits || []).map(u => u.name).filter(Boolean));
      const catalog = (dbCatalog || []).map(c => ({ name: c.name || '', desc: c.desc || '', detail: c.detail || '' }));

      let editingProduct = null;
      if (editingId) {
        const rows = await fetchTable('products', 'id=eq.' + encodeURIComponent(editingId));
        editingProduct = (rows && rows.length) ? rows[0] : null;
      }

      // 合并进 globalData.state：products/字典以数据库为准，其余键保留（其他页面仍在旧 state 上运行）
      const oldState = app.globalData.state || {};
      const state = {
        ...oldState,
        products: (dbProducts || []).map(dbProductToUi),
        settings: { ...(oldState.settings || {}), productCategories: categories, brands },
      };
      app.globalData.state = state;

      return { state, categories, categoryNames: categories.map(c => c.name), brands, unitOptions, catalog, editingProduct };
    } catch (e) {
      return null;
    }
  },

  fillForm(p) {
    const s0 = (p.specs && p.specs[0]) || {};
    const sub0 = (s0.subSpecs && s0.subSpecs[0]) || {};
    const cats = this.data.categories;
    const brands = this.data.brands;
    const unitOptions = this.data.unitOptions;
    const weightUnits = this.data.weightUnits;
    const blank = {
      name: p.name || '', desc: p.desc || '', detail: p.detail || '',
      catId: p.catId || '', catName: (cats.find(c => c.id === p.catId) || {}).name || '',
      brandId: p.brandId || '', brandName: p.brandId && p.brandId.indexOf('__raw__') === 0 ? p.brandId.slice(7) : ((brands.find(b => b.id === p.brandId) || {}).name || ''),
      unit: s0.unit || '', weight: s0.weight || '',
      weightUnit: (weightUnits.indexOf(s0.weightUnit) >= 0) ? s0.weightUnit : '千克',
      price: s0.price || '', subQty: sub0.qty || '', subName: sub0.name || '',
      subWeightUnit: (weightUnits.indexOf(sub0.weightUnit) >= 0) ? sub0.weightUnit : '克',
      stock: p.stock || '',
    };
    this.setData({
      form: blank,
      formPriceEditing: !(blank.price || ''), formStockEditing: !(blank.stock || ''),
      catIdx: this.data.categoryNames.indexOf(blank.catName) >= 0 ? this.data.categoryNames.indexOf(blank.catName) : 0,
      brandIdx: this.data.brandNames.indexOf(blank.brandName) >= 0 ? this.data.brandNames.indexOf(blank.brandName) : 0,
      unitIdx: unitOptions.indexOf(blank.unit) >= 0 ? unitOptions.indexOf(blank.unit) : 0,
      weightUnitIdx: weightUnits.indexOf(blank.weightUnit) >= 0 ? weightUnits.indexOf(blank.weightUnit) : 0,
      subUnitIdx: unitOptions.indexOf(blank.subName) >= 0 ? unitOptions.indexOf(blank.subName) : 0,
      subWeightUnitIdx: weightUnits.indexOf(blank.subWeightUnit) >= 0 ? weightUnits.indexOf(blank.subWeightUnit) : 0,
    });
    this.updateSpecCalc();
  },

  // ===== 输入与选择 =====
  onInput(e) {
    const k = e.currentTarget.dataset.k;
    this.setData({ [`form.${k}`]: e.detail.value });
    if (k === 'name') { this.filterSuggestions(); return; }
    if (k === 'weight' || k === 'subQty' || k === 'price' || k === 'stock') this.updateSpecCalc();
  },
  onCatPick(e) { const c = this.data.categories[e.detail.value]; this.setData({ 'form.catId': c ? c.id : '', 'form.catName': c ? c.name : '', catIdx: e.detail.value }); },
  onBrandPick(e) {
    const idx = e.detail.value; this.setData({ brandIdx: idx });
    if (idx === 0) { this.setData({ 'form.brandId': '', 'form.brandName': '' }); return; }
    const name = this.data.brandNames[idx]; if (!name) return;
    const b = this.data.brands.find(x => x.name === name);
    if (b) this.setData({ 'form.brandId': b.id, 'form.brandName': b.name });
    else this.setData({ 'form.brandId': '__raw__' + name, 'form.brandName': name });
  },
  onSpecUnitPick(e) { this.setData({ 'form.unit': this.data.unitOptions[e.detail.value] || '', unitIdx: e.detail.value }); this.updateSpecCalc(); },
  onSubUnitPick(e) { this.setData({ 'form.subName': this.data.unitOptions[e.detail.value] || '', subUnitIdx: e.detail.value }); this.updateSpecCalc(); },
  onWeightUnitPick(e) { this.setData({ 'form.weightUnit': this.data.weightUnits[e.detail.value] || '千克', weightUnitIdx: e.detail.value }); this.updateSpecCalc(); },
  onSubWeightUnitPick(e) { this.setData({ 'form.subWeightUnit': this.data.weightUnits[e.detail.value] || '克', subWeightUnitIdx: e.detail.value }); this.updateSpecCalc(); },

  // 名称下拉
  filterSuggestions() {
    const name = (this.data.form.name || '').trim();
    if (!name) { this.setData({ formSuggestions: [], 'form.desc': '' }); return; }
    const hits = this.data.productCatalog.filter(c => c.name.indexOf(name) >= 0 || name.indexOf(c.name) >= 0).slice(0, 5);
    const exact = this.data.productCatalog.find(c => c.name === name);
    this.setData({ formSuggestions: hits, 'form.desc': exact ? (exact.desc || '') : '' });
  },
  selectSuggestion(e) {
    const item = this.data.formSuggestions[e.currentTarget.dataset.i];
    if (!item) return;
    this.setData({ 'form.name': item.name, 'form.desc': item.desc || '', 'form.detail': item.detail || '', formSuggestions: [] });
    this.updateSpecCalc();
  },

  // 金额/库存失焦（与库存完全同款：只切状态，不碰 input 的 value）
  onPriceBlur() { this.setData({ formPriceEditing: false, priceFocus: false }); setTimeout(() => this.updateSpecCalc(), 100); },
  editPrice() { this.setData({ formPriceEditing: true, priceFocus: true }); },
  onStockBlur() { this.setData({ formStockEditing: false, stockFocus: false }); setTimeout(() => this.updateSpecCalc(), 100); },
  editStock() { this.setData({ formStockEditing: true, stockFocus: true }); },

  // 自动计算
  updateSpecCalc() {
    const { name, weight, subQty, weightUnit, subWeightUnit, price, stock, unit, subName } = this.data.form;
    const w = Number(weight) || 0, q = Number(subQty) || 0, p = Number(price) || 0, s = Number(stock) || 0;
    const toGram = WEIGHT_TO_GRAM[weightUnit] || 1;
    const totalGram = w * toGram, perGram = q > 0 ? totalGram / q : 0;
    const totalDisplay = totalGram > 0 ? this.formatWeight(totalGram, weightUnit) : '';
    const perDisplay = perGram > 0 ? this.formatWeight(perGram, subWeightUnit) : '';
    const bigPrice = p > 0 ? '¥' + money(p) + '元/' + (unit || '单位') : '';
    const subPrice = p > 0 && q > 0 ? '¥' + money(p / q) + '元/' + (subName || '单位') : '';
    const bigCalcText = (p > 0 || weight > 0) ? `自动计算：${bigPrice ? bigPrice : ''}${weight > 0 ? '，每' + (unit || '单位') + '重' + totalDisplay : ''}` : '';
    const subCalcText = (q > 0 || perDisplay || subPrice) ? `自动计算：${subPrice ? subPrice + '，' : ''}${q > 0 ? '每' + (unit || '箱') + '/' + q + (subName || '单位') : ''}${perDisplay ? '，每' + (subName || '单位') + '重' + perDisplay : ''}` : '';
    const calcText = name.trim() ? `自动计算：${name.trim()}，${bigPrice ? bigPrice + '，' : ''}${q > 0 ? q + (subName || '单位') : ''}${perDisplay ? '，每' + (subName || '单位') + perDisplay : ''}${subPrice ? '，' + subPrice : ''}` : '';
    this.setData({
      formSubWeight: perGram > 0 ? Number(perGram.toFixed(1)) : 0,
      formSubPriceText: p > 0 && q > 0 ? (p / q).toFixed(2) : '',
      formSubStock: s > 0 && q > 0 ? Number((s * q).toFixed(0)) : 0,
      formPriceText: p > 0 ? p.toFixed(2) : '0.00',
      formCalcText: calcText, bigCalcText, subCalcText,
    });
  },
  formatWeight(grams, unit) {
    if (grams <= 0) return '';
    const fromGram = { '克': 1, 'g': 1, '千克': 1000, 'Kg': 1000, '吨': 1000000, 'T': 1000000 }[unit] || 1;
    const val = grams / fromGram;
    // 按数值大小动态定小数位，避免克转千克时精度丢失（0.05kg 显示成 0.0kg）
    let dec;
    if (unit === '克' || unit === 'g') {
      dec = val >= 100 ? 0 : val >= 1 ? 1 : 2;
    } else if (unit === '千克' || unit === 'Kg') {
      dec = val >= 100 ? 1 : val >= 10 ? 2 : val >= 1 ? 3 : 4;
    } else {
      dec = val >= 100 ? 2 : 3;
    }
    return val.toFixed(dec) + unit;
  },

  // 保存
  async saveProduct() {
    const { form, editingId } = this.data;
    if (!form.name.trim()) { wx.showToast({ title: '请填写产品名称', icon: 'none' }); return; }
    if (!form.unit) { wx.showToast({ title: '请选择大规格单位', icon: 'none' }); return; }
    const price = Number(form.price);
    if (!price || price <= 0) { wx.showToast({ title: '请填写价格', icon: 'none' }); return; }
    const weight = Number(form.weight) || 0;
    const subQty = Number(form.subQty);
    const hasSub = form.subName || subQty > 0;
    if (hasSub && !form.subName) { wx.showToast({ title: '请选择小规格单位', icon: 'none' }); return; }
    const q = subQty > 0 ? subQty : 1;
    const toGram = WEIGHT_TO_GRAM[form.weightUnit] || 1;
    const perGram = weight > 0 ? (weight * toGram) / q : 0;
    const spec = { unit: form.unit, price, weight, weightUnit: form.weightUnit || '千克' };
    if (hasSub) {
      spec.subPrice = price > 0 ? Number((price / q).toFixed(2)) : 0;
      spec.subSpecs = [{ name: form.subName, qty: q, weight: perGram > 0 ? Number(perGram.toFixed(1)) : 0, weightUnit: form.subWeightUnit || '克' }];
    }
    spec.detail = form.detail || '';
    this.setData({ saving: true });

    // 数据库表模式：直接写 products 表
    if (this._dbMode) {
      const record = {
        name: form.name.trim(),
        cat_id: form.catId || '',
        brand_id: form.brandId || '',
        price,
        stock: (form.stock === '' || form.stock == null) ? null : Number(form.stock),
        desc: form.desc || '',
        spec: JSON.stringify([spec]),
      };
      const ok = editingId
        ? await updateRow('products', { id: editingId }, record)
        : await insertRow('products', record);
      this.setData({ saving: false });
      if (!ok) { wx.showToast({ title: '保存失败', icon: 'none' }); return; }
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
      return;
    }

    // 后备：app.globalData.state（原逻辑不变）
    const state = app.globalData.state;
    const products = (state.products || []).slice();
    const old = editingId ? (products.find(p => p.id === editingId) || {}) : {};
    const record = { id: editingId || uid(), name: form.name.trim(), desc: form.desc || '', detail: form.detail || '', catId: form.catId || '', brandId: form.brandId || '', price, stock: form.stock || '', specs: [spec], enabled: old.enabled !== false, createdAt: old.createdAt || Date.now() };
    if (editingId) { const idx = products.findIndex(p => p.id === editingId); if (idx >= 0) products[idx] = record; }
    else products.unshift(record);
    const next = { ...state, products };
    console.warn('state-store push 已移除，状态未持久化');
    const res = { ok: false };
    this.setData({ saving: false });
    if (!res.ok) { wx.showToast({ title: res.error || '保存失败', icon: 'none' }); return; }
    app.globalData.state = next;
    wx.showToast({ title: '已保存', icon: 'success' });
    setTimeout(() => wx.navigateBack(), 800);
  },

  async closeForm() {
    const ok = await confirmDiscard(this, this.data.form, this._formOriginal, !!this.data.editingId);
    if (ok) wx.navigateBack();
  },
  noop() {},
});
