const { ALGAE_DICT, ALGAE_GROUP_DESC } = require('../../utils/knowledge-dict.js');

const ORDER = ['硅藻门', '绿藻门', '隐藻门', '裸藻门', '甲藻门', '蓝藻门'];
const ECO_RANK = { '有益': 0, '警戒': 1, '危险': 2, '—': 3 };
const ECO_COLOR = { '有益': '#0f766e', '警戒': '#b06a1c', '危险': '#c0392b', '—': '#667' };
const GROUP_EMOJI = { '硅藻门': '🔬', '绿藻门': '🟢', '隐藻门': '🟤', '裸藻门': '🟡', '甲藻门': '🔴', '蓝藻门': '🔵' };

Page({
  noop() {},
  data: { groups: [], groupIdx: 0, detail: null, },
  onLoad() {
    const groups = ORDER.map(name => {
      const items = ALGAE_DICT.filter(a => a.group === name)
        .slice().sort((x, y) => (ECO_RANK[x.eco] - ECO_RANK[y.eco]) || (x.level - y.level))
        .map(a => ({ ...a, ecoColor: ECO_COLOR[a.eco] || '#667' }));
      const minEco = items.reduce((m, a) => Math.min(m, ECO_RANK[a.eco] === undefined ? 3 : ECO_RANK[a.eco]), 3);
      return { name, short: name.replace('门', ''), emoji: GROUP_EMOJI[name] || '🦠', items,
        ecoTag: ['有益', '警戒', '危险', '—'][minEco],
        desc: ALGAE_GROUP_DESC[name] || '' };
    }).filter(g => g.items.length);
    this.setData({ groups, total: ALGAE_DICT.length });
  },
  switchGroup(e) { this.setData({ groupIdx: Number(e.currentTarget.dataset.i), detail: null }); },
  openDetail(e) {
    const i = Number(e.currentTarget.dataset.i);
    const g = this.data.groups[this.data.groupIdx];
    this.setData({ detail: g.items[i] });
  },
  closeDetail() { this.setData({ detail: null }); },
});
