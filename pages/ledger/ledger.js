const app = getApp();
const { fetchTable, updateRow, deleteRow } = require('../../utils/state-store');
const { todayStr } = require('../../utils/common');

function money(n) {
  return Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ===== 工单枚举定义 =====
// 每种业务流对应一个 schema：title + domain + fields[]
// field.type: customer / pond / textarea / text / digit / date / enum
// field.showIf: 依赖字段名（有值才显示，如 pond 依赖 customerId）
const FORM_SCHEMAS = {
  delivery: {
    title: '记送货单', domain: 'biz',
    fields: [
      { k: 'customerId', label: '客户 *', type: 'customer' },
      { k: 'items', label: '货品明细 *', type: 'textarea', ph: '如：饲料10袋，渔药2盒（逗号分隔）' },
      { k: 'total', label: '应收货款（元）', type: 'digit', ph: '本次送货需收多少钱' },
      { k: 'date', label: '送货日期', type: 'date' },
    ],
  },
  patrol: {
    title: '记巡塘', domain: 'pond',
    fields: [
      { k: 'customerId', label: '客户 *', type: 'customer' },
      { k: 'pondId', label: '塘口', type: 'pond', showIf: 'customerId' },
      { k: 'triggerReasonId', label: '触发原因', type: 'enum', options: 'triggerReasons' },
      { k: 'originGroupId', label: '溯源分组', type: 'enum', options: 'originGroups' },
      { k: 'severity', label: '严重度', type: 'enum', options: ['正常', '关注', '异常'] },
      { k: 'feed', label: '吃食情况', type: 'text', ph: '如：正常 / 减料 / 不吃' },
      { k: 'death', label: '死亡数量', type: 'text', ph: '如：0 / 3条' },
      { k: 'weather', label: '天气', type: 'text', ph: '如：晴 / 阴 / 雨' },
      { k: 'waterColor', label: '水色', type: 'text', ph: '如：茶褐色 / 草绿色' },
      { k: 'floatHead', label: '浮头情况', type: 'text', ph: '如：无 / 凌晨轻微浮头 / 严重浮头' },
      { k: 'content', label: '巡塘发现 *', type: 'textarea', ph: '如：水面有死鱼、投料机异常、水质浑浊' },
      { k: 'date', label: '巡塘日期', type: 'date' },
    ],
  },
  water: {
    title: '记测水', domain: 'pond',
    fields: [
      { k: 'customerId', label: '客户 *', type: 'customer' },
      { k: 'pondId', label: '塘口', type: 'pond', showIf: 'customerId' },
      { k: 'period', label: '测水时段', type: 'enum', options: ['未指定', '早晨', '中午', '傍晚/夜间'] },
      // 指标字段（ph/o2/nh3/...）由 waterMetricFields() 按 settings.waterMetrics 动态注入
      { k: 'note', label: '水色 / 备注', type: 'text', ph: '如：茶褐色、清爽 / 偏瘦' },
      { k: 'date', label: '检测日期', type: 'date' },
    ],
  },
  disease: {
    title: '记病害', domain: 'pond',
    fields: [
      { k: 'customerId', label: '客户 *', type: 'customer' },
      { k: 'pondId', label: '塘口', type: 'pond', showIf: 'customerId' },
      { k: 'fish', label: '发病品种', type: 'enum', options: 'fishSpecies' },
      { k: 'content', label: '病害名称 *', type: 'textarea', ph: '如：细菌性败血症、寄生虫' },
      { k: 'symptom', label: '病症', type: 'text', ph: '如：出血 / 烂鳃' },
      { k: 'sample', label: '打样 / 镜检', type: 'text', ph: '如：打样20尾，镜检见锚头鳋' },
      { k: 'medName', label: '药品名称', type: 'text', ph: '如：二氧化氯' },
      { k: 'medVendor', label: '厂家', type: 'text', ph: '选填' },
      { k: 'medDose', label: '用量', type: 'text', ph: '如：2亩/瓶' },
      { k: 'medCourse', label: '疗程', type: 'text', ph: '如：连用3天' },
      { k: 'withdraw', label: '休药期（天）', type: 'digit', ph: '如：500' },
      { k: 'diseaseStatus', label: '处置状态', type: 'enum', options: ['未标记', '治疗中', '已治愈', '已控制'] },
      { k: 'date', label: '发生日期', type: 'date' },
    ],
  },
  maint: {
    title: '记养护', domain: 'pond',
    fields: [
      { k: 'customerId', label: '客户 *', type: 'customer' },
      { k: 'pondId', label: '塘口', type: 'pond', showIf: 'customerId' },
      { k: 'maintType', label: '养护类型', type: 'enum', options: ['水质养护', '肥水', '藻类养护', '病虫预防', '其他'] },
      { k: 'content', label: '养护内容 *', type: 'textarea', ph: '如：改底2包、光合细菌2桶、调水' },
      { k: 'date', label: '养护日期', type: 'date' },
    ],
  },
  service: {
    title: '记派工单', domain: 'biz',
    fields: [
      { k: 'customerId', label: '客户 *', type: 'customer' },
      { k: 'pondId', label: '塘口', type: 'pond', showIf: 'customerId' },
      { k: 'workType', label: '作业类型', type: 'enum', options: ['巡塘', '测水', '病害', '养护', '打样', '其他'] },
      { k: 'content', label: '派工内容 *', type: 'textarea', ph: '如：打样测规格、装增氧机、巡塘' },
      { k: 'date', label: '派工日期', type: 'date' },
    ],
  },
};

// 按域分组页签
const POND_TABS = ['patrol', 'water', 'disease', 'maint'];
const BIZ_TABS = ['delivery', 'service'];
const ALL_TABS = [...POND_TABS, ...BIZ_TABS];

Page({
  data: {
    loading: true,
    state: null,
    tab: 'all',
    domain: 'pond',
    domains: [
      { id: 'pond', name: '作业域' },
      { id: 'biz', name: '经营域' },
    ],
    tabs: ALL_TABS,
    pondTabs: POND_TABS.map(id => ({ id, name: FORM_SCHEMAS[id].title.replace('记', '') })),
    bizTabs: BIZ_TABS.map(id => ({ id, name: FORM_SCHEMAS[id].title.replace('记', '') })),
    range: 'all',
    ranges: [
      { id: 'all', name: '全部' },
      { id: 'today', name: '今天' },
      { id: 'week', name: '本周' },
      { id: 'month', name: '本月' },
    ],
    groups: [],
    // 作业域：技术流程条（巡塘→测水→病害→养护）
    flowBoard: [],
    // 经营域：经营链路卡（送货应收货款/服务）
    funnelBoard: [],
    // 作业域：巡塘母记录区（含触发原因/溯源分组筛选）
    patrolZone: { items: [], triggerOptions: [], originOptions: [], selTrigger: '', selOrigin: '' },
    // 详情弹窗
    showRecordDetail: false,
    recordDetail: {},
  },

  async onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 2 });
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    if (this._skipNextRefresh) { this._skipNextRefresh = false; return; }
    await this.refresh();
  },

  async refresh(silent) {
    if (!silent) this.setData({ loading: true });
    let state = null;
    try {
      state = await this.loadStateFromDB();
    } catch (e) {
      state = null;
    }
    // 直接使用数据库表结果；表为空时展示空台账，不再回退 app.globalData.state / app.loadState()
    if (!state) { this.setData({ loading: false }); return; }
    app.globalData.state = state;
    this.setData({ loading: false, state });
    this.applyFilter();
    this.buildBoards();
  },

  // 从数据库表加载数据：
  // deliveries / patrols / water_logs / disease_logs / pond_logs / services /
  // status_machines / water_metrics / trigger_reasons / patrol_groups /
  // customers / customer_ponds / patrol_details / delivery_items
  // 塘口台账（water/disease/maint）重建为旧 state 的嵌套结构，投影逻辑保持不变
  async loadStateFromDB() {
    const [dbDeliveries, dbPatrols, dbWaterLogs, dbDiseaseLogs, dbPondLogs, dbServices,
      dbDeliveryStatuses, dbServiceStatuses, dbWaterMetrics,
      dbTriggerReasons, dbOriginGroups, dbCustomers, dbPonds] = await Promise.all([
      fetchTable('deliveries', 'cols=*&order=date.desc'),
      fetchTable('patrols', 'cols=*&order=date.desc'),
      fetchTable('water_logs', 'cols=*&order=date.desc'),
      fetchTable('disease_logs', 'cols=*&order=date.desc'),
      fetchTable('pond_logs', 'cols=*&order=date.desc'),
      fetchTable('services', 'cols=*&order=date.desc'),
      fetchTable('status_machines', 'group_name=eq.delivery&cols=code,name,color,done&order=sort_order'),
      fetchTable('status_machines', 'group_name=eq.service&cols=code,name,color,done&order=sort_order'),
      fetchTable('water_metrics', 'cols=*&order=sort_order'),
      fetchTable('trigger_reasons', 'cols=*&order=sort_order'),
      fetchTable('patrol_groups', 'cols=*&order=sort_order'),
      fetchTable('customers', 'cols=id,name&order=name'),
      fetchTable('customer_ponds', 'cols=*&order=created_at.desc'),
    ]);

    // 加载送货明细和巡塘明细
    const deliveryIds = (dbDeliveries || []).map(d => d.id);
    const patrolIds = (dbPatrols || []).map(p => p.id);
    const [dbDeliveryItems, dbPatrolFindings] = await Promise.all([
      deliveryIds.length ? fetchTable('delivery_items', 'delivery_id=in.(' + deliveryIds.join(',') + ')') : [],
      patrolIds.length ? fetchTable('patrol_details', 'patrol_id=in.(' + patrolIds.join(',') + ')') : [],
    ]);

    // ---- 组装 ----
    const custNameById = {};
    (dbCustomers || []).forEach(c => { custNameById[c.id] = c.name; });

    const itemsByDelivery = {};
    (dbDeliveryItems || []).forEach(it => {
      (itemsByDelivery[it.delivery_id] = itemsByDelivery[it.delivery_id] || []).push({ name: it.name, qty: it.qty });
    });

    const findingsByPatrol = {};
    (dbPatrolFindings || []).forEach(f => {
      (findingsByPatrol[f.patrol_id] = findingsByPatrol[f.patrol_id] || []).push({
        desc: f.description, severity: f.severity, feed: f.feed, death: f.death,
        weather: f.weather, waterColor: f.water_color, floatHead: f.float_head,
      });
    });

    const deliveries = (dbDeliveries || []).map(d => ({
      id: d.id, customerId: d.customer_id, items: itemsByDelivery[d.id] || [],
      total: Number(d.total || 0), statusId: d.status_id || 'ds_todo', date: d.date || '',
    }));

    const patrols = (dbPatrols || []).map(p => ({
      id: p.id, customerId: p.customer_id, customerName: custNameById[p.customer_id] || '',
      findings: findingsByPatrol[p.id] || [],
      triggerReasonId: p.trigger_reason_id || '', originGroupId: p.origin_group_id || '',
      status: p.status || '', date: p.date || '',
    }));

    const services = (dbServices || []).map(s => ({
      id: s.id, customerId: s.customer_id, title: s.title || '', amount: Number(s.amount || 0),
      done: !!s.done, statusId: s.status_id || 'ss_todo', workType: s.work_type || '',
      at: s.date || '', date: s.date || '',
    }));

    // 塘口记录按客户/塘口分组，重建旧 state 的嵌套结构
    const pondsByCustomer = {};
    (dbPonds || []).forEach(p => {
      (pondsByCustomer[p.customer_id] = pondsByCustomer[p.customer_id] || []).push(p);
    });
    const waterByPond = {}, diseaseByPond = {}, pondLogsByCustomer = {};
    (dbWaterLogs || []).forEach(w => {
      (waterByPond[w.pond_id] = waterByPond[w.pond_id] || []).push(w);
    });
    (dbDiseaseLogs || []).forEach(d => {
      (diseaseByPond[d.pond_id] = diseaseByPond[d.pond_id] || []).push(d);
    });
    (dbPondLogs || []).forEach(l => {
      (pondLogsByCustomer[l.customer_id] = pondLogsByCustomer[l.customer_id] || []).push(l);
    });

    const customers = (dbCustomers || []).map(c => {
      const ponds = (pondsByCustomer[c.id] || []).map(p => ({
        id: p.id, name: p.name || '塘口',
        waterLogs: (waterByPond[p.id] || []).map(w => ({
          id: w.id, date: w.date || '', ph: w.ph, o2: w.o2, nh3: w.nh3, no2: w.no2,
          temp: w.temp, transparency: w.transparency, hardness: w.hardness,
          carbon: w.carbon, phosphorus: w.phosphorus, note: w.note,
        })),
        diseaseLogs: (diseaseByPond[p.id] || []).map(d => ({
          id: d.id, date: d.date || '', type: d.type || '', name: d.name || '', content: d.content || '',
          symptom: d.symptom || '', sample: d.sample || '', medName: d.med_name || '',
          medVendor: d.med_vendor || '', medDose: d.med_dose || '', medCourse: d.med_course || '',
          drug: d.drug || '', withdraw: d.withdraw, closed: !!d.closed,
        })),
      }));
      return {
        id: c.id, name: c.name || '客户', ponds,
        pondLogs: (pondLogsByCustomer[c.id] || []).map(l => ({
          id: l.id, date: l.date || '', maintType: l.type || '', content: l.content || '',
        })),
      };
    });

    const deliveryStatuses = (dbDeliveryStatuses || []).map(s => ({ id: s.code, name: s.name, done: !!s.done }));
    const serviceStatuses = (dbServiceStatuses || []).map(s => ({ id: s.code, name: s.name, done: !!s.done }));
    const waterMetrics = (dbWaterMetrics || []).map(m => ({
      id: m.metric_id, name: m.name, unit: m.unit || '', enabled: m.enabled !== false, order: m.sort_order || 0,
    }));
    const triggerReasons = (dbTriggerReasons || []).map(t => ({ id: t.code, name: t.name }));
    const originGroups = (dbOriginGroups || []).map(o => ({ id: o.code, name: o.name }));

    return {
      customers, deliveries, patrols, services,
      settings: { deliveryStatuses, serviceStatuses, waterMetrics, triggerReasons, originGroups },
    };
  },

  // 顶部看板：技术流程条 / 经营链路卡 / 巡塘母记录区
  buildBoards() {
    const { state, range, domain } = this.data;
    if (!state) return;
    const custs = state.customers || [];
    const custName = id => (custs.find(c => c.id === id) || {}).name || '';
    const inRange = (d) => this.inRange(d || '', range);

    // 作业域四类计数（受时间范围约束）
    const pondCounts = {
      patrol: (state.patrols || []).filter(p => inRange(p.date)).length,
      water: 0, disease: 0, maint: 0,
    };
    custs.forEach(c => (Array.isArray(c.ponds) ? c.ponds : []).forEach(p => {
      (Array.isArray(p.waterLogs) ? p.waterLogs : []).forEach(l => { if (inRange(l.date)) pondCounts.water++; });
      (Array.isArray(p.diseaseLogs) ? p.diseaseLogs : []).forEach(l => { if (inRange(l.date)) pondCounts.disease++; });
    }));
    custs.forEach(c => (Array.isArray(c.pondLogs) ? c.pondLogs : []).forEach(l => { if (inRange(l.date)) pondCounts.maint++; }));

    // 经营域：送货（应收货款）+ 服务
    const deliveryStatuses = (state.settings || {}).deliveryStatuses || [];
    const doneId = (deliveryStatuses.find(s => s.done) || {}).id || 'ds_done';
    const deliveries = state.deliveries || [];
    const svcs = state.services || [];
    const funnelBoard = [
      { id: 'delivery', name: '送货', n: deliveries.filter(d => inRange(d.date)).length, sub: '应收货款 ¥' + money(deliveries.filter(d => inRange(d.date) && (d.statusId || 'ds_todo') !== doneId).reduce((s, d) => s + Number(d.total || 0), 0)) },
      { id: 'service', name: '服务', n: svcs.filter(s => inRange(s.at || s.date)).length, sub: svcs.filter(s => inRange(s.at || s.date) && (s.statusId || 'ss_todo') !== 'ss_done').length ? '待处理 ' + svcs.filter(s => inRange(s.at || s.date) && (s.statusId || 'ss_todo') !== 'ss_done').length : '✓ 已完结' },
    ];

    // 巡塘母记录区：最近 6 条 + 触发原因/溯源分组选项
    const triggerReasons = ((state.settings || {}).triggerReasons || []).map(x => typeof x === 'string' ? x : (x.name || ''));
    const originGroups = ((state.settings || {}).originGroups || []).map(x => typeof x === 'string' ? x : (x.name || ''));
    const triggerMap = {};
    ((state.settings || {}).triggerReasons || []).forEach(x => { if (typeof x !== 'string') triggerMap[x.id] = x.name; });
    const originMap = {};
    ((state.settings || {}).originGroups || []).forEach(x => { if (typeof x !== 'string') originMap[x.id] = x.name; });
    const patrolZoneItems = (state.patrols || []).slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 6)
      .map(pt => ({
        id: pt.id,
        date: (pt.date || '').slice(5),
        customer: pt.customerName || custName(pt.customerId),
        text: (Array.isArray(pt.findings) ? pt.findings : []).map(f => f.desc || '').filter(Boolean).join('；').slice(0, 42),
        trigger: triggerMap[pt.triggerReasonId] || '',
        origin: originMap[pt.originGroupId] || '',
      }));

    this.setData({
      flowBoard: domain === 'pond' ? [
        { id: 'patrol', name: '巡塘', n: pondCounts.patrol },
        { id: 'water', name: '测水', n: pondCounts.water },
        { id: 'disease', name: '病害', n: pondCounts.disease },
        { id: 'maint', name: '养护', n: pondCounts.maint },
      ] : [],
      funnelBoard,
      patrolZone: {
        items: domain === 'pond' ? this._filterPatrolZone(patrolZoneItems) : [],
        triggerOptions: domain === 'pond' ? triggerReasons : [],
        originOptions: domain === 'pond' ? originGroups : [],
        selTrigger: domain === 'pond' ? this.data.patrolZone.selTrigger : '',
        selOrigin: domain === 'pond' ? this.data.patrolZone.selOrigin : '',
      },
    });
  },

  _filterPatrolZone(items) {
    const { selTrigger, selOrigin } = this.data.patrolZone;
    return items.filter(it =>
      (!selTrigger || it.trigger === selTrigger) && (!selOrigin || it.origin === selOrigin)
    );
  },

  switchPatrolTrigger(e) {
    const v = e.currentTarget.dataset.v;
    const selTrigger = this.data.patrolZone.selTrigger === v ? '' : v;
    this.setData({ 'patrolZone.selTrigger': selTrigger });
    this.buildBoards();
  },

  switchPatrolOrigin(e) {
    const v = e.currentTarget.dataset.v;
    this.setData({ 'patrolZone.selOrigin': this.data.patrolZone.selOrigin === v ? '' : v });
    this.buildBoards();
  },

  switchDomain(e) {
    const d = e.currentTarget.dataset.d;
    this.setData({ domain: d, tab: 'all' });
    this.applyFilter();
    this.buildBoards();
  },

  switchTab(e) {
    const t = e.currentTarget.dataset.t;
    this.setData({ tab: this.data.tab === t ? 'all' : t });
    this.applyFilter();
  },

  switchRange(e) {
    this.setData({ range: e.currentTarget.dataset.r });
    this.applyFilter();
    this.buildBoards();
  },

  inRange(dateStr, range) {
    if (range === 'all') return true;
    if (!dateStr) return false;
    if (range === 'today') return dateStr === todayStr();
    if (range === 'week') {
      const now = new Date();
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7, 23, 59, 59);
      return dateStr >= todayStr() && new Date(dateStr) <= end;
    }
    if (range === 'month') return dateStr.slice(0, 7) === todayStr().slice(0, 7);
    return true;
  },

  applyFilter() {
    const { tab, state, range, domain } = this.data;
    const today = todayStr();
    let records = [];
    const custs = state.customers || [];
    const custName = id => (custs.find(c => c.id === id) || {}).name || '';
    const deliveryStatuses = (state.settings || {}).deliveryStatuses || [];
    const doneId = (deliveryStatuses.find(s => s.done) || {}).id || 'ds_done';
    const serviceStatuses = (state.settings || {}).serviceStatuses || [];
    const svcDoneId = (serviceStatuses.find(s => s.done) || {}).id || 'ss_done';

    // 送货
    const deliveries = (state.deliveries || []).map(d => {
      const statusId = d.statusId || 'ds_todo';
      const idx = deliveryStatuses.findIndex(s => s.id === statusId);
      const nextStatus = deliveryStatuses[idx + 1];
      return {
        ...d, typeName: '送货', _tab: 'delivery', _domain: 'biz',
        itemsText: Array.isArray(d.items) ? d.items.map(i => `${i.name}×${i.qty}`).join('、') : '',
        amountText: money(d.total || 0),
        unpaid: statusId !== doneId,
        statusText: deliveryStatuses.find(s => s.id === statusId)?.name || '待送',
        date: d.date || '', id: d.id,
        canProgress: !!nextStatus && statusId !== doneId,
        progressKind: 'delivery', progressLabel: nextStatus ? '→ ' + nextStatus.name : '',
      };
    });

    // 巡塘
    const patrol = (state.patrols || []).map(pt => {
      const findings = Array.isArray(pt.findings) ? pt.findings : [];
      const severity = findings.map(f => f.severity).filter(Boolean).join('/');
      return {
        ...pt, typeName: '巡塘', _tab: 'patrol', _domain: 'pond',
        itemsText: findings.map(f => {
          let s = f.desc || '';
          if (f.severity) s = `[${f.severity}] ${s}`;
          if (f.feed) s += ` · 吃食:${f.feed}`;
          if (f.death) s += ` · 死亡:${f.death}`;
          if (f.weather) s += ` · 天气:${f.weather}`;
          if (f.waterColor) s += ` · 水色:${f.waterColor}`;
          if (f.floatHead) s += ` · 浮头:${f.floatHead}`;
          return s;
        }).filter(Boolean).join('；'),
        amountText: '', unpaid: false,
        statusText: pt.status === 'pt_done' ? '已闭环' : pt.status === 'pt_do' ? '已处理' : '待跟进',
        date: pt.date || '', id: pt.id, customerName: pt.customerName || custName(pt.customerId),
        canProgress: false, progressKind: '', progressLabel: '',
      };
    });

    // 测水（指标按 settings.waterMetrics 配置动态展示）
    const metricDefs = ((state.settings || {}).waterMetrics || [])
      .filter(m => m.enabled !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    const water = [];
    custs.forEach(c => (Array.isArray(c.ponds) ? c.ponds : []).forEach(p => {
      (Array.isArray(p.waterLogs) ? p.waterLogs : []).forEach(l => {
        const waterDetail = metricDefs.filter(m => l[m.id] != null && l[m.id] !== '').map(m => ({
          k: m.name, v: String(l[m.id]) + (m.unit ? ' ' + m.unit : ''), cls: '',
        }));
        water.push({
          ...l, typeName: '测水', _tab: 'water', _domain: 'pond',
          itemsText: '', waterDetail,
          amountText: '', unpaid: false, statusText: '',
          date: l.date || '', id: l.id || '', customerName: c.name, pondName: p.name || '',
          canProgress: false, progressKind: '', progressLabel: '',
        });
      });
    }));

    // 病害
    const disease = [];
    custs.forEach(c => (Array.isArray(c.ponds) ? c.ponds : []).forEach(p => {
      (Array.isArray(p.diseaseLogs) ? p.diseaseLogs : []).forEach(l => disease.push({
        ...l, typeName: '病害', _tab: 'disease', _domain: 'pond',
        itemsText: [l.type, l.subType, l.name, l.content, l.drug, l.medName, l.medDose].filter(Boolean).join(' · '),
        amountText: '', unpaid: false, statusText: l.closed ? '已闭环' : '治疗中',
        date: l.date || '', id: l.id || '', customerName: c.name, pondName: p.name || '',
        canProgress: false, progressKind: '', progressLabel: '',
      }));
    }));

    // 养护
    const maint = ([]).concat(...custs.map(c => (Array.isArray(c.pondLogs) ? c.pondLogs : []).map(l => ({
      ...l, typeName: '养护', _tab: 'maint', _domain: 'pond',
      itemsText: (l.maintType ? '[' + l.maintType + '] ' : '') + (l.content || ''), amountText: '', unpaid: false, statusText: '',
      date: l.date || '', id: l.id || '', customerName: c.name,
      canProgress: false, progressKind: '', progressLabel: '',
    }))));

    // 派工（workType 标出派的是哪类作业：巡塘/测水/病害/养护/打样）
    const svcs = (state.services || []).map(s => ({
      ...s, typeName: '派工' + (s.workType ? '·' + s.workType : ''), _tab: 'service', _domain: 'biz',
      itemsText: s.title || '', amountText: s.amount ? money(s.amount) : '', unpaid: !s.done,
      statusText: (serviceStatuses.find(x => x.id === s.statusId) || {}).name || (s.done ? '已完成' : '待处理'),
      date: s.at || s.date || '', id: s.id, customerName: custName(s.customerId),
      canProgress: false, progressKind: '', progressLabel: '',
    }));

    // 合并
    records = [...deliveries, ...patrol, ...water, ...disease, ...maint, ...svcs];

    // 按域过滤
    records = records.filter(r => r._domain === domain);

    // 按 tab 筛选
    if (tab !== 'all') records = records.filter(r => r._tab === tab);

    // 时间范围过滤
    records = records.filter(r => this.inRange(r.date || '', range));

    // 按日期分组
    records.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const groupMap = {};
    records.forEach(r => {
      const day = r.date || '未填日期';
      (groupMap[day] = groupMap[day] || []).push(r);
    });
    const groups = Object.keys(groupMap).sort().reverse().map(date => ({
      date,
      label: date === today ? '今天 ' + date.slice(5) : date.slice(5),
      isToday: date === today,
      items: groupMap[date],
    }));

    this.setData({ groups });
  },

  openRecordDetail(e) {
    const { id, kind } = e.currentTarget.dataset;
    const state = this.data.state;
    let record = null;
    (this.data.groups || []).forEach(g => {
      (g.items || []).forEach(r => { if (r.id === id) record = r; });
    });
    if (!record) {
      // 兜底：直接从 state 查（巡塘母记录区等可能不在当前筛选结果内）
      const findIn = arr => (arr || []).find(x => x.id === id);
      if (kind === 'delivery') record = findIn(state.deliveries);
      else if (kind === 'patrol') record = findIn(state.patrols);
      else if (kind === 'service') record = findIn(state.services);
      else {
        (state.customers || []).forEach(c => {
          (Array.isArray(c.ponds) ? c.ponds : []).forEach(p => {
            const w = (Array.isArray(p.waterLogs) ? p.waterLogs : []).find(x => x.id === id);
            if (w) record = w;
            const d = (Array.isArray(p.diseaseLogs) ? p.diseaseLogs : []).find(x => x.id === id);
            if (d) record = d;
          });
          const m = (Array.isArray(c.pondLogs) ? c.pondLogs : []).find(x => x.id === id);
          if (m) record = m;
        });
      }
      if (record) {
        // 补齐展示字段
        const typeNames = { delivery: '送货', patrol: '巡塘', service: '派工', water: '测水', disease: '病害', maint: '养护' };
        record.typeName = typeNames[kind] || '';
        record._tab = kind;
        if (kind === 'patrol' && Array.isArray(record.findings)) {
          record.itemsText = record.findings.map(f => f.desc || '').filter(Boolean).join('；');
        } else if (kind === 'delivery') {
          record.itemsText = Array.isArray(record.items) ? record.items.map(i => `${i.name}×${i.qty}`).join('、') : '';
          record.amountText = money(record.total || 0);
        }
      }
    }
    if (!record) { wx.showToast({ title: '记录不存在', icon: 'none' }); return; }
    this.setData({ showRecordDetail: true, recordDetail: record });
  },

  closeRecordDetail() { this.setData({ showRecordDetail: false }); },

  removeFromDetail() {
    const r = this.data.recordDetail;
    this.setData({ showRecordDetail: false });
    this.removeRecord({ currentTarget: { dataset: { id: r.id, kind: r._tab } } });
  },

  editFromDetail() {
    const r = this.data.recordDetail;
    this.setData({ showRecordDetail: false });
    this.editRecord({ currentTarget: { dataset: { id: r.id, kind: r._tab } } });
  },

  // ===== 表单：跳转独立页面 =====
  openForm(e) {
    const { tab, domain } = this.data;
    let kind = tab === 'all' ? (domain === 'biz' ? 'delivery' : 'patrol') : tab;
    if (!FORM_SCHEMAS[kind]) kind = 'delivery';
    const id = e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.id;
    this._skipNextRefresh = true;
    if (id) {
      // 编辑已有记录
      wx.navigateTo({ url: '/pages/ledger-form/ledger-form?kind=' + kind + '&id=' + id });
    } else {
      // 新增记录
      wx.navigateTo({ url: '/pages/ledger-add/ledger-add?kind=' + kind });
    }
  },

  noop() {},

  async progressRecord(e) {
    const { id, kind } = e.currentTarget.dataset;
    const state = app.globalData.state;

    if (kind === 'delivery') {
      const deliveryStatuses = (state.settings || {}).deliveryStatuses || [];
      const doneId = (deliveryStatuses.find(s => s.done) || {}).id || 'ds_done';
      const d = (state.deliveries || []).find(x => x.id === id);
      if (!d) return;
      const curId = d.statusId || 'ds_todo';
      const idx = deliveryStatuses.findIndex(s => s.id === curId);
      const next = deliveryStatuses[idx + 1];
      if (!next || curId === doneId) return;
      const ok = await updateRow('deliveries', { id }, { status_id: next.id });
      if (ok) { wx.showToast({ title: '已推进到 ' + next.name, icon: 'success' }); this.refresh(); }
    } else if (kind === 'patrol') {
      const p = (state.patrols || []).find(x => x.id === id);
      if (!p) return;
      const flow = ['pt_todo', 'pt_do', 'pt_done'];
      const idx = flow.indexOf(p.status);
      const next = flow[idx + 1];
      if (!next) return;
      const ok = await updateRow('patrols', { id }, { status: next });
      if (ok) { wx.showToast({ title: '已推进', icon: 'success' }); this.refresh(); }
    } else if (kind === 'service') {
      const serviceStatuses = (state.settings || {}).serviceStatuses || [];
      const s = (state.services || []).find(x => x.id === id);
      if (!s) return;
      const curId = s.statusId || 'ss_todo';
      const idx = serviceStatuses.findIndex(x => x.id === curId);
      const next = serviceStatuses[idx + 1];
      if (!next) return;
      const ok = await updateRow('services', { id }, { status_id: next.id, done: !!next.done });
      if (ok) { wx.showToast({ title: '已推进到 ' + next.name, icon: 'success' }); this.refresh(); }
    }
  },

  // 编辑记录：打开表单预填数据
  editRecord(e) {
    const { id, kind } = e.currentTarget.dataset;
    wx.navigateTo({ url: '/pages/ledger-form/ledger-form?kind=' + kind + '&id=' + id });
  },

  // 删除记录：直接删除数据库表对应行
  async removeRecord(e) {
    const { id, kind } = e.currentTarget.dataset;
    const res = await new Promise(resolve => {
      wx.showModal({ title: '删除记录', content: '删除后不可恢复，确定？', success: resolve });
    });
    if (!res.confirm) return;

    const tableMap = {
      delivery: 'deliveries',
      patrol: 'patrols',
      service: 'services',
      water: 'water_logs',
      disease: 'disease_logs',
      maint: 'pond_logs',
    };
    const table = tableMap[kind];
    if (!table) return;
    if (kind === 'delivery') {
      await deleteRow('delivery_items', { delivery_id: id });
    } else if (kind === 'patrol') {
      await deleteRow('patrol_details', { patrol_id: id });
    }
    const ok = await deleteRow(table, { id });
    if (ok) { wx.showToast({ title: '已删除', icon: 'success' }); this.refresh(); }
  },
});
