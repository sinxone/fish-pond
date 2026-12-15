const app = getApp();
const { fetchTable } = require('../../utils/state-store');
const { todayStr } = require('../../utils/common');

// 看板配置开关（照 H5 DEFAULT_DASHBOARD_CFG）
const DEFAULT_DASHBOARD_CFG = { showTechRisk: true, showDelivery: true, showTodo: true, showPlans: true, showSummary: false, showQuick: false };

// system_config 列名 ↔ 看板配置字段（与 cfg-remind.js 一致）
const DASH_KEY_TO_COL = {
  showTechRisk: 'show_tech_risk',
  showDelivery: 'show_delivery',
  showTodo: 'show_todo',
  showPlans: 'show_plans',
  showSummary: 'show_summary',
  showQuick: 'show_quick',
};

function money(n) {
  return Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// 技术风险汇总：基于塘口 waterLogs/diseaseLogs/休药期/巡塘
function techRiskSummary(state) {
  const s = { ponds: 0, high: 0, disease: 0, water: 0, withdraw: 0, patrol: 0, attention: 0, dq: 0 };
  const metrics = {};
  ((state.settings || {}).waterMetrics || []).forEach(m => metrics[m.id] = m);
  const waterLevel = (k, v) => {
    const n = Number(v); const m = metrics[k];
    if (isNaN(n) || !m) return 0;
    if (m.critLo != null && n < m.critLo) return 3;
    if (m.critHi != null && n > m.critHi) return 3;
    if (m.warnLo != null && n < m.warnLo) return 2;
    if (m.warnHi != null && n > m.warnHi) return 2;
    return 0;
  };
  (state.customers || []).forEach(c => {
    const ponds = (Array.isArray(c.ponds) && c.ponds.length) ? c.ponds : (c.pond && Object.values(c.pond||{}).some(v=>v) ? [c.pond] : []);
    ponds.forEach(p => {
      s.ponds++;
      let lv = 0;
      // 测水超标
      const waterLogs = Array.isArray(p.waterLogs) ? p.waterLogs : [];
      if (waterLogs.length) {
        const w = waterLogs.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0];
        let wl = 0;
        ['ph','o2','nh3','no2'].forEach(k => { if (w[k] != null && w[k] !== '') wl = Math.max(wl, waterLevel(k, w[k])); });
        if (wl >= 2) s.water++;
        lv = Math.max(lv, wl);
      }
      // 病害治疗中
      const diseaseLogs = Array.isArray(p.diseaseLogs) ? p.diseaseLogs : [];
      const activeDis = diseaseLogs.filter(l => !l.closed);
      if (activeDis.length) { s.disease++; lv = Math.max(lv, 2); }
      // 休药期
      activeDis.forEach(l => {
        const w = Number(l.withdraw || 0);
        if (w > 0 && l.date) {
          const left = w - Math.floor((Date.now() - new Date(l.date).getTime()) / 86400000);
          if (left > 0) { s.withdraw++; lv = 3; }
        }
      });
      // 巡塘待跟进
      const patrols = (state.patrols || []).filter(pt => pt.customerId === c.id && pt.status !== 'pt_done');
      const abnormal = patrols.some(pt => (Array.isArray(pt.findings) ? pt.findings : []).some(f => f.severity === '异常' || f.severity === '关注'));
      if (patrols.length || abnormal) { s.patrol++; lv = Math.max(lv, abnormal ? 3 : 2); }
      if (lv >= 3) s.high++;
      if (lv > 0) s.attention++;
    });
  });
  return s;
}

