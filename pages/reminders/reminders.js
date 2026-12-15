const app = getApp();
const { fetchTable, updateRow } = require('../../utils/state-store');
const { todayStr } = require('../../utils/common');

function parseDT(at) {
  if (!at) return null;
  const s = String(at).replace(/-/g, '/').replace('T', ' ');
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function itemsShort(items) {
  if (!Array.isArray(items) || !items.length) return '送货任务';
  return items.slice(0, 2).map(i => `${i.name}×${i.qty}`).join('、') + (items.length > 2 ? ' 等' : '');
}

// 数据质检（精简版，照 H5 scanDataQuality 核心规则）
function scanDataQuality(state) {
  const out = [];
  const push = (sev, dim, title, detail, ctx) => out.push(Object.assign({ sev, dim, title, detail, custId:'', custName:'', pondName:'', goHash:'#/dashboard' }, ctx || {}));
  const toNum = v => { const n = Number(v); return isNaN(n) ? null : n; };
  const dayDiff = (a, b) => {
    if (!a || !b) return null;
    const ta = Date.parse(String(a).slice(0,10)), tb = Date.parse(String(b).slice(0,10));
    if (isNaN(ta) || isNaN(tb)) return null;
    return Math.round((tb - ta) / 86400000);
  };
  const today = todayStr();
  const custOf = id => (state.customers || []).find(c => c.id === id);

  (state.customers || []).forEach(c => {
    const ponds = (Array.isArray(c.ponds) && c.ponds.length) ? c.ponds : (c.pond ? [c.pond] : []);
    ponds.forEach(p => {
      const base = { custId:c.id, custName:c.name, pondName:p.name || '塘口', goHash:'#/customer/' + c.id };
      const wL = Array.isArray(p.waterLogs) ? p.waterLogs : [];
      const dL = Array.isArray(p.diseaseLogs) ? p.diseaseLogs : [];
      const hL = Array.isArray(p.harvestLogs) ? p.harvestLogs : [];
      const settings = state.settings || {};
      const metricMap = {};
      (settings.waterMetrics || []).forEach(m => metricMap[m.id] = m);

      // 完整性：测水缺核心指标
      wL.forEach(w => {
        const core = ['ph','o2','nh3','no2'].filter(k => w[k] === '' || w[k] == null);
        if (core.length >= 2) push('mid','完整性','测水记录缺核心指标', `${w.date||''} 的记录缺少 ${core.map(k=>(metricMap[k]||{}).name||k).join('、')}，风险预判可能漏报`, base);
      });
      // 完整性：病害记了用药却未判别对象
      dL.forEach(d => {
        if (d.medicine && !d.type && !d.diagClass && !d.diagGroup) push('mid','完整性','病害记了用药却未判别对象', `${d.date||''} 填了用药但没选病/虫类别，无法追溯病因`, base);
        if ((d.type||d.diagClass) && !d.action) push('low','完整性','病害未记处置动作', `${d.date||''} 有判别但没记"做了什么动作"`, base);
      });
      // 合理性：水质指标超出物理范围
      wL.forEach(w => {
        ['ph','o2','nh3','no2'].forEach(k => {
          const v = toNum(w[k]), m = metricMap[k]; if (v == null || !m) return;
          if ((m.min!=null && v < m.min) || (m.max!=null && v > m.max)) push('high','合理性','水质指标超出物理范围', `${w.date||''} ${m.name||k} 填了 ${v}${m.unit||''}，应在 ${m.min}–${m.max} 之间`, base);
        });
      });
      // 时序性：休药期未满即出鱼
      hL.forEach(h => {
        if (!h.date) return;
        const meds = dL.filter(d => Number((d.med||{}).withdraw || 0) > 0 && d.date && dayDiff(d.date, h.date) >= 0);
        if (!meds.length) return;
        meds.sort((a,b)=> String(b.date).localeCompare(String(a.date)));
        const lastMed = meds[0], wd = Number(lastMed.med.withdraw);
        const gap = dayDiff(lastMed.date, h.date);
        if (gap != null && gap < wd) push('high','时序性','休药期未满即出鱼', `${h.date} 出鱼，但 ${lastMed.date} 用药「${lastMed.med.drugName||'—'}」休药期 ${wd} 天，实际仅隔 ${gap} 天。休药期内禁止出鱼上市`, base);
      });
      // 时序性：用药早于最近一次测水
      if (wL.length && dL.length) {
        const lastW = wL.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0];
        const lastD = dL.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0];
        const dd = dayDiff(lastW.date, lastD.date);
        if (dd != null && dd < 0) push('mid','时序性','用药早于最近一次测水', `最近测水 ${lastW.date}，最近病害处置 ${lastD.date}，通常应先测水找病因再用药`, base);
      }
    });
  });
  return out;
}

