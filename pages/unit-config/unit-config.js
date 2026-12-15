const app = getApp();
const { fetchTable, insertRow, deleteRow } = require('../../utils/state-store');

Page({
  noop() {},
  data: {
    loading: false,
    unitOptions: [],
    subUnitOptions: [],
    showForm: false,
    form: { name: '', type: 'unit' },
  },

  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    await this.refresh();
  },

  async refresh() {
    this.setData({ loading: true });
    try {
      const [units, subUnits] = await Promise.all([
        fetchTable('product_units', 'category=eq.spec_unit&order=sort_order', 'cols=name'),
        fetchTable('product_units', 'category=eq.sub_spec_unit&order=sort_order', 'cols=name'),
      ]);
      this.setData({
        loading: false,
        unitOptions: (units || []).map(r => r.name),
        subUnitOptions: (subUnits || []).map(r => r.name),
      });
    } catch (e) {
      this.setData({ loading: false });
    }
  },

  openForm(e) {
    const type = e.currentTarget.dataset.type || 'unit';
    this.setData({ showForm: true, form: { name: '', type } });
  },
  async closeForm() {
    this.setData({ showForm: false });
  },
  onNameInput(e) { this.setData({ 'form.name': e.detail.value }); },

  async saveUnit() {
    const { form } = this.data;
    const name = (form.name || '').trim();
    if (!name) { wx.showToast({ title: '请输入单位名称', icon: 'none' }); return; }
    const category = form.type === 'unit' ? 'spec_unit' : 'sub_spec_unit';
    const exists = form.type === 'unit'
      ? this.data.unitOptions.indexOf(name) >= 0
      : this.data.subUnitOptions.indexOf(name) >= 0;
    if (exists) { wx.showToast({ title: '单位已存在', icon: 'none' }); return; }
    const sortOrder = form.type === 'unit' ? this.data.unitOptions.length : this.data.subUnitOptions.length;
    const ok = await insertRow('product_units', { category, name, sort_order: sortOrder });
    if (ok) {
      wx.showToast({ title: '已添加', icon: 'success' });
      this.setData({ showForm: false });
      this.refresh();
    } else {
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
  },

  async removeUnit(e) {
    const { u, type } = e.currentTarget.dataset;
    const res = await new Promise(resolve => {
      wx.showModal({ title: '删除单位', content: '删除后产品表单将不再出现该单位，确定？', success: resolve });
    });
    if (!res.confirm) return;
    const category = type === 'unit' ? 'spec_unit' : 'sub_spec_unit';
    const ok = await deleteRow('product_units', { category, name: u });
    if (ok) {
      wx.showToast({ title: '已删除', icon: 'success' });
      this.refresh();
    } else {
      wx.showToast({ title: '删除失败', icon: 'none' });
    }
  },
});
