const { COLOR_CARD_DATA } = require('../../utils/knowledge-dict.js');

// 比色卡：点色块出读数与处置建议
function textColor(hex) {
  if (!hex || hex[0] !== '#') return '#fff';
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#222' : '#fff';
}

Page({
  data: { cards: [], picked: {}, },
  onLoad() {
    const cards = Object.keys(COLOR_CARD_DATA).map(k => {
      const d = COLOR_CARD_DATA[k];
      return {
        key: k, name: d.name, unit: d.unit || '', reagent: d.reagent || '', note: d.note || '',
        steps: (d.steps || []).map(s => ({ ...s, txt: textColor(s.color) })),
      };
    });
    this.setData({ cards });
  },
  pick(e) {
    const k = e.currentTarget.dataset.k, i = Number(e.currentTarget.dataset.i);
    const d = COLOR_CARD_DATA[k], s = d.steps[i];
    let lvl;
    if (d.dir === 'both') {
      lvl = (s.v < d.safe[0] || s.v > d.safe[1]) ? ((s.v < d.warn[0] || s.v > d.warn[1]) ? 'danger' : 'warn') : 'safe';
    } else {
      lvl = s.v >= d.warn[1] ? 'danger' : s.v >= d.warn[0] ? 'warn' : 'safe';
    }
    const lvTxt = { safe: '✓ 正常', warn: '⚠ 警戒', danger: '⛔ 危险' }[lvl];
    const lvColor = { safe: '#0f766e', warn: '#b45309', danger: '#b91c1c' }[lvl];
    this.setData({ ['picked.' + k]: { value: s.v, label: s.label, unit: d.unit || '', lvTxt, lvColor, advice: s.advice || '' } });
  },
});
