// 台账表单共享逻辑：ledger.js 和 ledger-form.js 共用

function todayStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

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

function waterMetricFields(settings) {
  return ((settings || {}).waterMetrics || [])
    .filter(m => m.enabled !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map(m => ({ k: m.id, label: m.name + (m.unit ? '（' + m.unit + '）' : ''), type: 'digit', ph: m.tip || m.basis || '' }));
}

// 解析 schema：注入 settings 字典型枚举选项 + 测水动态指标
function resolveSchema(kind, settings) {
  const schema = JSON.parse(JSON.stringify(FORM_SCHEMAS[kind]));
  if (!schema) return null;
  schema.fields.forEach(f => {
    if (typeof f.options === 'string' && f.options !== 'fishSpecies') {
      const dict = (settings || {})[f.options] || [];
      f._optNames = dict.map(x => typeof x === 'string' ? x : (x.name || ''));
      f._optIds = dict.map(x => typeof x === 'string' ? x : (x.id || ''));
    }
  });
  if (kind === 'water') {
    schema.fields = [
      { k: 'customerId', label: '客户 *', type: 'customer' },
      { k: 'pondId', label: '塘口', type: 'pond', showIf: 'customerId' },
      { k: 'period', label: '测水时段', type: 'enum', options: ['未指定', '早晨', '中午', '傍晚/夜间'] },
      ...waterMetricFields(settings),
      { k: 'note', label: '水色 / 备注', type: 'text', ph: '如：茶褐色、清爽 / 偏瘦' },
      { k: 'date', label: '检测日期', type: 'date' },
    ];
    schema.fields.forEach(f => {
      if (typeof f.options === 'string' && f.options !== 'fishSpecies') {
        const dict = (settings || {})[f.options] || [];
        f._optNames = dict.map(x => typeof x === 'string' ? x : (x.name || ''));
        f._optIds = dict.map(x => typeof x === 'string' ? x : (x.id || ''));
      }
    });
  }
  return schema;
}

module.exports = { resolveSchema, todayStr };
