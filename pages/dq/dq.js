const app = getApp();
const { fetchTable } = require('../../utils/state-store');

// 数据质检：按技术服务流程扫描流程缺口、字段矛盾与数值异常
function scan(state) {
  const issues = [];
  const customers = state.customers || [];
  const sales = state.sales || [];
  const deliveries = state.deliveries || [];
  const services = state.services || [];
  const reminders = state.reminders || [];

  // 1. 客户字段完整性
  customers.forEach(c => {
    if (!c.phone) issues.push({ level: 'warn', cat: '字段缺失', title: `${c.name} 缺联系电话`, detail: '客户建档建议补全电话，便于送货联系' });
    if (!c.address && !(c.region && (c.region.county || c.region.town || c.region.village))) issues.push({ level: 'warn', cat: '字段缺失', title: `${c.name} 缺地区/地址`, detail: '缺归属地影响区域统计与导航' });
    const ponds = Array.isArray(c.ponds) ? c.ponds : (c.pond && c.pond.area ? [c.pond] : []);
    if (ponds.length === 0) issues.push({ level: 'info', cat: '流程缺口', title: `${c.name} 未建档塘口`, detail: '技术服务记录需挂在塘口下' });
  });

  // 2. 数值异常
  sales.forEach(s => {
    if (!s.total && Array.isArray(s.items)) {
      const sum = s.items.reduce((n, i) => n + (i.qty || 0) * (i.price || 0), 0);
      if (sum > 0) issues.push({ level: 'warn', cat: '数值异常', title: `${s.customerName || '售卖'} 金额与明细不符`, detail: `记录金额 ${s.total || 0}，明细合计 ${sum}` });
    }
  });

  // 3. 未收款逾期
  const today = new Date().toISOString().slice(0, 10);
  sales.forEach(s => {
    if (!s.paid && s.date && s.date < today) issues.push({ level: 'warn', cat: '流程缺口', title: `${s.customerName || '售卖'} 货款未收（${s.date}）`, detail: `待收 ¥${s.total || 0}，建议跟进` });
  });

  // 4. 送货待送逾期
  deliveries.forEach(d => {
    if (d.statusId === 'ds_todo' && d.date && d.date < today) issues.push({ level: 'danger', cat: '流程缺口', title: `${d.customerName || '送货'} 待送已逾期`, detail: `计划 ${d.date}，仍未送达` });
  });

  // 5. 服务未完成
  services.forEach(s => {
    if (s.statusId !== 'ss_done') issues.push({ level: 'info', cat: '流程缺口', title: `服务待跟进：${s.title || ''}`, detail: `${(s.at || '').slice(0, 16)} ${s.customerId ? '' : '（无客户）'}` });
  });

  // 6. 提醒字段
  reminders.forEach(r => {
    if (!r.at && !r.done) issues.push({ level: 'info', cat: '字段缺失', title: `提醒未设时间：${r.title || ''}`, detail: '无时间的提醒不会进入待办倒计时' });
  });

  return issues;
}

Page({
  data: { issues: [], counts: {}, filter: 'all', scanAt: '' },
  onShow() {
    const sid = wx.getStorageSync('fishcrm_session_uid');
    if (!sid || !app.globalData.sessionUser || app.globalData.sessionUser.id !== sid) { wx.reLaunch({ url: '/pages/login/login' }); return; }
    this.runScan();
  },
  async runScan() {
    // 直接从数据库表读取；表为空时按空数据质检，不再回退 app.globalData.state
    let dbState = null;
    try { dbState = await this.loadFromDB(); } catch (e) { dbState = null; }
    let state;
    if (dbState) {
      // 合并写入 globalData.state：保留未迁移字段（sales 等），供未迁移页面共享
      state = Object.assign({}, app.globalData.state || {}, dbState);
      app.globalData.state = state;
    } else {
      state = app.globalData.state || {};
    }

    const issues = scan(state);
    const counts = {
      all: issues.length,
      danger: issues.filter(i => i.level === 'danger').length,
      warn: issues.filter(i => i.level === 'warn').length,
      info: issues.filter(i => i.level === 'info').length,
    };
    const now = new Date();
    this.setData({ issues, counts, scanAt: `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}` });
  },
  // 从数据库表读取：customers / customer_ponds / deliveries / services / reminders
  // 地区字典（admin_regions）用于 region_code → region 映射
  async loadFromDB() {
    const [dbCustomers, dbPonds, dbDeliveries, dbServices, dbReminders, towns, villages] = await Promise.all([
      fetchTable('customers', 'cols=*&order=created_at.desc'),
      fetchTable('customer_ponds', 'cols=*&order=created_at.desc'),
      fetchTable('deliveries', 'cols=*&order=date.desc'),
      fetchTable('services', 'cols=*&order=date.desc'),
      fetchTable('reminders', 'cols=*&order=at.desc'),
      fetchTable('admin_regions', 'level=eq.4&cols=id,code,name,parent_id,sort_order&order=sort_order'),
      fetchTable('admin_regions', 'level=eq.5&cols=id,code,name,parent_id,sort_order&order=sort_order'),
    ]);

    // region_code → 地区信息
    const regionByCode = {};
    (towns || []).forEach(t => { regionByCode[t.code || String(t.id)] = { name: t.name, level: 4, parent_id: t.parent_id }; });
    (villages || []).forEach(v => { regionByCode[v.code || String(v.id)] = { name: v.name, level: 5, parent_id: v.parent_id }; });

    // customer_id → 塘口列表
    const pondsByCustomer = {};
    (dbPonds || []).forEach(p => {
      (pondsByCustomer[p.customer_id] = pondsByCustomer[p.customer_id] || []).push(p);
    });

    // customer_id → 客户名
    const custNameById = {};
    (dbCustomers || []).forEach(c => { custNameById[c.id] = c.name; });

    const customers = (dbCustomers || []).map(c => {
      const code = c.region_code;
      let region = {};
      if (code && regionByCode[code]) {
        const r = regionByCode[code];
        if (r.level === 5) {
          const town = (towns || []).find(t => t.id === r.parent_id);
          region = { town: town ? town.name : '', village: r.name };
        } else {
          region = { town: r.name, village: '' };
        }
      }
      const ponds = (pondsByCustomer[c.id] || []).map(p => ({
        id: p.id, name: p.name || '塘口', area: p.area,
      }));
      return { id: c.id, name: c.name || '客户', phone: c.phone, address: c.address, region, ponds };
    });

    const deliveries = (dbDeliveries || []).map(d => ({
      id: d.id, customerId: d.customer_id, customerName: custNameById[d.customer_id] || '',
      date: d.date || '', statusId: d.status_id || '',
    }));

    const services = (dbServices || []).map(s => ({
      id: s.id, customerId: s.customer_id, title: s.title || '', at: s.date || '',
      statusId: s.status_id || '', done: !!s.done,
    }));

    const reminders = (dbReminders || []).map(r => ({
      id: r.id, title: r.title || '', at: r.at || '', done: !!r.done, customerId: r.customer_id || '',
    }));

    return { customers, deliveries, services, reminders };
  },
  setFilter(e) { this.setData({ filter: e.currentTarget.dataset.f }); },
});
