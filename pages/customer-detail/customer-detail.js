const app = getApp();
const { fetchTable } = require('../../utils/state-store');

function money(n) {
  return Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

const POND_LOG_TYPES = ['测水','改底','清塘','消毒','解毒','调水','增氧','肥水','投喂','用药','打样','看鱼','其他'];

// 水质指标判级（0 正常 1 提示 2 关注 3 超标）
function waterLevel(k, v) {
  const n = Number(v);
  if (isNaN(n)) return 0;
  const rules = {
    ph:   { okLo: 6.5, okHi: 8.5, warnLo: 6, warnHi: 9 },
    o2:   { okLo: 5, warnLo: 4, critLo: 3 },
    nh3:  { okHi: 0.2, warnHi: 0.5, critHi: 1 },
    no2:  { okHi: 0.1, warnHi: 0.2, critHi: 0.5 },
  };
  const r = rules[k];
  if (!r) return 0;
  if (r.critLo != null && n < r.critLo) return 3;
  if (r.critHi != null && n > r.critHi) return 3;
  if (r.warnLo != null && n < r.warnLo) return 2;
  if (r.warnHi != null && n > r.warnHi) return 2;
  if (r.okLo != null && n < r.okLo) return 1;
  if (r.okHi != null && n > r.okHi) return 1;
  return 0;
}

// 数据库 customer_ponds 行 → 页面 UI 塘口格式
function mapPond(p, photos) {
  return {
    id: p.id,
    name: p.name,
    location: p.name,
    area: p.area,
    depth: p.depth,
    species: p.species,
    stock: p.stock_count,
    feed: p.feed_code,
    feedCode: p.feed_code,
    water: '',
    pondCount: '',
    silt: p.silt,
    aerator: p.aer_count ? (p.aer_count + '台 ' + (p.aer_power || '')) : '',
    waterSrc: p.water_src,
    stockCount: p.stock_count,
    stockWeight: p.stock_weight,
    stockSpec: p.stock_spec,
    yield: p.yield,
    yieldPerMu: p.yield_per_mu,
    healthCode: p.health_code,
    feedPlan: p.feed_plan,
    polySpecies: p.poly_species || [],
    harvestSpec: p.harvest_spec,
    seedDate: p.seed_date,
    seedCount: p.seed_count,
    seedSpec: p.seed_spec,
    seedBatch: p.seed_batch,
    seedSrc: p.seed_src,
    harvest: p.harvest,
    farmMode: p.farm_mode,
    opMode: p.op_mode,
    manager: p.manager,
    locNote: p.loc_note,
    note: p.loc_note,
    withdrawDays: p.withdraw_days,
    risks: [],
    photos: photos || [],
  };
}

Page({
  data: {
    loading: true,
    customer: null,
    customerId: '',
    custTab: 'base',
    stats: { total: '0.00', unpaid: '0.00', unpaidNum: 0, count: 0, deliveryCount: 0 },
    ponds: [],
    pondLogs: [],
    yearSummary: [],
    timeline: [],
    services: [],
    areaLabel: '',
    regionFull: '',
    profile: [],
    ledgerGroups: [],
    canEdit: true,
    // 塘口编辑表单
    showPondForm: false,
    pondFormIdx: -1,
    pondForm: {},
    fishSpeciesOptions: [],
    waterSrcOptions: [],
    collections: [],
    collectionsTotal: '0.00',
    collectionsUnpaid: '0.00',
  },

  onLoad(options) {
    this.setData({ customerId: options.id || '' });
    if (options.edit === '1') this._autoEdit = true;
  },

  async onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    await this.refresh();
    if (this._autoEdit) { this._autoEdit = false; this.goEdit(); }
  },

  switchCustTab(e) {
    this.setData({ custTab: e.currentTarget.dataset.t });
  },

  async refresh() {
    this.setData({ loading: true });
    // 优先从数据库表读取
    const db = await this.loadFromDB();
    if (db) {
      this.renderView(db);
      return;
    }
    // 从全局状态读取
    const state = app.globalData.state || (await app.loadState());
    if (!state) { this.setData({ loading: false }); return; }
    app.globalData.state = state;
    this.renderView({
      customer: (state.customers || []).find(x => x.id === this.data.customerId) || null,
      sales: state.sales || [],
      deliveries: state.deliveries || [],
      services: state.services || [],
      collections: state.collections || [],
      settings: state.settings || {},
    });
  },

  // 从数据库表加载客户主数据 + 关联表（customers/customer_ponds/water_logs/disease_logs/
  // pond_logs/patrols/deliveries/services/collections/media_files/fish_disease/pond_options）
  async loadFromDB() {
    try {
      const id = this.data.customerId;
      const [dbCustomer, dbPonds, waterLogs, diseaseLogs, pondLogs, dbDeliveries, dbServices, dbCollections, fishSpecies, pondOptions, towns, villages] = await Promise.all([
        fetchTable('customers', 'id=eq.' + id),
        fetchTable('customer_ponds', 'customer_id=eq.' + id + '&order=created_at.desc'),
        fetchTable('water_logs', 'customer_id=eq.' + id + '&order=date.desc'),
        fetchTable('disease_logs', 'customer_id=eq.' + id + '&order=date.desc'),
        fetchTable('pond_logs', 'customer_id=eq.' + id + '&order=date.desc'),
        fetchTable('deliveries', 'customer_id=eq.' + id + '&order=date.desc'),
        fetchTable('services', 'customer_id=eq.' + id + '&order=date.desc'),
        fetchTable('collections', 'customer_id=eq.' + id + '&order=date.desc'),
        fetchTable('fish_disease', 'order=sort_order'),
        fetchTable('pond_options', 'order=sort_order'),
        fetchTable('admin_regions', 'level=eq.4&cols=id,code,name,parent_id,sort_order&order=sort_order'),
        fetchTable('admin_regions', 'level=eq.5&cols=id,code,name,parent_id,sort_order&order=sort_order'),
      ]);
      // 表为空时也继续返回结果对象（不再回退到旧表 push 路径）
      const c = (dbCustomer && dbCustomer.length) ? dbCustomer[0] : {};

      // 地区：region_code → town/village（对齐 customers 页迁移方式）
      const regionByCode = {};
      towns.forEach(t => { regionByCode[t.code || String(t.id)] = { name: t.name, level: 4, parent_id: t.parent_id }; });
      villages.forEach(v => { regionByCode[v.code || String(v.id)] = { name: v.name, level: 5, parent_id: v.parent_id }; });
      const code = c.region_code;
      let region = {};
      if (code && regionByCode[code]) {
        const r = regionByCode[code];
        if (r.level === 5) {
          const town = towns.find(t => t.id === r.parent_id);
          region = { town: town ? town.name : '', village: r.name };
        } else {
          region = { town: r.name, village: '' };
        }
      }

      // 第二轮：依赖上一轮 id 的表（塘口照片 / 客户头像 / 送货明细 / 巡塘记录）
      const pondIds = (dbPonds || []).map(p => p.id);
      const deliveryIds = (dbDeliveries || []).map(d => d.id);
      const [pondMedia, customerMedia, deliveryItemRows, patrols] = await Promise.all([
        pondIds.length ? fetchTable('media_files', 'entity_type=eq.pond&entity_id=in.(' + pondIds.join(',') + ')') : [],
        fetchTable('media_files', 'entity_type=eq.customer&entity_id=eq.' + id),
        deliveryIds.length ? fetchTable('delivery_items', 'delivery_id=in.(' + deliveryIds.join(',') + ')') : [],
        fetchTable('patrols', 'customer_id=eq.' + id + '&order=date.desc'),
      ]);

      const photosByPond = {};
      (pondMedia || []).forEach(m => {
        if (!photosByPond[m.entity_id]) photosByPond[m.entity_id] = [];
        photosByPond[m.entity_id].push(m.file_data || m.thumbnail_data || '');
      });
      const customerPhoto = (customerMedia || []).map(m => m.file_data || m.thumbnail_data || '').filter(Boolean)[0] || '';

      const itemsByDelivery = {};
      (deliveryItemRows || []).forEach(it => {
        if (!itemsByDelivery[it.delivery_id]) itemsByDelivery[it.delivery_id] = [];
        itemsByDelivery[it.delivery_id].push({ name: it.name, qty: it.qty });
      });

      // 台账投影数据（水质 / 病害 / 巡塘）
      const ledger = [];
      (waterLogs || []).forEach(w => ledger.push({
        id: w.id, type: 'water', date: w.date,
        ph: w.ph, o2: w.o2, nh3: w.nh3, no2: w.no2, temp: w.temp, trans: w.transparency, note: w.note,
      }));
      (diseaseLogs || []).forEach(dl => ledger.push({
        id: dl.id, type: 'disease', date: dl.date,
        type: dl.type, name: dl.name, drug: dl.drug || dl.med_name, withdraw: dl.withdraw, note: dl.content,
      }));
      (patrols || []).forEach(pt => ledger.push({
        id: pt.id, type: 'patrol', date: pt.date, content: pt.content, issue: '',
      }));

      // 售卖（sales）尚无独立表，沿用 app.globalData.state 作为后备
      const state = app.globalData.state || {};
      const sales = state.sales || [];

      return {
        customer: {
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
          tags: Array.isArray(c.tags) ? c.tags : [],
          profile: c.profile || {},
          noteTop: typeof c.profile === 'string' ? (JSON.parse(c.profile).noteTop || '') : (c.profile?.noteTop || ''),
          note: typeof c.profile === 'string' ? (JSON.parse(c.profile).note || '') : (c.profile?.note || ''),
          createdAt: c.created_at || 0,
          photo: customerPhoto,
          ponds: (dbPonds || []).map(p => mapPond(p, photosByPond[p.id] || [])),
          pondLogs: (pondLogs || []).map(l => ({ ...l, dateText: (l.date || '').slice(5) })),
          ledger,
        },
        sales,
        deliveries: (dbDeliveries || []).map(d => ({
          id: d.id, customerId: d.customer_id, total: d.total, statusId: d.status_id,
          date: d.date, items: itemsByDelivery[d.id] || [], address: d.address, note: d.note,
        })),
        services: (dbServices || []).map(s => ({
          id: s.id, customerId: s.customer_id, title: s.title, amount: s.amount,
          statusId: s.status_id, done: !!s.done, at: s.date, date: s.date, note: s.note,
        })),
        collections: (dbCollections || []).map(x => ({
          id: x.id, customerId: x.customer_id, amount: x.amount, settled: !!x.settled,
          reason: x.reason, date: x.date, note: x.note,
        })),
        settings: {
          fishSpecies: (fishSpecies || []).map(f => f.name),
          waterSrcs: (pondOptions || []).filter(o => o.category === 'water_src').map(o => o.name),
        },
      };
    } catch (e) {
      return null;
    }
  },

  // 统一的视图渲染（数据库路径 / state 后备路径共用，UI 逻辑不变）
  renderView(d) {
    const c = d.customer;
    if (!c) { this.setData({ loading: false, customer: null }); return; }

    const sales = (d.sales || []).filter(s => String(s.customerId) === String(c.id)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    const dels = (d.deliveries || []).filter(x => String(x.customerId) === String(c.id)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    const svcs = (d.services || []).filter(s => String(s.customerId) === String(c.id));
    const total = sales.reduce((sum, s) => sum + Number(s.total || s.amount || 0), 0);
    const unpaidNum = sales.filter(s => !s.paid && s.payStatus !== 'paid').reduce((sum, s) => sum + Number(s.total || s.amount || 0), 0);

    // 塘口（含技术员优先区 / 风险预判 / 更多详情 / 照片）
    const pondArr = (Array.isArray(c.ponds) && c.ponds.length) ? c.ponds : (c.pond && Object.values(c.pond || {}).some(v => v) ? [c.pond] : []);
    const settings = d.settings || {};
    const pondLogTypes = settings.pondLogTypes || POND_LOG_TYPES;
    const ponds = pondArr.map(p => {
      // 字段名兼容：location → name
      const pondName = p.name || p.location || '';
      const core = [
        ['面积', p.area ? p.area + ' 亩' : ''], ['水深', p.depth ? p.depth + ' 米' : ''],
        ['塘口位置', pondName], ['主养品种', p.species || ''],
        ['存塘量', p.stock || ''], ['投喂', p.feed || p.feedCode || ''],
        ['水质', p.water || ''], ['塘数', p.pondCount || ''],
      ].filter(r => r[1]);
      const techGroups = [
        { t: '塘口硬件', rows: [['淤泥厚度', p.silt ? p.silt + ' cm' : ''], ['增氧配置', p.aerator], ['水源类型', p.waterSrc]] },
        { t: '养殖规模', rows: [['存塘尾数', p.stockCount], ['存塘重量', p.stockWeight ? p.stockWeight + ' 斤' : ''], ['存塘规格', p.stockSpec ? p.stockSpec + ' 斤/尾' : ''], ['预计产量', p.yield], ['亩产', p.yieldPerMu ? p.yieldPerMu + ' 斤/亩' : '']] },
        { t: '用料用药', rows: [['饲料方案', p.feedCode || p.feed], ['动保方案', p.healthCode], ['投喂方案', p.feedPlan]] },
      ].map(g => ({ t: g.t, rows: g.rows.filter(r => r[1]).map(r => ({ k: r[0], v: String(r[1]) })) })).filter(g => g.rows.length);
      const moreGroups = [
        { t: '品种搭配', rows: [['套养品种', p.polySpecies], ['计划出鱼规格', p.harvestSpec ? p.harvestSpec + ' 斤/尾' : '']] },
        { t: '放苗信息', rows: [['放苗日期', p.seedDate], ['放苗尾数', p.seedCount], ['苗种规格', p.seedSpec], ['苗种批次', p.seedBatch], ['苗种来源', p.seedSrc]] },
        { t: '出鱼计划', rows: [['预计出鱼', p.harvest]] },
        { t: '经营模式', rows: [['养殖模式', p.farmMode], ['经营模式', p.opMode], ['塘口负责人', p.manager]] },
        { t: '备注', rows: [['备注', p.locNote || p.note]] },
      ].map(g => ({ t: g.t, rows: g.rows.filter(r => r[1]).map(r => ({ k: r[0], v: String(r[1]) })) })).filter(g => g.rows.length);

      // 风险预判（从塘口 risks + 台账投影综合）
      const risks = [];
      (Array.isArray(p.risks) ? p.risks : []).forEach(r => {
        risks.push({ lv: r.lv || 0, lvText: ['正常','关注','预警','高危'][r.lv || 0], cat: r.cat || '风险', text: r.text || '' });
      });
      // 休药期检测（从用药台账）
      const medLogs = (Array.isArray(c.ledger) ? c.ledger : []).filter(l => l.type === 'disease' || l.type === 'med');
      let withdrawDays = 0;
      medLogs.forEach(l => {
        const w = Number(l.withdraw || 0);
        if (!w || !l.date) return;
        const days = Math.ceil((Date.now() - new Date(l.date).getTime()) / 86400000);
        const left = w - days;
        if (left > 0) { withdrawDays = Math.max(withdrawDays, left); }
      });
      const photos = Array.isArray(p.photos) ? p.photos : [];
      return {
        ...p, name: pondName, core, techGroups, moreGroups, moreCount: moreGroups.reduce((n,g)=>n+g.rows.length,0), moreOpen: false,
        risks, riskLevel: risks.some(r=>r.lv>=3)?3:risks.some(r=>r.lv>=2)?2:risks.length?1:0,
        riskText: risks.some(r=>r.lv>=3)?'严重':risks.some(r=>r.lv>=2)?'需关注':risks.length?'有提示':'正常',
        withdrawDays, photos,
      };
    });

    // 操作历史
    const pondLogs = (c.pondLogs || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(l => ({ ...l, dateText: (l.date || '').slice(5) }));

    // 今年拿货汇总
    const nowYear = new Date().getFullYear();
    const yrMap = {};
    sales.filter(s => (s.date || '').slice(0, 4) === String(nowYear)).forEach(s => {
      (Array.isArray(s.items) ? s.items : []).forEach(item => {
        const key = item.name || '其他';
        if (!yrMap[key]) yrMap[key] = { name: key, qty: 0, unit: item.unit || '' };
        yrMap[key].qty += Number(item.qty || 0);
      });
    });
    const yearSummary = Object.values(yrMap);

    // 生意往来
    const tl = [];
    sales.forEach(s => tl.push({
      id: s.id, title: '售卖 · ' + (s.date || '').slice(5),
      money: '¥' + money(s.total || s.amount),
      unpaid: !s.paid && s.payStatus !== 'paid',
      done: !!(s.paid || s.payStatus === 'paid'),
      sub: Array.isArray(s.items) ? s.items.map(i => `${i.name}×${i.qty}`).join('、') : '',
    }));
    dels.forEach(d => tl.push({
      id: d.id, title: '送货 · ' + (d.date || '').slice(5),
      money: d.total ? '¥' + money(d.total) : '',
      unpaid: d.statusId !== 'ds_done',
      done: d.statusId === 'ds_done',
      sub: Array.isArray(d.items) ? d.items.map(i => `${i.name}×${i.qty}`).join('、') : '',
    }));
    tl.sort((a, b) => b.title.localeCompare(a.title));

    // 派工单
    const statusMap = {};
    (settings.serviceStatuses || []).forEach(s => statusMap[s.id] = s.name);
    const services = svcs.slice().sort((a, b) => String(b.at||'').localeCompare(String(a.at||''))).map(s => ({
      ...s, dateText: (s.at || '').slice(5),
      done: s.statusId === 'ss_done' || !!s.done,
      statusText: statusMap[s.statusId] || (s.done ? '已完成' : '待处理'),
    }));

    // 地区：只显示乡镇 + 村
    const reg = c.region || {};
    const regionFull = (reg.town || '') + (reg.village ? ' ' + reg.village : '');
    const areaLabel = regionFull;

    // 客户画像
    const prof = c.profile || {};
    const profile = [
      ['个人特征', prof.personal || ''], ['性格特点', prof.personality || prof.style || ''],
      ['经济状况', prof.financial || ''], ['饲养习惯', prof.habits || ''],
      ['家庭情况', prof.family || ''], ['客户等级', c.level || ''],
      ['客户类型', c.custType || ''], ['结算方式', c.settle || ''],
      ['所在乡镇', reg.town || ''], ['建档时间', c.createdAt ? new Date(c.createdAt).toISOString().slice(0,10) : ''],
      ['客户标签', Array.isArray(c.tags) ? c.tags.join('、') : ''],
    ].filter(r => r[1]).map(r => ({ k: r[0], v: String(r[1]) }));

    // 台账只读投影（水质/病害/养护/巡塘）
    const ledgerGroups = this.buildLedgerProjection(c, settings);

    // 编辑权限：管理员或有权限的用户可编辑
    const sessionUser = app.globalData.sessionUser;
    const canEdit = !sessionUser || sessionUser.role === 'admin' || sessionUser.role === 'manager';

    // 代收款
    const cols = (d.collections || []).filter(x => String(x.customerId) === String(c.id));
    const colsTotal = cols.reduce((a, x) => a + Number(x.amount || 0), 0);
    const colsUnpaid = cols.filter(x => !x.settled).reduce((a, x) => a + Number(x.amount || 0), 0);

    this.setData({
      loading: false, customer: c, canEdit,
      stats: { total: money(total), unpaid: money(unpaidNum), unpaidNum, count: sales.length, deliveryCount: dels.length },
      ponds, pondLogs, yearSummary, timeline: tl, services, areaLabel, regionFull, profile, ledgerGroups,
      collections: cols, collectionsTotal: money(colsTotal), collectionsUnpaid: money(colsUnpaid),
      fishSpeciesOptions: (settings.fishSpecies || []).map(x => typeof x === 'string' ? x : (x.name || '')),
      waterSrcOptions: (settings.waterSrcs || []).map(x => typeof x === 'string' ? x : (x.name || '')),
    });
  },

  buildLedgerProjection(c, settings) {
    const groups = [];
    const ledger = Array.isArray(c.ledger) ? c.ledger : [];
    const cfg = (settings && settings.ledgerSubTypes) || {};
    const defs = [
      { title: '水质检测', match: l => l.type === 'water', fields: [['ph','pH值',''],['o2','溶氧','mg/L'],['nh3','氨氮','mg/L'],['no2','亚硝酸盐','mg/L'],['temp','水温','℃'],['trans','透明度','cm']] },
      { title: '病虫害防治', match: l => l.type === 'disease', fields: [['type','类型',''],['name','病害',''],['drug','用药',''],['withdraw','休药期','天']] },
      { title: '塘口养护', match: l => l.type === 'maint', fields: [['type','类型',''],['content','内容','']] },
      { title: '巡塘记录', match: l => l.type === 'patrol', fields: [['content','内容',''],['issue','问题','']] },
    ];
    defs.forEach(def => {
      const rows = ledger.filter(def.match).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
      if (!rows.length) return;
      const out = rows.map((r, i) => {
        const items = [];
        def.fields.forEach(([k, label, unit]) => {
          const v = r[k];
          if (v == null || v === '') return;
          const cls = def.title === '水质检测' ? (waterLevel(k, v) >= 3 ? 'bad' : waterLevel(k, v) >= 2 ? 'warn' : '') : '';
          items.push({ k: label, v: String(v) + (unit ? ' ' + unit : ''), cls });
        });
        return { id: r.id || i, no: i + 1, date: r.date || '', type: r.type || '', items, note: r.note || '' };
      });
      groups.push({ title: def.title, rows: out });
    });
    return groups;
  },

  togglePondMore(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    const ponds = this.data.ponds.slice();
    ponds[idx].moreOpen = !ponds[idx].moreOpen;
    this.setData({ ponds });
  },

  copyPhone() {
    const phone = this.data.customer.phone;
    if (!phone) return;
    wx.showActionSheet({
      itemList: ['拨打电话 ' + phone, '复制号码'],
      success: (res) => {
        if (res.tapIndex === 0) {
          wx.makePhoneCall({ phoneNumber: phone });
        } else if (res.tapIndex === 1) {
          wx.setClipboardData({ data: phone });
        }
      },
    });
  },
  copyWechat() {
    if (this.data.customer.wechat) wx.setClipboardData({ data: this.data.customer.wechat });
  },
  openMap() {
    const c = this.data.customer;
    if (c.lat && c.lng) {
      wx.openLocation({ latitude: Number(c.lat), longitude: Number(c.lng), name: c.name, address: c.address || '' });
    } else if (c.address) {
      // 无坐标时用地址文本展示，引导用户复制地址
      wx.showModal({
        title: '查看位置',
        content: '地址：' + c.address + '\n（未设置定位坐标，请在编辑中用地图选点）',
        confirmText: '复制地址',
        success: (r) => {
          if (r.confirm) {
            wx.setClipboardData({ data: c.address, success: () => wx.showToast({ title: '地址已复制', icon: 'success' }) });
          }
        },
      });
    } else {
      wx.showToast({ title: '未填写地址', icon: 'none' });
    }
  },
  viewPhoto(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    wx.previewImage({ urls: this.data.ponds[idx].photos, current: e.currentTarget.dataset.ph });
  },
  viewAvatar() {
    const photo = this.data.customer.photo;
    if (photo) {
      wx.previewImage({ urls: [photo], current: photo });
    } else {
      wx.showToast({ title: '暂无照片', icon: 'none' });
    }
  },
  // ===== 塘口编辑表单 =====
  openPondForm(e) {
    const idx = e ? Number(e.currentTarget.dataset.idx) : -1;
    const c = this.data.customer;
    const ponds = c.ponds || [];
    const p = idx >= 0 ? ponds[idx] : {};
    const state = app.globalData.state || {};
    const s = state.settings || {};
    // 优先用页面已加载的字典（数据库路径），后备 state.settings
    const fishSpeciesOptions = (this.data.fishSpeciesOptions && this.data.fishSpeciesOptions.length)
      ? this.data.fishSpeciesOptions
      : (s.fishSpecies || []).map(x => typeof x === 'string' ? x : (x.name || ''));
    const waterSrcOptions = (this.data.waterSrcOptions && this.data.waterSrcOptions.length)
      ? this.data.waterSrcOptions
      : (s.waterSrcs || []).map(x => typeof x === 'string' ? x : (x.name || ''));
    this.setData({
      showPondForm: true, pondFormIdx: idx,
      pondForm: {
        name: p.name || '', area: p.area || '', depth: p.depth || '',
        species: p.species || '', stockCount: p.stockCount || '',
        stockWeight: p.stockWeight || '', stockSpec: p.stockSpec || '',
        yield: p.yield || '', yieldPerMu: p.yieldPerMu || '',
        silt: p.silt || '', aerCount: p.aerCount || '', aerPower: p.aerPower || '',
        waterSrc: p.waterSrc || '', withdrawDays: p.withdrawDays || '',
        note: p.note || '',
      },
      fishSpeciesOptions,
      waterSrcOptions,
    });
    this._pondOriginal = JSON.stringify(this.data.pondForm);
  },
  closePondForm() {
    const { confirmDiscard } = require('../../utils/form-guard');
    confirmDiscard(this, this.data.pondForm, this._pondOriginal, this.data.pondFormIdx >= 0).then(ok => {
      if (ok) this.setData({ showPondForm: false });
    });
  },
  onPondInput(e) {
    const k = e.currentTarget.dataset.k;
    this.setData({ [`pondForm.${k}`]: e.detail.value });
  },
  onPondFishPick(e) { this.setData({ 'pondForm.species': this.data.fishSpeciesOptions[e.detail.value] || '' }); },
  onPondWaterSrcPick(e) { this.setData({ 'pondForm.waterSrc': this.data.waterSrcOptions[e.detail.value] || '' }); },
  async savePondForm() {
    const { insertRow, updateRow } = require('../../utils/state-store');
    const c = this.data.customer;
    const pf = this.data.pondForm;
    if (!pf.name.trim()) { wx.showToast({ title: '请填写塘口位置', icon: 'none' }); return; }
    // 自动算亩产
    if (pf.area && pf.yield) {
      const area = parseFloat(pf.area), y = parseFloat(pf.yield);
      if (!isNaN(area) && area > 0 && !isNaN(y)) pf.yieldPerMu = (y / area).toFixed(1);
    }
    const row = {
      name: pf.name.trim(),
      area: pf.area || null,
      depth: pf.depth || null,
      species: pf.species || '',
      stock_count: pf.stockCount || null,
      stock_weight: pf.stockWeight || null,
      stock_spec: pf.stockSpec || '',
      yield: pf.yield || null,
      yield_per_mu: pf.yieldPerMu || null,
      silt: pf.silt || null,
      aer_count: pf.aerCount || null,
      aer_power: pf.aerPower || '',
      water_src: pf.waterSrc || '',
      withdraw_days: pf.withdrawDays || null,
      loc_note: pf.note || '',
    };
    const idx = this.data.pondFormIdx;
    const existing = idx >= 0 ? (this.data.ponds || [])[idx] : null;
    let ok;
    if (existing) {
      ok = await updateRow('customer_ponds', { id: existing.id }, row);
    } else {
      ok = await insertRow('customer_ponds', { customer_id: c.id, ...row });
    }
    if (ok) { wx.showToast({ title: '已保存', icon: 'success' }); this.setData({ showPondForm: false }); this.refresh(); }
    else wx.showToast({ title: '保存失败', icon: 'none' });
  },

  // ===== 塘口照片 =====
  choosePhoto() {
    const remain = 4 - (this.data.pondForm.photos || []).length;
    if (remain <= 0) { wx.showToast({ title: '最多 4 张', icon: 'none' }); return; }
    wx.chooseMedia({
      count: remain, mediaType: ['image'], sourceType: ['album', 'camera'],
      success: (res) => {
        const photos = (this.data.pondForm.photos || []).slice();
        res.tempFiles.forEach(f => {
          if (photos.length < 4) photos.push(f.tempFilePath);
        });
        this.setData({ 'pondForm.photos': photos });
      },
    });
  },
  removePhoto(e) {
    const i = Number(e.currentTarget.dataset.i);
    const photos = (this.data.pondForm.photos || []).slice();
    photos.splice(i, 1);
    this.setData({ 'pondForm.photos': photos });
  },
  previewPhoto(e) {
    wx.previewImage({ urls: this.data.pondForm.photos, current: e.currentTarget.dataset.ph });
  },

  addPond() {
    const { insertRow } = require('../../utils/state-store');
    const c = this.data.customer;
    wx.showModal({
      title: '新增塘口',
      editable: true,
      placeholderText: '如：草鱼+鲢鱼，18亩，水深2.5米',
      success: async (res) => {
        if (!res.confirm || !res.content || !res.content.trim()) {
          wx.showToast({ title: '请输入塘口位置', icon: 'none' });
          return;
        }
        // 简单解析：逗号分隔
        const parts = res.content.split(/[，,、\s]+/).filter(Boolean);
        const pond = {
          name: parts[0],
          species: '', area: '', depth: '', stock: '', feed: '', water: '',
        };
        // 尝试提取面积和水深
        parts.forEach(p => {
          const areaM = p.match(/(\d+(?:\.\d+)?)\s*亩/);
          const depthM = p.match(/(\d+(?:\.\d+)?)\s*米/);
          if (areaM) pond.area = areaM[1];
          if (depthM) pond.depth = depthM[1];
        });
        const ok = await insertRow('customer_ponds', {
          customer_id: c.id,
          name: pond.name,
          area: pond.area || null,
          depth: pond.depth || null,
          species: pond.species || '',
          stock_count: null,
          stock_weight: null,
          stock_spec: '',
          yield: null,
          yield_per_mu: null,
          silt: null,
          aer_count: null,
          aer_power: '',
          water_src: '',
          withdraw_days: null,
          loc_note: '',
        });
        if (ok) { wx.showToast({ title: '塘口已添加', icon: 'success' }); this.refresh(); }
        else wx.showToast({ title: '添加失败', icon: 'none' });
      },
    });
  },
  goEdit() {
    wx.navigateTo({ url: '/pages/customer-form/customer-form?id=' + this.data.customer.id });
  },

  getLocation() {
    wx.getLocation({
      type: 'gcj02',
      success: async (res) => {
        const { updateRow } = require('../../utils/state-store');
        const ok = await updateRow('customers', { id: this.data.customerId }, { lat: res.latitude, lng: res.longitude });
        if (ok) {
          wx.showToast({ title: '定位已更新', icon: 'success' });
          // 直接打开地图
          wx.openLocation({
            latitude: res.latitude,
            longitude: res.longitude,
            name: this.data.customer.name,
            address: this.data.customer.address || '',
          });
          this.refresh();
        } else {
          wx.showToast({ title: '定位保存失败', icon: 'none' });
        }
      },
      fail: () => wx.showToast({ title: '获取定位失败，请检查权限', icon: 'none' }),
    });
  },
  addService() {
    wx.navigateTo({ url: '/pages/services/services?customerId=' + this.data.customerId + '&add=1' });
  },
  addPondLog() {
    const { insertRow } = require('../../utils/state-store');
    const c = this.data.customer;
    wx.showModal({
      title: '添加塘口操作记录',
      editable: true,
      placeholderText: '如：改底2包、投喂、光合细菌2桶',
      success: async (res) => {
        if (!res.confirm || !res.content) return;
        const today = new Date();
        const dateStr = today.getFullYear() + '-' + String(today.getMonth()+1).padStart(2,'0') + '-' + String(today.getDate()).padStart(2,'0');
        const ok = await insertRow('pond_logs', {
          customer_id: c.id,
          type: '其他',
          content: res.content,
          date: dateStr,
        });
        if (ok) { wx.showToast({ title: '已添加', icon: 'success' }); this.refresh(); }
        else wx.showToast({ title: '添加失败', icon: 'none' });
      },
    });
  },
  riskToService(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    wx.showModal({
      title: '转为派工单',
      content: '将塘口 ' + (idx + 1) + ' 的风险预判转为派工单安排处理？',
      success: r => { if (r.confirm) wx.navigateTo({ url: '/pages/services/services?customerId=' + this.data.customerId + '&add=1' }); },
    });
  },

  async removeCustomer() {
    const res = await new Promise(resolve => {
      wx.showModal({ title: '删除客户', content: '删除后不可恢复，确定？', success: resolve });
    });
    if (!res.confirm) return;
    const { deleteRow } = require('../../utils/state-store');
    const ok = await deleteRow('customers', { id: this.data.customerId });
    if (ok) { wx.showToast({ title: '已删除', icon: 'success' }); setTimeout(() => wx.navigateBack(), 800); }
    else wx.showToast({ title: '删除失败', icon: 'none' });
  },
});