Page({
  data: {
    loading: true,
    state: null,
    isEmpty: false,
    tr: { ponds: 0, high: 0, disease: 0, water: 0, withdraw: 0, patrol: 0, attention: 0 },
    deliveryStatuses: [],
    deliveryPending: 0,
    overdue: [],
    todoToday: 0,
    todoWeek: 0,
    focusList: [],
    planList: [],
    topProducts: [],
    stats: { monthSales: '0.00', unpaid: '0.00', customerCount: 0, monthDelivery: 0 },
  },

  async onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 0 });
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) {
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    await this.refresh();
  },

  // 从数据库表加载看板所需数据：
  // customers / customer_ponds / water_logs / disease_logs / patrols / deliveries /
  // services / reminders / memos / status_machines / water_metrics / system_config
  // 加载送货明细和巡塘明细（依赖上面的送货单和巡塘记录 ID）
  async loadFromDB() {
    const [dbCustomers, dbPonds, waterLogs, diseaseLogs, dbPatrols, dbDeliveries,
      dbServices, dbReminders, dbMemos, dbWaterMetrics, dbDeliveryStatuses,
      dbServiceStatuses, dbConfig] = await Promise.all([
      fetchTable('customers', 'cols=*&order=created_at.desc'),
      fetchTable('customer_ponds', 'cols=*&order=created_at.desc'),
      fetchTable('water_logs', 'cols=*&order=date.desc'),
      fetchTable('disease_logs', 'cols=*&order=date.desc'),
      fetchTable('patrols', 'cols=*&order=date.desc'),
      fetchTable('deliveries', 'cols=*&order=date.desc'),
      fetchTable('services', 'cols=*&order=date.desc'),
      fetchTable('reminders', 'cols=*&order=at.desc'),
      fetchTable('memos', 'cols=*&order=at.desc'),
      fetchTable('water_metrics', 'cols=*&order=sort_order'),
      fetchTable('status_machines', 'group_name=eq.delivery&cols=code,name,color,done&order=sort_order'),
      fetchTable('status_machines', 'group_name=eq.service&cols=code,name,color,done&order=sort_order'),
      fetchTable('system_config', 'cols=*&limit=1'),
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

    const pondsByCustomer = {};
    (dbPonds || []).forEach(p => {
      (pondsByCustomer[p.customer_id] = pondsByCustomer[p.customer_id] || []).push(p);
    });
    const waterByPond = {}, diseaseByPond = {};
    (waterLogs || []).forEach(w => {
      (waterByPond[w.pond_id] = waterByPond[w.pond_id] || []).push(w);
    });
    (diseaseLogs || []).forEach(d => {
      (diseaseByPond[d.pond_id] = diseaseByPond[d.pond_id] || []).push(d);
    });

    const mapDiseaseLog = d => ({
      id: d.id, date: d.date || '', type: d.type || '', name: d.name || '', content: d.content || '',
      drug: d.drug || d.med_name || '',
      withdraw: Number(d.withdraw || 0),
      closed: !!d.closed,
    });

    const customers = (dbCustomers || []).map(c => {
      const ponds = (pondsByCustomer[c.id] || []).map(p => ({
        id: p.id, name: p.name || '塘口',
        waterLogs: (waterByPond[p.id] || []).map(w => ({
          id: w.id, date: w.date || '', ph: w.ph, o2: w.o2, nh3: w.nh3, no2: w.no2,
        })),
        diseaseLogs: (diseaseByPond[p.id] || []).map(mapDiseaseLog),
      }));
      return { id: c.id, name: c.name || '客户', ponds };
    });

    const findingsByPatrol = {};
    (dbPatrolFindings || []).forEach(f => {
      (findingsByPatrol[f.patrol_id] = findingsByPatrol[f.patrol_id] || []).push({
        id: f.id, severity: f.severity || '', desc: f.description || '',
      });
    });
    const patrols = (dbPatrols || []).map(pt => ({
      id: pt.id, customerId: pt.customer_id, status: pt.status || '', date: pt.date || '',
      findings: findingsByPatrol[pt.id] || [],
    }));

    const itemsByDelivery = {};
    (dbDeliveryItems || []).forEach(it => {
      (itemsByDelivery[it.delivery_id] = itemsByDelivery[it.delivery_id] || []).push({ name: it.name, qty: it.qty });
    });
    const deliveries = (dbDeliveries || []).map(d => ({
      id: d.id, customerId: d.customer_id, customerName: custNameById[d.customer_id] || '',
      items: itemsByDelivery[d.id] || [], address: d.address || '',
      date: d.date || '', time: d.time || '09:00', statusId: d.status_id || '',
    }));

    const services = (dbServices || []).map(s => ({
      id: s.id, customerId: s.customer_id, title: s.title || '', at: s.date || '',
      statusId: s.status_id || '', done: !!s.done,
    }));

    const reminders = (dbReminders || []).map(r => ({
      id: r.id, title: r.title || '', note: r.note || '', at: r.at || '',
      done: !!r.done, customerId: r.customer_id || '',
    }));

    const memos = (dbMemos || []).map(m => ({
      id: m.id, content: m.content || '', at: m.at || '', done: !!m.done, customerId: m.customer_id || '',
    }));

    // system_config 行 → settings.dashboard（列名 ↔ 页面字段）
    const cfgRow = (dbConfig || [])[0];
    const dashboard = {};
    if (cfgRow) Object.keys(DASH_KEY_TO_COL).forEach(k => { dashboard[k] = cfgRow[DASH_KEY_TO_COL[k]] !== false; });

    const settings = {
      waterMetrics: (dbWaterMetrics || []).map(m => ({
        id: m.metric_id, name: m.name, unit: m.unit || '',
        min: m.min, max: m.max, critLo: m.crit_lo, critHi: m.crit_hi, warnLo: m.warn_lo, warnHi: m.warn_hi,
      })),
      deliveryStatuses: (dbDeliveryStatuses || []).map(s => ({ id: s.code, name: s.name, done: !!s.done, color: s.color })),
      serviceStatuses: (dbServiceStatuses || []).map(s => ({ id: s.code, name: s.name, done: !!s.done, color: s.color })),
      dashboard,
    };

    return { customers, patrols, deliveries, services, reminders, memos, settings };
  },

  async refresh() {
    this.setData({ loading: true });
    // 从数据库表读取；表为空时展示空看板，不再回退 app.globalData.state
    let state = null;
    try { state = await this.loadFromDB(); } catch (e) { state = null; }
    if (!state) { this.setData({ loading: false }); return; }
    // 合并写入 globalData.state：保留未迁移字段（sales / collections 等），供未迁移页面共享
    state = Object.assign({}, app.globalData.state || {}, state);
    app.globalData.state = state;

    const today = todayStr();
    const mk = today.slice(0, 7);

    // 看板配置（照 H5 DEFAULT_DASHBOARD_CFG，settings 可覆盖）
    const cfg = Object.assign({}, DEFAULT_DASHBOARD_CFG, (state.settings || {}).dashboard || {});

    // 技术风险
    const tr = techRiskSummary(state);

    // 送货状态（从配置读取，跟随 cfg-dict 改名）
    const cfgDeliveryStatuses = (state.settings || {}).deliveryStatuses || [];
    const deliveryStatuses = cfgDeliveryStatuses.map(s => ({ id: s.id, name: s.name, color: s.color || 'blue', count: 0 }));
    const doneId = (cfgDeliveryStatuses.find(s => s.done) || {}).id || 'ds_done';
    (state.deliveries || []).forEach(d => {
      const item = deliveryStatuses.find(s => s.id === (d.statusId || 'ds_todo'));
      if (item) item.count++;
    });
    const deliveryPending = (state.deliveries || []).filter(d => (d.statusId || 'ds_todo') !== doneId).length;

    // 待办与计划：聚合手动提醒 + 备忘 + 送货 + 派工（字段 at）
    const custName = id => ((state.customers || []).find(c => c.id === id) || {}).name || '客户';
    const items = [];
    (state.reminders || []).forEach(r => items.push({ ...r, _at: r.at || r.dueDate || '', _kind: '提醒', _label: r.title }));
    (state.memos || []).filter(m => m.at).forEach(m => items.push({ ...m, _at: m.at, _kind: '备忘', _label: m.content }));
    (state.deliveries || []).filter(d => (d.statusId || 'ds_todo') !== doneId).forEach(d => items.push({ ...d, _at: (d.date||'')+' '+(d.time||''), _kind: '送货', _label: (d.customerName||custName(d.customerId))+' · 送货', _done: false }));
    const cfgServiceStatuses = (state.settings || {}).serviceStatuses || [];
    const svcDoneId = (cfgServiceStatuses.find(s => s.done) || {}).id || 'ss_done';
    (state.services || []).filter(s => (s.statusId || 'ss_todo') !== svcDoneId && !s.done).forEach(s => items.push({ ...s, _at: s.at || '', _kind: '派工', _label: s.title || '派工任务', _done: false }));
    const allReminders = items.map(r => ({ ...r, _date: String(r._at || '').slice(0, 10), _done: r._done != null ? r._done : !!r.done }))
      .sort((a, b) => {
        if (a._done !== b._done) return a._done ? 1 : -1;
        return (a._at || '9999').localeCompare(b._at || '9999');
      });
    const overdue = allReminders.filter(r => !r._done && r._date && r._date < today);
    const todoToday = allReminders.filter(r => !r._done && r._date === today).length;
    const weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekEndStr = `${weekEnd.getFullYear()}-${String(weekEnd.getMonth() + 1).padStart(2, '0')}-${String(weekEnd.getDate()).padStart(2, '0')}`;
    const todoWeek = allReminders.filter(r => !r._done && r._date && r._date >= today && r._date <= weekEndStr).length;
    const focusList = allReminders.filter(r => !r._done && r._date && r._date <= weekEndStr).slice(0, 5).map(r => ({
      ...r, dueText: String(r._at || '').slice(5, 16), kindLabel: r._kind, title: r._label,
    }));
    const planList = allReminders.filter(r => !r._done && r._date && r._date > weekEndStr).slice(0, 6).map(r => ({
      ...r, dueText: String(r._at || '').slice(5, 16), kindLabel: r._kind, title: r._label,
    }));

    // 经营汇总（字段 s.total）
    const monthSales = (state.sales || [])
      .filter(s => (s.date || '').slice(0, 7) === mk)
      .reduce((sum, s) => sum + Number(s.total || s.amount || 0), 0);
    const unpaid = (state.sales || [])
      .filter(s => !(s.payStatus === 'paid' || s.paid))
      .reduce((sum, s) => sum + Number(s.total || s.amount || 0), 0);
    const monthDelivery = (state.deliveries || []).filter(d => (d.date || '').slice(0, 7) === mk).length;

    // 热销排行（照 H5 topProducts：本月售卖按金额排序取前4）
    const prodMap = {};
    (state.sales || []).filter(s => (s.date || '').slice(0, 7) === mk).forEach(s => {
      (s.items || []).forEach(i => {
        if (!prodMap[i.name]) prodMap[i.name] = { name: i.name, qty: 0, amount: 0 };
        prodMap[i.name].qty += Number(i.qty || 0);
        prodMap[i.name].amount += Number(i.qty || 0) * Number(i.price || 0);
      });
    });
    const topProducts = Object.values(prodMap).sort((a, b) => b.amount - a.amount).slice(0, 4);

    // 空状态判定（照 H5：无客户/售卖/送货/收款/巡塘数据时显示引导页）
    const isEmpty = !(state.customers || []).length && !(state.sales || []).length
      && !(state.deliveries || []).length && !(state.collections || []).length && !(state.patrols || []).length;

    this.setData({
      loading: false,
      state,
      isEmpty,
      tr,
      deliveryStatuses,
      deliveryPending,
      overdue,
      todoToday,
      todoWeek,
      focusList,
      planList,
      topProducts,
      cfg,
      stats: {
        monthSales: money(monthSales),
        unpaid: money(unpaid),
        customerCount: (state.customers || []).length,
        monthDelivery,
      },
    });
  },

  goReminders() { wx.switchTab({ url: '/pages/reminders/reminders' }); },
  goDeliveries() { wx.navigateTo({ url: '/pages/deliveries/deliveries' }); },
  goCustomers() { wx.switchTab({ url: '/pages/customers/customers' }); },
  goLedger() { wx.switchTab({ url: '/pages/ledger/ledger' }); },
  goDq() { wx.navigateTo({ url: '/pages/dq/dq' }); },
  goConfig() { wx.switchTab({ url: '/pages/config/config' }); },
  clearCache() {
    wx.showModal({
      title: '清除缓存并刷新',
      content: '将清除本地缓存并重新从云端拉取数据，确定继续？',
      success: async (res) => {
        if (!res.confirm) return;
        wx.removeStorageSync('fishcrm_state_cache');
        await app.loadState();
        this.refresh();
        wx.showToast({ title: '已刷新', icon: 'success' });
      },
    });
  },
});