// 技术待办：测水超标 / 病害未闭环 / 休药期 / 巡塘待跟进 —— 从塘口台账投影
function techTodos(state) {
  const out = [];
  const customers = state.customers || [];
  const settings = state.settings || {};
  const metricMap = {};
  (settings.waterMetrics || []).forEach(m => metricMap[m.id] = m);
  customers.forEach(c => {
    const ponds = (Array.isArray(c.ponds) && c.ponds.length) ? c.ponds : (c.pond && Object.values(c.pond||{}).some(v=>v) ? [c.pond] : []);
    ponds.forEach(p => {
      const base = (c.name || '客户') + ' · ' + (p.name || '塘口');
      const ledger = Array.isArray(c.ledger) ? c.ledger : [];
      // ① 测水超标（用最近一条水质记录，level>=2 的指标）
      const waters = ledger.filter(l => l.type === 'water' && l.date).sort((a,b)=>b.date.localeCompare(a.date));
      if (waters.length) {
        const w = waters[0];
        const bad = [];
        ['ph','o2','nh3','no2'].forEach(k => {
          const v = w[k]; if (v == null || v === '') return;
          const n = Number(v); const m = metricMap[k] || {};
          let lv = 0;
          if (m.critLo != null && n < m.critLo) lv = 3;
          else if (m.critHi != null && n > m.critHi) lv = 3;
          else if (m.warnLo != null && n < m.warnLo) lv = 2;
          else if (m.warnHi != null && n > m.warnHi) lv = 2;
          if (lv >= 2) bad.push((m.name || k) + '=' + v);
        });
        if (bad.length) out.push({
          key: 't:'+c.id+':'+p.id+':water', kind:'tech', cat:'rc_patrol', catKind:'water',
          title: base+' 测水超标', sub: bad.join('、')+' 需关注', at: w.date,
          done:false, virtual:true, gotoPage:'customer', gotoId:c.id, label:'测水超标',
        });
      }
      // ② 病害未闭环（活跃治疗中）
      const diseases = ledger.filter(l => l.type === 'disease').sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
      if (diseases.length && !diseases[0].closed) {
        const dg = diseases[0];
        out.push({
          key:'t:'+c.id+':'+p.id+':disease', kind:'tech', cat:'rc_tech', catKind:'disease',
          title: base+' 病害待处理', sub: dg.name || dg.content || '病害治疗中，尚未闭环', at: dg.date || '',
          done:false, virtual:true, gotoPage:'customer', gotoId:c.id, label:'病害/休药期',
        });
      }
      // ③ 休药期未满
      const withdraws = diseases.filter(l => Number(l.withdraw) > 0 && l.date);
      withdraws.forEach(dg => {
        const left = Number(dg.withdraw) - Math.floor((Date.now() - new Date(dg.date).getTime()) / 86400000);
        if (left > 0) out.push({
          key:'t:'+c.id+':'+p.id+':withdraw:'+dg.id, kind:'tech', cat:'rc_tech', catKind:'disease',
          title: base+' 休药期内', sub: (dg.drug||'用药')+' 还需 '+left+' 天，禁止出鱼', at: dg.date,
          done:false, virtual:true, gotoPage:'customer', gotoId:c.id, label:'病害/休药期',
        });
      });
      // ④ 巡塘待跟进（异常/关注/待跟进，未闭环）
      const patrols = (state.patrols || []).filter(pt => pt.customerId === c.id && pt.status !== 'pt_done');
      patrols.forEach(pt => {
        const findings = Array.isArray(pt.findings) ? pt.findings.filter(f => f.severity === '异常' || f.severity === '关注') : [];
        if (findings.length) {
          out.push({
            key:'p:'+pt.id+':'+findings[0].id, kind:'patrol', cat:'rc_patrol', catKind:'patrol',
            title: base+' 巡塘发现（'+(findings[0].severity==='异常'?'异常':'关注')+'）',
            sub: String(findings[0].desc || findings[0].feed || findings[0].activity || '巡塘待跟进').slice(0,30),
            at: pt.date || '', done: pt.status === 'pt_do', gotoPage:'customer', gotoId:c.id, label:'巡塘',
          });
        }
      });
    });
  });
  // ⑤ 数据质检高危项（照 H5 techTodoReminders ⑤）
  const dqItems = (typeof scanDataQuality === 'function' ? scanDataQuality(state) : []).filter(q => q.sev === 'high');
  const seenDq = {};
  dqItems.forEach(q => {
    const k = 'dq:' + (q.custId || '') + ':' + q.title;
    if (seenDq[k]) return; seenDq[k] = 1;
    out.push({
      key:k, kind:'dq', cat:'rc_dq', catKind:'dq',
      title:(q.custName ? q.custName + ' · ' : '') + q.title, sub: q.detail || '', at: '',
      done:false, virtual:true, gotoPage:'dq', label:'数据质检',
    });
  });
  return out;
}

