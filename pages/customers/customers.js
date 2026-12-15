const app = getApp();
const { fetchTable, deleteRow } = require('../../utils/state-store');

Page({
  data: {
    loading: true,
    state: null,
    groups: [],
    townChips: [],
    villageChips: [],
    selTown: '',
    selVillage: '',
    searchKey: '',
    // 地址弹窗
    showAddr: false,
    addrCustomer: {},
    addrMarkers: [],
  },

  onLoad(options) {
  },

  async onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 1 });
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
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
    if (dbResult) {
      this.setData({ loading: false, state: dbResult.state, townChips: dbResult.townChips, villageChips: dbResult.villageChips });
      this.applyFilter();
      return;
    }

    // 从全局状态读取
    const state = app.globalData.state || (await app.loadState());
    if (!state) { this.setData({ loading: false }); return; }
    app.globalData.state = state;

    // 乡镇列表（按地区管理 order 排序 + 客户实际用到的）
    const usedTowns = {};
    (state.customers || []).forEach(c => {
      const t = ((c.region || {}).town || '').trim();
      if (t) usedTowns[t] = (usedTowns[t] || 0) + 1;
    });
    const regions = (state.settings || {}).regions || [];
    const orderedTowns = [];
    regions.forEach(r => {
      (r.counties || []).forEach(co => {
        (co.towns || []).forEach(t => orderedTowns.push(t.name));
      });
    });
    const townOrder = orderedTowns.filter(t => usedTowns[t] != null);
    Object.keys(usedTowns).forEach(t => { if (townOrder.indexOf(t) < 0) townOrder.push(t); });
    const noTownCount = (state.customers || []).filter(c => !((c.region || {}).town || '').trim()).length;

    const townChips = [
      { id: '', name: '全部', n: (state.customers || []).length },
      ...townOrder.map(t => ({ id: t, name: t, n: usedTowns[t] || 0 })),
    ];
    if (noTownCount) townChips.push({ id: '__none__', name: '未分乡镇', n: noTownCount });

    // 选中乡镇下的村
    let villageChips = [];
    if (this.data.selTown && this.data.selTown !== '__none__') {
      const usedVillages = {};
      (state.customers || []).forEach(c => {
        const g = c.region || {};
        if (g.town === this.data.selTown && g.village) usedVillages[g.village] = 1;
      });
      // 从地区管理取村
      regions.forEach(r => {
        (r.counties || []).forEach(co => {
          (co.towns || []).forEach(t => {
            if (t.name === this.data.selTown && t.villages) usedVillages[t.villages] = usedVillages[t.villages] || 1;
          });
        });
      });
      villageChips = [{ id: '', name: '全 ' + this.data.selTown, n: 0 }].concat(
        Object.keys(usedVillages).map(v => ({ id: v, name: v, n: 0 }))
      );
    }

    this.setData({ loading: false, state, townChips, villageChips });
    this.applyFilter();
  },

  // 从数据库表加载客户、塘口、地区字典
  async loadFromDB() {
    try {
      const [dbCustomers, towns, villages, dbPonds] = await Promise.all([
        fetchTable('customers', 'cols=*&order=created_at.desc'),
        fetchTable('admin_regions', 'level=eq.4&cols=id,code,name,parent_id,sort_order&order=sort_order'),
        fetchTable('admin_regions', 'level=eq.5&cols=id,code,name,parent_id,sort_order&order=sort_order'),
        fetchTable('customer_ponds', 'cols=customer_id,name,area,species'),
      ]);

      // 构建 region_code → 地区信息 的查找表
      const regionByCode = {};
      towns.forEach(t => { regionByCode[t.code || String(t.id)] = { name: t.name, level: 4, parent_id: t.parent_id }; });
      villages.forEach(v => { regionByCode[v.code || String(v.id)] = { name: v.name, level: 5, parent_id: v.parent_id }; });

      // 构建 town_id → 村名列表 的查找表
      const villagesByTownId = {};
      villages.forEach(v => {
        if (!villagesByTownId[v.parent_id]) villagesByTownId[v.parent_id] = [];
        villagesByTownId[v.parent_id].push(v.name);
      });

      // 构建 customer_id → 塘口列表 的查找表
      const pondsByCustomerId = {};
      dbPonds.forEach(p => {
        if (!pondsByCustomerId[p.customer_id]) pondsByCustomerId[p.customer_id] = [];
        pondsByCustomerId[p.customer_id].push(p);
      });

      // 将数据库客户记录映射为页面 UI 所需的格式
      const customers = dbCustomers.map(c => {
        const code = c.region_code;
        let region = {};
        if (code && regionByCode[code]) {
          const r = regionByCode[code];
          if (r.level === 5) {
            // 村：查找上级乡镇名
            const town = towns.find(t => t.id === r.parent_id);
            region = { town: town ? town.name : '', village: r.name };
          } else {
            // 乡镇
            region = { town: r.name, village: '' };
          }
        }
        return {
          id: c.id,
          name: c.name,
          phone: c.phone,
          wechat: c.wechat,
          address: c.address,
          lat: c.lat,
          lng: c.lng,
          region,
          custType: c.cust_type || '',
          level: c.level || '',
          settle: c.settle_method || '',
          tags: c.tags || [],
          noteTop: c.profile || '',
          createdAt: c.created_at || 0,
          ponds: pondsByCustomerId[c.id] || [],
        };
      });

      // 乡镇列表（按 admin_regions sort_order 排序 + 客户实际用到的）
      const usedTowns = {};
      customers.forEach(c => {
        const t = ((c.region || {}).town || '').trim();
        if (t) usedTowns[t] = (usedTowns[t] || 0) + 1;
      });
      const orderedTowns = towns.map(t => t.name);
      const townOrder = orderedTowns.filter(t => usedTowns[t] != null);
      Object.keys(usedTowns).forEach(t => { if (townOrder.indexOf(t) < 0) townOrder.push(t); });
      const noTownCount = customers.filter(c => !((c.region || {}).town || '').trim()).length;

      const townChips = [
        { id: '', name: '全部', n: customers.length },
        ...townOrder.map(t => ({ id: t, name: t, n: usedTowns[t] || 0 })),
      ];
      if (noTownCount) townChips.push({ id: '__none__', name: '未分乡镇', n: noTownCount });

      // 选中乡镇下的村
      let villageChips = [];
      if (this.data.selTown && this.data.selTown !== '__none__') {
        const usedVillages = {};
        customers.forEach(c => {
          const g = c.region || {};
          if (g.town === this.data.selTown && g.village) usedVillages[g.village] = 1;
        });
        // 从 admin_regions 取村
        const town = towns.find(t => t.name === this.data.selTown);
        if (town && villagesByTownId[town.id]) {
          villagesByTownId[town.id].forEach(v => { usedVillages[v] = 1; });
        }
        villageChips = [{ id: '', name: '全 ' + this.data.selTown, n: 0 }].concat(
          Object.keys(usedVillages).map(v => ({ id: v, name: v, n: 0 }))
        );
      }

      return {
        state: { customers, settings: {} },
        townChips,
        villageChips,
      };
    } catch (e) {
      return null;
    }
  },

  switchTown(e) {
    const t = e.currentTarget.dataset.t;
    // 再点同一个 → 取消选中
    this.setData({ selTown: this.data.selTown === t ? '' : t, selVillage: '', searchKey: '' });
    this.refresh();
  },

  switchVillage(e) {
    this.setData({ selVillage: e.currentTarget.dataset.v });
    this.applyFilter();
  },

  onSearch(e) {
    this.setData({ searchKey: e.detail.value });
    this.applyFilter();
  },

  clearSearch() {
    this.setData({ searchKey: '' });
    this.applyFilter();
  },

  applyFilter() {
    const { state, selTown, selVillage, searchKey } = this.data;
    let customers = (state.customers || []).slice();

    // 乡镇筛选
    if (selTown === '__none__') {
      customers = customers.filter(c => !((c.region || {}).town || '').trim());
    } else if (selTown) {
      customers = customers.filter(c => ((c.region || {}).town || '').trim() === selTown);
    }
    // 村筛选
    if (selVillage) {
      customers = customers.filter(c => (c.region || {}).village === selVillage);
    }
    // 搜索
    if (searchKey) {
      const k = searchKey.toLowerCase();
      customers = customers.filter(c =>
        (c.name || '').toLowerCase().includes(k) || (c.phone || '').includes(k)
      );
    }

    // 按乡镇/村分组：选中村时按村分组，否则按乡镇分组
    const groupKey = selVillage ? 'village' : 'town';
    const groupsMap = {};
    customers.forEach(c => {
      const reg = c.region || {};
      let key;
      if (groupKey === 'village') {
        key = (reg.village || '').trim() || '未分村';
      } else {
        key = (reg.town || '').trim() || '未分乡镇';
      }
      (groupsMap[key] = groupsMap[key] || []).push(c);
    });
    const groups = Object.keys(groupsMap).sort().map(key => ({
      town: key,
      townLabel: key,
      list: groupsMap[key].slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map(c => ({
        ...c,
        region: c.region || {},
        pondLine: Array.isArray(c.ponds) && c.ponds.length
          ? c.ponds.map((p, i) => `${c.ponds.length > 1 ? '#' + (i + 1) + ' ' : ''}${p.species || '品种未填'}${p.area ? ' ' + p.area + '亩' : ''}`).join('；')
          : '',
      })),
    }));

    this.setData({ groups });
  },

  openForm(e) {
    const id = e && e.currentTarget && e.currentTarget.dataset.id;
    // 有 id 走编辑页（customer-form），无 id 走新增页（customer-add）
    const url = id
      ? '/pages/customer-form/customer-form?id=' + id
      : '/pages/customer-add/customer-add';
    this._skipNextRefresh = true; // 返回时静默刷新数据，不闪 loading
    wx.navigateTo({ url });
  },
  noop() {},

  openDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/customer-detail/customer-detail?id=' + id });
  },

  showAddress(e) {
    const id = e.currentTarget.dataset.id;
    const c = (this.data.state.customers || []).find(x => x.id === id);
    if (!c) return;
    const markers = (c.lat && c.lng) ? [{ id: 1, latitude: Number(c.lat), longitude: Number(c.lng), width: 28, height: 28 }] : [];
    this.setData({ showAddr: true, addrCustomer: c, addrMarkers: markers });
  },
  closeAddr() { this.setData({ showAddr: false }); },
  copyAddr() {
    const c = this.data.addrCustomer;
    const addr = [c.region && c.region.town, c.region && c.region.village, c.address].filter(Boolean).join(' ');
    if (addr) { wx.setClipboardData({ data: addr, success: () => wx.showToast({ title: '已复制', icon: 'success' }) }); }
  },
  navigateToAddr() {
    const c = this.data.addrCustomer;
    if (c.lat && c.lng) {
      wx.openLocation({ latitude: Number(c.lat), longitude: Number(c.lng), name: c.name, address: c.address || '' });
    } else if (c.address) {
      const addr = [c.region && c.region.town, c.region && c.region.village, c.address].filter(Boolean).join(' ');
      wx.setClipboardData({ data: addr, success: () => wx.showToast({ title: '地址已复制', icon: 'success' }) });
    } else {
      wx.showToast({ title: '未填写地址', icon: 'none' });
    }
  },
  goEditFromAddr(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({ showAddr: false });
    wx.navigateTo({ url: '/pages/customer-detail/customer-detail?id=' + id + '&edit=1' });
  },

  callPhone(e) {
    const id = e.currentTarget.dataset.id;
    const c = (this.data.state.customers || []).find(x => x.id === id);
    if (!c || !c.phone) return;
    wx.showActionSheet({
      itemList: ['📞 拨打电话 ' + c.phone, '📋 复制号码'],
      success: (res) => {
        if (res.tapIndex === 0) wx.makePhoneCall({ phoneNumber: c.phone });
        else wx.setClipboardData({ data: c.phone });
      },
    });
  },

  copyWechat(e) {
    const wx = e.currentTarget.dataset.wx;
    if (wx) wx.setClipboardData({ data: wx });
  },

  async removeCustomer(id) {
    const res = await new Promise(resolve => {
      wx.showModal({
        title: '删除客户',
        content: '删除后不可恢复，确定？',
        success: resolve,
      });
    });
    if (!res.confirm) return;
    const ok = await deleteRow('customers', { id: id });
    if (!ok) { wx.showToast({ title: '删除失败', icon: 'none' }); return; }
    wx.showToast({ title: '已删除', icon: 'success' });
    await this.refresh();
  },
});
