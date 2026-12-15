const app = getApp();
const { fetchTable, insertRow, updateRow, deleteRow } = require('../../utils/state-store');
const { confirmDiscard } = require('../../utils/form-guard');

function money(n) {
  return Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// 分类颜色池：新增分类时随机取一个，不用手动选
const CAT_COLORS = ['blue', 'green', 'orange', 'purple', 'red'];
const CAT_COLOR_HEX = {
  blue: '#3b6ca8', green: '#0f766e', orange: '#b45309', purple: '#7c3aed', red: '#c0392b',
};
const FALLBACK_CATS = [
  { id: 'pc_feed', name: '饲料', color: 'blue' },
  { id: 'pc_fry', name: '鱼苗', color: 'green' },
  { id: 'pc_med', name: '药品', color: 'orange' },
  { id: 'pc_tool', name: '渔需物资', color: 'purple' },
  { id: 'pc_other', name: '其他', color: 'red' },
];

// DB products 行 → 页面 UI 所需格式（specs 数组等）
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
    enabled: p.enabled !== false,
    createdAt: p.created_at || 0,
  };
}

Page({
  data: {
    loading: true,
    state: null,
    filter: 'all', // 'all' = 全部；点分类进入筛选，再点同一分类取消回到全部
    categories: [],
    categoryNames: [],
    filtered: [],
    listTitle: '全部产品',
    cardStyle: '',
    curCatHex: '',
    brands: [],
    canEdit: true, canToggle: true, canDelete: true, // 权限控制
    // 分类表单（新增/编辑共用）
    showCatForm: false,
    editingCatId: '',
    catForm: { name: '' },
  },

  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    // 权限检查：admin 全权限；operator 可编辑/停用；viewer 只读
    const su = app.globalData.sessionUser || {};
    const perms = su.perms || [];
    const isAdmin = su.role === 'admin';
    this.setData({
      canEdit: isAdmin || perms.indexOf('product:edit') >= 0,
      canToggle: isAdmin || perms.indexOf('product:toggle') >= 0,
      canDelete: isAdmin || perms.indexOf('product:delete') >= 0,
    });
    if (this._skipNextRefresh) {
      this._skipNextRefresh = false;
      this.refresh(true); // 静默刷新：不闪 loading
    } else {
      await this.refresh();
    }
  },

  async refresh(silent) {
    if (!silent) this.setData({ loading: true });

    // 优先从数据库表读取
    const dbResult = await this.loadFromDB();
    this._dbMode = !!dbResult;
    if (dbResult) {
      this.setData({
        loading: false,
        state: dbResult.state,
        categories: dbResult.categories,
        categoryNames: dbResult.categoryNames,
        brands: dbResult.brands,
      });
      this.applyFilter();
      return;
    }

    // 从全局状态读取（原逻辑不变）
    const state = app.globalData.state || (await app.loadState());
    if (!state) { this.setData({ loading: false }); return; }
    app.globalData.state = state;

    const cats = (state.settings && state.settings.productCategories) || FALLBACK_CATS;
    const brands = (state.settings && state.settings.brands) || [];

    this.setData({
      loading: false,
      state,
      categories: cats.map(c => ({
        ...c,
        hex: CAT_COLOR_HEX[c.color] || CAT_COLOR_HEX.blue,
        count: (state.products || []).filter(p => (p.catId || '') === c.id).length,
      })),
      categoryNames: cats.map(c => c.name),
      brands,
    });
    this.applyFilter();
  },

  // 从数据库表加载产品、分类、品牌、送货状态
  async loadFromDB() {
    try {
      const [dbProducts, dbCats, dbBrands, dbDeliveryStatuses] = await Promise.all([
        fetchTable('products', 'cols=*&order=created_at.desc'),
        fetchTable('product_categories', 'cols=code,name,color&order=sort_order'),
        fetchTable('brands', 'cols=code,name&order=sort_order'),
        fetchTable('status_machines', 'group_name=eq.delivery', 'cols=code,name,done'),
      ]      );

      const categories = (dbCats || []).map(c => ({
        id: c.code || String(c.id), name: c.name || '', color: c.color || 'blue',
      }));
      const brands = (dbBrands || []).map(b => ({
        id: b.code || String(b.id), name: b.name || '',
      }));
      const products = dbProducts.map(dbProductToUi);
      const deliveryStatuses = (dbDeliveryStatuses || []).map(s => ({
        id: s.code || String(s.id), name: s.name || '', done: !!s.done,
      }));

      // 合并进 globalData.state：products/字典以数据库为准，其余键保留（其他页面仍在旧 state 上运行）
      const oldState = app.globalData.state || {};
      const state = {
        ...oldState,
        products,
        settings: { ...(oldState.settings || {}), productCategories: categories, brands, deliveryStatuses },
      };
      app.globalData.state = state;

      return {
        state,
        categories: categories.map(c => ({
          ...c,
          hex: CAT_COLOR_HEX[c.color] || CAT_COLOR_HEX.blue,
          count: products.filter(p => (p.catId || '') === c.id).length,
        })),
        categoryNames: categories.map(c => c.name),
        brands,
      };
    } catch (e) {
      return null;
    }
  },

  // 点分类：进入筛选；再点同一分类 → 取消，回到全部
  switchFilter(e) {
    const f = e.currentTarget.dataset.f;
    this.setData({ filter: this.data.filter === f ? 'all' : f });
    this.applyFilter();
  },

  applyFilter() {
    const { filter, state, categories } = this.data;
    const products = (state.products || []).map(p => {
      let brandName = '';
      if (p.brandId) {
        if (p.brandId.indexOf('__raw__') === 0) brandName = p.brandId.slice(7);
        else brandName = ((this.data.brands || []).find(b => String(b.id) === String(p.brandId)) || {}).name || '';
      }
      let catName = '';
      if (p.catId) {
        catName = ((this.data.categories || []).find(c => String(c.id) === String(p.catId)) || {}).name || '';
      }
      return {
        ...p, brandName, catName,
        priceText: money(p.price),
        stockText: p.stock === '' || p.stock === null ? '未填' : p.stock,
        // 规格精简展示：1箱=5千克·10包·¥165/箱·每包500克·¥16.5/包
        specsText: (p.specs && p.specs.length)
          ? p.specs.map(s => {
              let t = '1 ' + s.unit;
              if (s.weight) t += '=' + s.weight + (s.weightUnit || '千克');
              t += '·¥' + money(s.price) + '/' + s.unit;
              const sub = (s.subSpecs || [])[0];
              if (sub && sub.name) {
                t += '·' + sub.qty + sub.name;
                if (sub.weight) t += '·每' + sub.name + sub.weight + (sub.weightUnit || '克');
                t += '·¥' + money(s.subPrice || 0) + '/' + sub.name;
              }
              return t;
            }).join('　')
          : '',
        desc: p.desc || '',
      };
    });
    const filtered = filter === 'all' ? products : products.filter(p => (p.catId || '') === filter);
    const cat = categories.find(c => String(c.id) === String(filter));
    this.setData({
      filtered,
      listTitle: cat ? cat.name + '（' + filtered.length + ' 个产品）' : '全部产品（' + filtered.length + '）',
      curCatHex: cat ? cat.hex : '',
      cardStyle: cat ? ('border-left: 8rpx solid ' + cat.hex) : '',
    });
  },

  // ===== 产品表单（全屏弹层）：大规格 = 单位 + 价格；小规格 = 数量 + 单位 + 重量 =====
  openForm(e) {
    const id = e && e.currentTarget && e.currentTarget.dataset.id;
    // 有 id 走编辑页（product-form），无 id 走新增页（product-add）
    const url = id ? '/pages/product-form/product-form?id=' + id : '/pages/product-add/product-add';
    this._skipNextRefresh = true; // 返回时静默刷新数据，不闪 loading
    wx.navigateTo({ url });
  },

  noop() {},

  // 引用检查：产品名是否出现在未完成的送货单货品里
  _usageCheck(name) {
    const state = app.globalData.state || {};
    const deliveryStatuses = ((state.settings || {}).deliveryStatuses || []);
    const doneId = (deliveryStatuses.find(s => s.done) || {}).id || 'ds_done';
    const count = (state.deliveries || []).filter(d => {
      if ((d.statusId || 'ds_todo') === doneId) return false;
      return (Array.isArray(d.items) ? d.items : []).some(i => (i.name || '').indexOf(name) >= 0);
    }).length;
    return count;
  },

  async toggleProduct(e) {
    const id = e.currentTarget.dataset.id;
    const p = (this.data.state.products || []).find(x => String(x.id) === String(id));
    if (!p) return;
    if (p.enabled !== false) {
      const usage = this._usageCheck(p.name);
      if (usage > 0) {
        const go = await new Promise(resolve => {
          wx.showModal({
            title: '停用产品',
            content: '该产品有 ' + usage + ' 张未完成送货单引用，停用后新送货单将无法选择（历史单据不受影响）。确定停用？',
            confirmText: '停用',
            cancelText: '取消',
            success: resolve,
          });
        });
        if (!go.confirm) return;
      }
    }
    if (this._dbMode) {
      const nextEnabled = p.enabled === false ? true : false;
      const ok = await updateRow('products', { id: p.id }, { enabled: nextEnabled });
      if (ok) {
        wx.showToast({ title: nextEnabled === false ? '已停用' : '已启用', icon: 'success' });
        this.refresh();
      } else {
        wx.showToast({ title: '操作失败', icon: 'none' });
      }
      return;
    }
    const state = app.globalData.state;
    const products = (state.products || []).map(x => x.id === id ? { ...x, enabled: x.enabled === false ? true : false } : x);
    const next = { ...state, products };
    console.warn('state-store push 已移除，状态未持久化');
    const r = { ok: false };
    if (r.ok) {
      app.globalData.state = next;
      wx.showToast({ title: products.find(x => x.id === id).enabled === false ? '已停用' : '已启用', icon: 'success' });
      this.refresh();
    }
  },

  async removeProduct(e) {
    const id = e.currentTarget.dataset.id;
    const p = (this.data.state.products || []).find(x => String(x.id) === String(id));
    if (!p) return;
    const usage = this._usageCheck(p.name);
    const content = usage > 0
      ? '该产品有 ' + usage + ' 张未完成送货单引用，删除后这些单据将无法追溯。确定删除？'
      : '删除后不可恢复，确定？';
    const res = await new Promise(resolve => {
      wx.showModal({ title: '删除产品', content, confirmText: '删除', cancelText: '取消', success: resolve });
    });
    if (!res.confirm) return;
    if (this._dbMode) {
      const ok = await deleteRow('products', { id: p.id });
      if (ok) { wx.showToast({ title: '已删除', icon: 'success' }); this.refresh(); }
      else { wx.showToast({ title: '删除失败', icon: 'none' }); }
      return;
    }
    const state = app.globalData.state;
    const next = { ...state, products: (state.products || []).filter(x => x.id !== id) };
    console.warn('state-store push 已移除，状态未持久化');
    const r = { ok: false };
    if (r.ok) { app.globalData.state = next; wx.showToast({ title: '已删除', icon: 'success' }); this.refresh(); }
  },

  // ===== 分类管理（新增/编辑/删除；颜色随机） =====
  openCatForm(e) {
    const id = e && e.currentTarget && e.currentTarget.dataset.id;
    if (id) {
      const c = (this.data.categories || []).find(x => String(x.id) === String(id));
      if (c) {
        const catForm = { name: c.name };
        this.setData({ showCatForm: true, editingCatId: id, catForm });
        this._catOriginal = JSON.stringify(catForm);
        return;
      }
    }
    const catForm = { name: '' };
    this.setData({ showCatForm: true, editingCatId: '', catForm });
    this._catOriginal = JSON.stringify(catForm);
  },
  async closeCatForm() {
    const ok = await confirmDiscard(this, this.data.catForm, this._catOriginal, !!this.data.editingCatId);
    if (ok) this.setData({ showCatForm: false });
  },
  onCatNameInput(e) { this.setData({ 'catForm.name': e.detail.value }); },

  async saveCat() {
    const { catForm, editingCatId } = this.data;
    if (!catForm.name.trim()) { wx.showToast({ title: '请填写分类名称', icon: 'none' }); return; }

    // 数据库表模式
    if (this._dbMode) {
      if (editingCatId) {
        const ok = await updateRow('product_categories', { code: editingCatId }, { name: catForm.name.trim() });
        if (ok) {
          wx.showToast({ title: '分类已更新', icon: 'success' });
          this.setData({ showCatForm: false });
          this.refresh();
        } else {
          wx.showToast({ title: '更新失败', icon: 'none' });
        }
      } else {
        if (this.data.categories.some(c => c.name === catForm.name.trim())) { wx.showToast({ title: '分类名称已存在', icon: 'none' }); return; }
        const used = this.data.categories.map(c => c.color);
        const pool = CAT_COLORS.filter(c => used.indexOf(c) < 0);
        const color = pool.length ? pool[Math.floor(Math.random() * pool.length)] : CAT_COLORS[Math.floor(Math.random() * CAT_COLORS.length)];
        const code = 'pc_' + Date.now().toString(36);
        const ok = await insertRow('product_categories', { code, name: catForm.name.trim(), color, sort_order: this.data.categories.length });
        if (ok) {
          wx.showToast({ title: '分类已添加', icon: 'success' });
          this.setData({ showCatForm: false });
          this.refresh();
        } else {
          wx.showToast({ title: '添加失败', icon: 'none' });
        }
      }
      return;
    }

    // 后备：从 settings 读取（原逻辑不变）
    const state = app.globalData.state;
    const cats = (state.settings && state.settings.productCategories) || FALLBACK_CATS.slice();
    if (editingCatId) {
      const next = { ...state, settings: { ...(state.settings || {}), productCategories: cats.map(c => c.id === editingCatId ? { ...c, name: catForm.name.trim() } : c) } };
      console.warn('state-store push 已移除，状态未持久化');
      const res = { ok: false };
      if (res.ok) { app.globalData.state = next; wx.showToast({ title: '分类已更新', icon: 'success' }); this.setData({ showCatForm: false }); this.refresh(); }
    } else {
      if (cats.some(c => c.name === catForm.name.trim())) { wx.showToast({ title: '分类名称已存在', icon: 'none' }); return; }
      const used = cats.map(c => c.color);
      const pool = CAT_COLORS.filter(c => used.indexOf(c) < 0);
      const color = pool.length ? pool[Math.floor(Math.random() * pool.length)] : CAT_COLORS[Math.floor(Math.random() * CAT_COLORS.length)];
      const newCat = { id: 'pc_' + Date.now().toString(36), name: catForm.name.trim(), color };
      const next = { ...state, settings: { ...(state.settings || {}), productCategories: [...cats, newCat] } };
      console.warn('state-store push 已移除，状态未持久化');
      const res = { ok: false };
      if (res.ok) { app.globalData.state = next; wx.showToast({ title: '分类已添加', icon: 'success' }); this.setData({ showCatForm: false }); this.refresh(); }
    }
  },

  async removeCat(e) {
    const id = e.currentTarget.dataset.id;
    const res = await new Promise(resolve => {
      wx.showModal({ title: '删除分类', content: '删除后该分类下的产品将变为未分类，确定？', success: resolve });
    });
    if (!res.confirm) return;

    // 数据库表模式
    if (this._dbMode) {
      const ok = await deleteRow('product_categories', { code: id });
      if (ok) {
        wx.showToast({ title: '已删除', icon: 'success' });
        if (this.data.filter === id) this.setData({ filter: 'all' });
        this.refresh();
      } else {
        wx.showToast({ title: '删除失败', icon: 'none' });
      }
      return;
    }

    // 后备：从 settings 读取（原逻辑不变）
    const state = app.globalData.state;
    const cats = ((state.settings && state.settings.productCategories) || FALLBACK_CATS).filter(c => c.id !== id);
    const next = { ...state, settings: { ...(state.settings || {}), productCategories: cats } };
    console.warn('state-store push 已移除，状态未持久化');
    const r = { ok: false };
    if (r.ok) {
      app.globalData.state = next;
      wx.showToast({ title: '已删除', icon: 'success' });
      if (this.data.filter === id) this.setData({ filter: 'all' });
      this.refresh();
    }
  },

  // ===== 单位配置（新开页面维护：规格单位 + 子规格单位） =====
  goUnitConfig() {
    wx.navigateTo({ url: '/pages/unit-config/unit-config' });
  },
});