// 精简版塘口事实（照 H5 pondFacts，只算风险等级用于排序）
function pondFactsMini(p, state) {
  p = p || {};
  const settings = (state && state.settings) || {};
  const metricMap = {};
  (settings.waterMetrics || []).forEach(m => metricMap[m.id] = m);
  // 水质
  const waterLogs = Array.isArray(p.waterLogs) ? p.waterLogs : [];
  let waterLv = 0;
  if (waterLogs.length) {
    const w = waterLogs.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0];
    ['ph','o2','nh3','no2'].forEach(k => {
      const v = w[k]; if (v == null || v === '') return;
      const n = Number(v); const m = metricMap[k] || {};
      let lv = 0;
      if (m.critLo != null && n < m.critLo) lv = 3;
      else if (m.critHi != null && n > m.critHi) lv = 3;
      else if (m.warnLo != null && n < m.warnLo) lv = 2;
      else if (m.warnHi != null && n > m.warnHi) lv = 2;
      waterLv = Math.max(waterLv, lv);
    });
  }
  // 病害
  const diseaseLogs = Array.isArray(p.diseaseLogs) ? p.diseaseLogs : [];
  const activeDis = diseaseLogs.filter(l => !l.closed);
  let diseaseLv = activeDis.length ? 2 : 0;
  // 休药期
  let withdrawLv = 0;
  activeDis.forEach(l => {
    const w = Number(l.withdraw || 0);
    if (w > 0 && l.date) {
      const left = w - Math.floor((Date.now() - new Date(l.date).getTime()) / 86400000);
      if (left > 0) withdrawLv = 3;
    }
  });
  // 巡塘
  const patrolLv = 0; // 巡塘风险在 techTodos 里单独处理
  const level = Math.max(waterLv, diseaseLv, withdrawLv, patrolLv);
  return { risk: { level }, water: { level: waterLv }, disease: { status: activeDis.length ? 'treating' : 'none' }, withdraw: { active: withdrawLv > 0 } };
}

