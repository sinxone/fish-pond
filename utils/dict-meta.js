// 配置子页字典元数据：type -> 页面配置
// kind: 'str'（字符串数组）| 'obj'（{id,name,color}）| 'status'（{id,name,color,done}）
// 每个 type 对应 settings 里的一个字段，通用字典编辑器据此渲染与保存。

const DICTS = {
  brand:      { title: '品牌厂家', key: 'brands', kind: 'obj', desc: '品牌 / 厂家字典，产品统一引用', color: true },
  tag:        { title: '客户标签', key: 'customerTags', kind: 'obj', desc: '标签库：重点客户、老客户、月结等', color: true },
  level:      { title: '客户等级', key: 'customerLevels', kind: 'str', desc: 'A-重点 / B-普通 / C-潜在' },
  custType:   { title: '客户类型', key: 'customerTypes', kind: 'str', desc: '养殖户 / 经销商 / 零售商等' },
  category:   { title: '产品分类', key: 'productCategories', kind: 'obj', desc: '饲料 / 鱼苗 / 药品 / 渔需物资', color: true },
  remindCat:  { title: '提醒类别', key: 'reminderCategories', kind: 'obj', desc: '巡塘 / 送货 / 服务 / 技术 / 体检', color: true },
  pondLog:    { title: '鱼塘操作类型', key: 'pondLogTypes', kind: 'str', desc: '测水 / 改底 / 清塘 / 消毒 / 投喂等' },
  fishSpecies:{ title: '养殖品种', key: 'fishSpecies', kind: 'obj', desc: '草鱼 / 鲢鱼 / 罗非鱼等品种字典', color: false },
  opMode:     { title: '经营方式', key: 'opModes', kind: 'str', desc: '自建 / 承包 / 合伙 / 合作社代养' },
  farmMode:   { title: '养殖模式', key: 'farmModes', kind: 'str', desc: '精养 / 混养 / 套养 / 生态养殖' },
  waterSrc:   { title: '水源类型', key: 'waterSrcs', kind: 'str', desc: '河水 / 井水 / 水库水 / 自来水' },
  settleMethod:{ title: '结算方式', key: 'settleMethods', kind: 'str', desc: '现结 / 月结 / 赊账 / 预付款' },
  collection: { title: '代收事由', key: 'collectionReasons', kind: 'str', desc: '代收货款 / 代收运费 / 服务费' },
  trigger:    { title: '触发原因', key: 'triggerReasons', kind: 'str', desc: '巡塘发现 / 主动服务 / 病害等触发口径' },
  taboo:      { title: '配伍禁忌', key: 'tabooRules', kind: 'str', desc: '药物 / 饲料配伍禁忌规则' },
  medication: { title: '用药规范', key: 'medicationSpec', kind: 'str', desc: '常见用药剂量与规范' },
  patrolIssue:{ title: '巡塘问题类型', key: 'patrolIssueTypes', kind: 'obj', desc: '水质 / 病害 / 设备等问题分类', color: false },
  originGroup:{ title: '溯源分组', key: 'originGroups', kind: 'obj', desc: '数据来源分组', color: false },
  actions:    { title: '快捷操作', key: 'actions', kind: 'obj', desc: '常用快捷操作字典', color: false },
  // 状态类（多组共用一页，用 group 参数区分）
  status:     { title: '状态管理', key: 'STATUS_GROUP', kind: 'status', desc: '送货 / 服务 / 收款 / 结回 / 巡塘状态' },
};

// 业务流程：按水产养殖客户/技术服务通用链路设计，用「→」分隔，配置页渲染为可视化步骤条。
// delivery 与 payment 原为同一条「送货→售卖→收款」（复制错误），已按各自业务重新设计。
const STATUS_GROUPS = {
  delivery: {
    title: '送货状态', key: 'deliveryStatuses',
    flow: '开单 → 备货 → 在途 → 送达签收',
    desc: '货源从仓库送到客户塘口的流转。待送/在途计入待办，勾选「完成」（送达签收）后闭环，不再提醒。',
  },
  service: {
    title: '服务进度状态', key: 'serviceStatuses',
    flow: '派工 → 上门服务 → 回访 → 闭环',
    desc: '技术派工与上门服务的处理进度。派工后生成待办，完成后回访确认，勾选「完成」后不再提醒。',
  },
  payment: {
    title: '收款状态', key: 'paymentStatuses',
    flow: '开单 → 对账 → 收款 → 结清',
    desc: '售卖货款的收款进度。未收的订单进入待收款，勾选「完成」（已结清）后从待收中移除。',
  },
  settle: {
    title: '代收结回状态', key: 'settleStatuses',
    flow: '代收登记 → 上交 → 结回 → 归档',
    desc: '替客户代收货款/运费后的结回流程。登记后待结回，勾选「完成」（已归档）后闭环。',
  },
  patrol: {
    title: '巡塘跟进状态', key: 'patrolStatuses',
    flow: '巡塘 → 发现问题 → 处理 → 复查闭环',
    desc: '巡塘发现的跟进处理。发现问题后生成待办，处理并复查后勾选「完成」闭环。',
  },
};

// 台账流程：settings.ledgerSubTypes 是 { water:[], disease:[], maint:[], service:[], patrol:[] }
const SUBTYPE_GROUPS = {
  water: { title: '水质细分', key: 'water' },
  disease:{ title: '病害细分', key: 'disease' },
  maint: { title: '养护细分', key: 'maint' },
  service:{ title: '服务细分', key: 'service' },
  patrol: { title: '巡塘细分', key: 'patrol' },
};

// 色标映射
const COLORS = {
  red: { bg: '#fdecea', fg: '#c0392b', name: '红' },
  blue:{ bg: '#e8f1fb', fg: '#2874a6', name: '蓝' },
  green:{bg: '#e8f6ef', fg: '#0f766e', name: '绿' },
  warn:{ bg: '#fdf3e2', fg: '#b06a1c', name: '橙' },
  gray:{ bg: '#eef1f0', fg: '#667', name: '灰' },
  ok:  { bg: '#e8f6ef', fg: '#0f766e', name: '绿' },
};

module.exports = { DICTS, STATUS_GROUPS, SUBTYPE_GROUPS, COLORS };
