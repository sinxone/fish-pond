const app = getApp();

// L0 固定骨架（写死不可改）；L1-L5 可配置，点条目进对应编辑页。
const LAYERS = [
  {
    layer: 'L0', name: '数据结构骨架', editable: false,
    desc: '台账类型 / 数据源 / 结转结构，写死不可改（改了会断链）',
    items: [
      { name: '台账类型', desc: '水质/病害/养护/派工/巡塘/送货/售卖', url: '', fixed: true },
      { name: '经营链路', desc: '开单→送货→收款，数据结构固定', url: '', fixed: true },
    ],
  },
  {
    layer: 'L1', name: '业务字典', editable: true,
    desc: '细分字典与分类选项，改名联动覆盖所有引用点',
    items: [
      { name: '品牌厂家', desc: '品牌/厂家字典', url: '/pages/cfg-dict/cfg-dict?type=brand' },
      { name: '客户标签', desc: '重点/老客户/月结', url: '/pages/cfg-dict/cfg-dict?type=tag' },
      { name: '客户等级', desc: 'A重点/B普通/C潜在', url: '/pages/cfg-dict/cfg-dict?type=level' },
      { name: '客户类型', desc: '养殖户/经销商等', url: '/pages/cfg-dict/cfg-dict?type=custType' },
      { name: '产品分类', desc: '饲料/鱼苗/药品', url: '/pages/cfg-dict/cfg-dict?type=category' },
      { name: '提醒类别', desc: '巡塘/送货/服务/技术', url: '/pages/cfg-dict/cfg-dict?type=remindCat' },
      { name: '鱼塘操作类型', desc: '测水/改底/投喂等', url: '/pages/cfg-dict/cfg-dict?type=pondLog' },
      { name: '养殖品种', desc: '草鱼/鲢鱼/罗非鱼', url: '/pages/cfg-dict/cfg-dict?type=fishSpecies' },
      { name: '经营方式', desc: '自建/承包/合伙', url: '/pages/cfg-dict/cfg-dict?type=opMode' },
      { name: '养殖模式', desc: '精养/混养/套养', url: '/pages/cfg-dict/cfg-dict?type=farmMode' },
      { name: '水源类型', desc: '河水/井水/水库水', url: '/pages/cfg-dict/cfg-dict?type=waterSrc' },
      { name: '结算方式', desc: '现结/月结/赊账', url: '/pages/cfg-dict/cfg-dict?type=settleMethod' },
      { name: '代收事由', desc: '代收货款/运费', url: '/pages/cfg-dict/cfg-dict?type=collection' },
      { name: '台账细分字典', desc: '养护/巡塘细分', url: '/pages/cfg-dict/cfg-dict?type=subtypes' },
    ],
  },
  {
    layer: 'L2', name: '状态机', editable: true,
    desc: '送货/服务/收款/巡塘状态，勾选「完成」的状态不再计入待办',
    items: [
      { name: '状态管理', desc: '送货/服务/收款/代收结回/巡塘状态', url: '/pages/cfg-dict/cfg-dict?type=status' },
    ],
  },
  {
    layer: 'L3', name: '视图与看板', editable: true,
    desc: '看板显示项开关、提醒提前量',
    items: [
      { name: '提示与看板', desc: '看板显示项 / 提醒提前量', url: '/pages/cfg-remind/cfg-remind' },
      { name: '台账配置', desc: '页签显示顺序与显隐', url: '/pages/cfg-ledger/cfg-ledger' },
    ],
  },
  {
    layer: 'L4', name: '规则与判定', editable: true,
    desc: '风险判定、知识图鉴、数据质检',
    items: [
      { name: '风险规则字典', desc: '水质/环境/生物/巡塘风险', url: '/pages/cfg-risk/cfg-risk' },
      { name: '水质比色卡', desc: 'pH/氨氮/亚盐/总磷等', url: '/pages/cfg-atlas/cfg-atlas' },
      { name: '藻类图鉴', desc: '六门藻类分类', url: '/pages/cfg-algae/cfg-algae' },
      { name: '数据质检', desc: '扫描流程缺口/字段矛盾', url: '/pages/dq/dq' },
    ],
  },
  {
    layer: 'L5', name: '系统与数据', editable: true,
    desc: '账号权限、备份恢复、服务器接入',
    items: [
      { name: '管理员资料', desc: '账号/密码/页面信息', url: '/pages/cfg-admin/cfg-admin' },
      { name: '权限管理', desc: '员工账号/角色/权限', url: '/pages/users/users' },
      { name: '系统与数据', desc: '备份/恢复/运行模式', url: '/pages/cfg-system/cfg-system' },
      { name: '地区管理', desc: '省/市/县归属地', url: '/pages/cfg-region/cfg-region' },
    ],
  },
];

Page({
  data: { layers: LAYERS, keyword: '' },

  onLoad() {
    // 统计各层条目数，供 chips 显示
    const layers = LAYERS.map(l => ({ ...l, count: l.items.length }));
    this.setData({ layers });
  },

  onSearch(e) {
    const kw = (e.detail.value || '').trim().toLowerCase();
    const layers = LAYERS.map(l => {
      const items = l.items.filter(it =>
        !kw || (it.name + it.desc + l.layer + l.name).toLowerCase().indexOf(kw) >= 0);
      return { ...l, items, count: l.items.length };
    }).filter(l => l.items.length);
    this.setData({ layers, keyword: kw });
  },

  go(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) {
      wx.showToast({ title: 'L0 数据结构层固定不可改', icon: 'none' });
      return;
    }
    wx.navigateTo({ url });
  },
});