function allReminders(state) {
  const out = [];
  const custName = id => ((state.customers||[]).find(c=>c.id===id)||{}).name || '客户';
  const deliveryDone = s => s === 'ds_done';
  const serviceDone = s => s === 'ss_done';
  // 送货
  (state.deliveries||[]).forEach(d => out.push({
    key:'d:'+d.id, kind:'delivery', cat:'rc_delivery', id:d.id,
    title:(d.customerName||custName(d.customerId))+' · '+itemsShort(d.items),
    sub:d.address||'', at:(d.date||'')+' '+(d.time||'09:00'),
    done:deliveryDone(d.statusId), statusId:d.statusId, customerId:d.customerId,
    statusName:((state.settings||{}).deliveryStatuses||[]).find(s=>s.id===d.statusId)?.name||'',
  }));
  // 派工单
  (state.services||[]).forEach(s => out.push({
    key:'s:'+s.id, kind:'service', cat:'rc_service', id:s.id,
    title:s.title||'服务进度', sub:custName(s.customerId), at:s.at||'',
    done:serviceDone(s.statusId), statusId:s.statusId, customerId:s.customerId,
    svcType:s.svcType||'',
  }));
  // 手动提醒
  (state.reminders||[]).forEach(r => out.push({
    key:'r:'+r.id, kind:'important', cat:'rc_tech', id:r.id,
    title:r.title, sub:r.note||custName(r.customerId), at:r.at||'', done:!!r.done,
    customerId:r.customerId, catId:r.catId||'', editable:true,
  }));
  // 备忘录（带日期的）
  (state.memos||[]).forEach(m => {
    if (m.at) out.push({
      key:'m:'+m.id, kind:'memo', cat:'rc_tech', id:m.id,
      title:m.content, sub:'备忘录', at:m.at, done:!!m.done, customerId:m.customerId||'', editable:true,
    });
  });
  // 技术待办投影
  techTodos(state).forEach(x => out.push(x));
  // 排序：照 H5 allReminders —— 未完成在前 → 服务进度按塘口风险优先级 → 时间
  out.forEach(o => o.dt = parseDT(o.at));
  // 服务进度风险优先级（塘口风险高的排前）
  const svcRiskRank = o => {
    if (o.kind !== 'service' || !o.customerId) return 0;
    const c = (state.customers||[]).find(c => c.id === o.customerId);
    if (!c) return 0;
    const ponds = (Array.isArray(c.ponds) && c.ponds.length) ? c.ponds : (c.pond ? [c.pond] : []);
    let maxLv = 0;
    ponds.forEach(p => {
      const f = pondFactsMini(p, state);
      if (f.risk.level > maxLv) maxLv = f.risk.level;
    });
    return maxLv;
  };
  out.sort((a,b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const ra = svcRiskRank(a), rb = svcRiskRank(b);
    if (ra !== rb) return rb - ra;
    return (a.dt ? a.dt.getTime() : 9e15) - (b.dt ? b.dt.getTime() : 9e15);
  });
  return out;
}

