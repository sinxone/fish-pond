const app = getApp();
const { fetchAdminRegions, insertAdminRegion } = require('../../utils/state-store');

Page({
  noop() {},
  data: {
    regions: [],            // [{ province, city, counties: [{ name, towns: [{ name, alias, villages }] }] }]
    expandedPC: -1,
    expandedCounty: -1,
    // 添加省市弹窗
    showAddPC: false, provIdx: 0, cityIdx: 0,
    provNames: [], cityNames: [],
    // 添加县弹窗
    showAddCounty: false, newCountyName: '', ctx: {},
    // 添加乡镇弹窗
    showAddTown: false, newTownName: '', newTownAlias: '', ctx: {},
    // 添加村弹窗
    showAddVill: false, newVillName: '', ctx: {},
    // 原始数据缓存
    _flat: [],
  },

  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) { wx.reLaunch({ url: '/pages/login/login' }); return; }
    await this.load();
  },

  async load() {
    const flat = await fetchAdminRegions();
    this.data._flat = flat;
    this.setData({ regions: this.buildTree(flat), provNames: this.getProvNames(flat) });
  },

  // 从扁平列表构建树形结构
  buildTree(flat) {
    const byParent = {};
    flat.forEach(r => {
      const key = r.parent_id || 'root';
      if (!byParent[key]) byParent[key] = [];
      byParent[key].push(r);
    });

    // 省 → 市 → 县 → 乡镇 → 村
    const provinces = (byParent['root'] || []).sort((a, b) => a.sort_order - b.sort_order);
    const result = [];
    provinces.forEach(prov => {
      const cities = (byParent[prov.id] || []).sort((a, b) => a.sort_order - b.sort_order);
      cities.forEach(city => {
        const counties = (byParent[city.id] || []).sort((a, b) => a.sort_order - b.sort_order);
        const countyArr = counties.map(co => {
          const towns = (byParent[co.id] || []).sort((a, b) => a.sort_order - b.sort_order);
          return {
            name: co.name,
            towns: towns.map(t => {
              const villages = (byParent[t.id] || []).sort((a, b) => a.sort_order - b.sort_order);
              return {
                name: t.name,
                alias: t.alias || '',
                villages: villages.map(v => v.name),
              };
            }),
          };
        });
        result.push({ province: prov.name, city: city.name, counties: countyArr });
      });
    });
    return result;
  },

  getProvNames(flat) {
    return (flat.filter(r => r.level === 1).sort((a, b) => a.sort_order - b.sort_order)).map(r => r.name);
  },

  getCityNames(flat, provCode) {
    const prov = flat.find(r => r.code === provCode);
    if (!prov) return [];
    return (flat.filter(r => r.parent_id === prov.id).sort((a, b) => a.sort_order - b.sort_order)).map(r => r.name);
  },

  togglePC(e) { this.setData({ expandedPC: Number(e.currentTarget.dataset.i) === this.data.expandedPC ? -1 : Number(e.currentTarget.dataset.i), expandedCounty: -1, expandedTown: -1 }); },
  toggleCounty(e) { this.setData({ expandedCounty: Number(e.currentTarget.dataset.j) === this.data.expandedCounty ? -1 : Number(e.currentTarget.dataset.j), expandedTown: -1 }); },
  toggleTown(e) { this.setData({ expandedTown: Number(e.currentTarget.dataset.i) === this.data.expandedTown ? -1 : Number(e.currentTarget.dataset.i) }); },

  // ===== 添加省市（从字典表选择） =====
  openAddPC() {
    const flat = this.data._flat;
    if (!flat || !flat.length) { wx.showToast({ title: '地区字典为空，请检查数据同步', icon: 'none' }); return; }
    const provs = flat.filter(r => r.level === 1).sort((a, b) => a.sort_order - b.sort_order);
    if (!provs.length) { wx.showToast({ title: '无省级数据，请先导入', icon: 'none' }); return; }
    this.setData({ showAddPC: true, provIdx: 0, cityIdx: 0, provNames: provs.map(p => p.name), cityNames: this.getCityNames(flat, provs[0].code) });
  },
  onProvPick(e) {
    const idx = Number(e.detail.value);
    const flat = this.data._flat;
    const provs = flat.filter(r => r.level === 1).sort((a, b) => a.sort_order - b.sort_order);
    if (!provs[idx]) return;
    this.setData({ provIdx: idx, cityIdx: 0, cityNames: this.getCityNames(flat, provs[idx].code) });
  },
  onCityPick(e) { this.setData({ cityIdx: Number(e.detail.value) }); },
  closeAddPC() { this.setData({ showAddPC: false }); },
  async confirmAddPC() {
    const flat = this.data._flat;
    const provs = flat.filter(r => r.level === 1).sort((a, b) => a.sort_order - b.sort_order);
    const prov = provs[this.data.provIdx];
    const cities = flat.filter(r => r.parent_id === prov.id).sort((a, b) => a.sort_order - b.sort_order);
    const city = cities[this.data.cityIdx];
    // 检查是否已存在
    const regions = this.data.regions;
    if (!regions.some(r => r.province === prov.name && r.city === city.name)) {
      // 添加到本地显示（数据已在字典表中）
      regions.push({ province: prov.name, city: city.name, counties: [] });
      this.setData({ regions, showAddPC: false });
      wx.showToast({ title: '已添加', icon: 'success' });
    } else {
      this.setData({ showAddPC: false });
      wx.showToast({ title: '已存在', icon: 'none' });
    }
  },

  // ===== 删除省市 =====
  async removePC(e) {
    const i = Number(e.currentTarget.dataset.i);
    const confirm = await new Promise(r => wx.showModal({ title: '删除地区', content: '从列表中移除该省市？（字典数据保留）', success: x => r(x.confirm) }));
    if (!confirm) return;
    const regions = this.data.regions.slice(); regions.splice(i, 1);
    this.setData({ regions });
  },

  // ===== 添加县 =====
  openAddCounty(e) {
    const i = Number(e.currentTarget.dataset.i);
    this.setData({ showAddCounty: true, newCountyName: '', ctx: { i } });
  },
  onNewCountyName(e) { this.setData({ newCountyName: e.detail.value }); },
  closeAddCounty() { this.setData({ showAddCounty: false }); },
  async confirmAddCounty() {
    const { i } = this.data.ctx;
    const name = (this.data.newCountyName || '').trim();
    if (!name) return;
    const regions = JSON.parse(JSON.stringify(this.data.regions));
    // 生成 code
    const flat = this.data._flat;
    const prov = flat.find(r => r.name === regions[i].province);
    const city = flat.find(r => r.name === regions[i].city && r.parent_id === prov.id);
    const countyCode = city.code + '99' + (regions[i].counties.length + 1).toString().padStart(2, '0');
    await insertAdminRegion({ parent_id: city.id, code: countyCode, name, level: 3, sort_order: regions[i].counties.length });
    regions[i].counties.push({ name, towns: [] });
    this.setData({ regions, showAddCounty: false });
    wx.showToast({ title: '已添加县', icon: 'success' });
    await this.load();
  },
  async removeCounty(e) {
    const { i, j } = e.currentTarget.dataset;
    const regions = JSON.parse(JSON.stringify(this.data.regions));
    regions[i].counties.splice(j, 1);
    this.setData({ regions });
  },

  // ===== 添加乡镇 =====
  openAddTown(e) {
    const { i, j } = e.currentTarget.dataset;
    this.setData({ showAddTown: true, newTownName: '', newTownAlias: '', ctx: { i, j } });
  },
  onNewTownName(e) { this.setData({ newTownName: e.detail.value }); },
  onNewTownAlias(e) { this.setData({ newTownAlias: e.detail.value }); },
  closeAddTown() { this.setData({ showAddTown: false }); },
  async confirmAddTown() {
    const { i, j } = this.data.ctx;
    const name = (this.data.newTownName || '').trim();
    if (!name) return;
    const regions = JSON.parse(JSON.stringify(this.data.regions));
    const flat = this.data._flat;
    // 找到 county 的 code
    const prov = flat.find(r => r.name === regions[i].province);
    const city = flat.find(r => r.name === regions[i].city && r.parent_id === prov.id);
    const county = flat.find(r => r.name === regions[i].counties[j].name && r.parent_id === city.id);
    const townCode = county.code + '99' + (regions[i].counties[j].towns.length + 1).toString().padStart(3, '0');
    await insertAdminRegion({ parent_id: county.id, code: townCode, name, alias: (this.data.newTownAlias || '').trim(), level: 4, sort_order: regions[i].counties[j].towns.length });
    regions[i].counties[j].towns.push({ name, alias: (this.data.newTownAlias || '').trim(), villages: [] });
    this.setData({ regions, showAddTown: false });
    wx.showToast({ title: '已添加乡镇', icon: 'success' });
    await this.load();
  },
  async removeTown(e) {
    const { i, j, t } = e.currentTarget.dataset;
    const regions = JSON.parse(JSON.stringify(this.data.regions));
    regions[i].counties[j].towns.splice(t, 1);
    this.setData({ regions });
  },

  // ===== 添加村/社区 =====
  openAddVill(e) {
    const { i, j, t } = e.currentTarget.dataset;
    this.setData({ showAddVill: true, newVillName: '', ctx: { i, j, t } });
  },
  onNewVillName(e) { this.setData({ newVillName: e.detail.value }); },
  closeAddVill() { this.setData({ showAddVill: false }); },
  async confirmAddVill() {
    const { i, j, t } = this.data.ctx;
    const name = (this.data.newVillName || '').trim();
    if (!name) return;
    const regions = JSON.parse(JSON.stringify(this.data.regions));
    const flat = this.data._flat;
    // 找到 town 的 code
    const prov = flat.find(r => r.name === regions[i].province);
    const city = flat.find(r => r.name === regions[i].city && r.parent_id === prov.id);
    const county = flat.find(r => r.name === regions[i].counties[j].name && r.parent_id === city.id);
    const town = flat.find(r => r.name === regions[i].counties[j].towns[t].name && r.parent_id === county.id);
    const villCode = town.code + '99' + (regions[i].counties[j].towns[t].villages.length + 1).toString().padStart(3, '0');
    await insertAdminRegion({ parent_id: town.id, code: villCode, name, level: 5, sort_order: regions[i].counties[j].towns[t].villages.length });
    regions[i].counties[j].towns[t].villages.push(name);
    this.setData({ regions, showAddVill: false });
    wx.showToast({ title: '已添加村', icon: 'success' });
    await this.load();
  },
  async removeVill(e) {
    const { i, j, t, v } = e.currentTarget.dataset;
    const regions = JSON.parse(JSON.stringify(this.data.regions));
    regions[i].counties[j].towns[t].villages.splice(v, 1);
    this.setData({ regions });
  },

  // ===== 片区别名 =====
  onAlias(e) {
    const { i, j, t } = e.currentTarget.dataset;
    const regions = JSON.parse(JSON.stringify(this.data.regions));
    regions[i].counties[j].towns[t].alias = e.detail.value;
    this.setData({ regions });
  },
});