Page({
  data: {
    loading: true, state: null, filter: 'all', allCount: 0, catChips: [],
    techList: [], bizList: [], impList: [],
  },

  async onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 3 });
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

  // 从数据库表加载数据：
  // reminders / memos / deliveries / services / customers / customer_ponds /
  // water_logs / disease_logs / patrols / status_machines / water_metrics
  // 技术待办投影的塘口台账来自 water_logs / disease_logs / patrols 表（替代旧 customers.ponds.waterLogs）
  async loadStateFromDB() {
    const [dbReminders, dbMemos, dbDeliveries, dbServices, dbCustomers, dbPonds,
      waterLogs, diseaseLogs, dbPatrols, dbWaterMetrics,
      dbDeliveryStatuses, dbServiceStatuses] = await Promise.all([
      fetchTable('reminders', 'cols=*&order=at.desc'),
      fetchTable('memos', 'cols=*&order=at.desc'),
      fetchTable('deliveries', 'cols=*&order=date.desc'),
      fetchTable('services', 'cols=*&order=date.desc'),
      fetchTable('customers', 'cols=*&order=created_at.desc'),
      fetchTable('customer_ponds', 'cols=*&order=created_at.desc'),
      fetchTable('water_logs', 'cols=*&order=date.desc'),
      fetchTable('disease_logs', 'cols=*&order=date.desc'),
      fetchTable('patrols', 'cols=*&order=date.desc'),
      fetchTable('water_metrics', 'cols=*&order=sort_order'),
      fetchTable('status_machines', 'group_name=eq.delivery&cols=code,name,color,done&order=sort_order'),
      fetchTable('status_machines', 'group_name=eq.service&cols=code,name,color,done&order=sort_order'),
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
      medicine: d.med_name || d.drug || '',
      med: { withdraw: Number(d.withdraw || 0), drugName: d.drug || d.med_name || '' },
      drug: d.drug || d.med_name || '',
      withdraw: Number(d.withdraw || 0),
      closed: !!d.closed,
      action: d.content || '',
    });

    const customers = (dbCustomers || []).map(c => {
      const ponds = (pondsByCustomer[c.id] || []).map(p => ({
        id: p.id, name: p.name || '塘口',
        waterLogs: (waterByPond[p.id] || []).map(w => ({
          id: w.id, date: w.date || '', ph: w.ph, o2: w.o2, nh3: w.nh3, no2: w.no2,
          temp: w.temp, transparency: w.transparency, note: w.note,
        })),
        diseaseLogs: (diseaseByPond[p.id] || []).map(mapDiseaseLog),
        harvestLogs: [], // 尚无出鱼记录表，该质检项暂不触发
      }));
      // 技术待办投影用的客户级台账（water / disease，来自 water_logs / disease_logs 表）
      const ledger = [];
      (waterLogs || []).filter(w => w.customer_id === c.id).forEach(w => ledger.push({
        id: w.id, type: 'water', date: w.date || '', ph: w.ph, o2: w.o2, nh3: w.nh3, no2: w.no2,
      }));
      (diseaseLogs || []).filter(d => d.customer_id === c.id).forEach(d => ledger.push(mapDiseaseLog(d)));
      return { id: c.id, name: c.name || '客户', ponds, ledger };
    });

    const findingsByPatrol = {};
    (dbPatrolFindings || []).forEach(f => {
      (findingsByPatrol[f.patrol_id] = findingsByPatrol[f.patrol_id] || []).push({
        id: f.id, severity: f.severity || '', desc: f.description || '',
        feed: f.feed || '', activity: f.content || '',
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
      statusId: s.status_id || '', svcType: s.work_type || '',
    }));

    const reminders = (dbReminders || []).map(r => ({
      id: r.id, title: r.title || '', note: r.note || '', at: r.at || '',
      done: !!r.done, customerId: r.customer_id || '', catId: '',
    }));

    const memos = (dbMemos || []).map(m => ({
      id: m.id, content: m.content || '', at: m.at || '', done: !!m.done, customerId: m.customer_id || '',
    }));

    const settings = {
      waterMetrics: (dbWaterMetrics || []).map(m => ({
        id: m.metric_id, name: m.name, unit: m.unit || '',
        min: m.min, max: m.max, critLo: m.crit_lo, critHi: m.crit_hi, warnLo: m.warn_lo, warnHi: m.warn_hi,
      })),
      deliveryStatuses: (dbDeliveryStatuses || []).map(s => ({ id: s.code, name: s.name, done: !!s.done, color: s.color })),
      serviceStatuses: (dbServiceStatuses || []).map(s => ({ id: s.code, name: s.name, done: !!s.done, color: s.color })),
    };

    return { customers, reminders, memos, deliveries, services, patrols, settings };
  },

  async refresh(silent) {
    if (!silent) this.setData({ loading: true });
    try {
      // 优先从数据库表读取；表为空也直接使用数据库结果（不再回退旧 app_state 表）
      let state = null;
      try { state = await this.loadStateFromDB(); } catch (e) { state = null; }
      if (!state) {
        state = app.globalData.state || (await app.loadState());
      }
      if (!state) { this.setData({ loading: false }); return; }
      // 合并写入 globalData.state：保留旧字段（sales 等），更新已迁移字段，供未迁移页面共享
      app.globalData.state = Object.assign({}, app.globalData.state || {}, state);

      const all = allReminders(state);
      const now = Date.now();
      all.forEach(r => {
        r.over = !r.done && r.dt && r.dt.getTime() < now;
        r.timeText = r.at ? String(r.at).slice(5, 16) : '';
      });

      // 分类 chip：全部 + 各类别（有数量的）
      const catNames = { rc_patrol:'巡塘待跟进', rc_delivery:'送货进度', rc_service:'服务进度', rc_tech:'技术待办', rc_dq:'数据质检' };
      const catChips = [{ id:'all', name:'全部', n: all.filter(r=>!r.done).length }]
        .concat(Object.keys(catNames).map(id => ({ id, name:catNames[id], n: all.filter(r=>r.cat===id && !r.done).length })))
        .filter(c => c.n > 0);

      // 三组
      const tech = all.filter(r => ['tech','patrol'].includes(r.kind));
      const biz = all.filter(r => r.kind === 'service' || r.kind === 'delivery');
      const imp = all.filter(r => r.kind === 'important' || r.kind === 'memo');
      const f = this.data.filter;
      const byFilter = list => f === 'all' ? list : list.filter(r => r.cat === f);

      this.setData({
        loading:false, state, allCount: all.filter(r=>!r.done).length, catChips,
        techList: byFilter(tech), bizList: byFilter(biz), impList: byFilter(imp),
      });
    } catch (e) {
      console.error('reminders refresh error:', e);
      this.setData({ loading: false, techList: [], bizList: [], impList: [], allCount: 0, catChips: [] });
      wx.showToast({ title: '加载失败，请检查网络或重新登录', icon: 'none', duration: 3000 });
    }
  },

  switchFilter(e) { this.setData({ filter: e.currentTarget.dataset.f }); this.refresh(); },

  // 开启提醒通知（引导到小程序设置页打开通知开关）
  enableNotify() {
    wx.openSetting({
      success: (res) => {
        if (res.authSetting && res.authSetting['scope.notification']) {
          wx.showToast({ title: '通知已开启', icon: 'success' });
        } else {
          wx.showToast({ title: '请在设置中打开通知开关', icon: 'none' });
        }
      },
      fail: () => { wx.showToast({ title: '无法打开设置页', icon: 'none' }); },
    });
  },

  openForm(e) {
    const id = e && e.currentTarget && e.currentTarget.dataset.id;
    const url = id ? '/pages/reminder-form/reminder-form?id=' + id : '/pages/reminder-add/reminder-add';
    this._skipNextRefresh = true; // 返回时静默刷新数据，不闪 loading
    wx.navigateTo({ url });
  },

  async toggleDone(e) {
    const { kind, id } = e.currentTarget.dataset;
    const state = app.globalData.state || {};
    let ok = false;
    if (kind === 'important') {
      const r = (state.reminders || []).find(x => x.id === id);
      if (r) ok = await updateRow('reminders', { id }, { done: !r.done });
    } else if (kind === 'memo') {
      const m = (state.memos || []).find(x => x.id === id);
      if (m) ok = await updateRow('memos', { id }, { done: !m.done });
    } else if (kind === 'delivery') {
      const st = (state.settings || {}).deliveryStatuses || [];
      const doneId = (st.find(s => s.done) || {}).id || 'ds_done';
      const d = (state.deliveries || []).find(x => x.id === id);
      if (d) ok = await updateRow('deliveries', { id }, { status_id: d.statusId === doneId ? 'ds_todo' : doneId });
    } else if (kind === 'service') {
      const st = (state.settings || {}).serviceStatuses || [];
      const doneId = (st.find(s => s.done) || {}).id || 'ss_done';
      const s = (state.services || []).find(x => x.id === id);
      if (s) ok = await updateRow('services', { id }, { status_id: s.statusId === doneId ? 'ss_todo' : doneId });
    }
    if (!ok) { wx.showToast({ title: '操作失败', icon: 'none' }); return; }
    await this.refresh();
  },

  goDetail(e) {
    const { page, id } = e.currentTarget.dataset;
    if (page === 'customer') wx.navigateTo({ url:'/pages/customer-detail/customer-detail?id='+id });
    else if (page === 'delivery') wx.navigateTo({ url:'/pages/deliveries/deliveries' });
    else if (page === 'service') wx.navigateTo({ url:'/pages/services/services' });
  },
});
