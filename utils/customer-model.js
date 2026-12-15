// DB profile（JSONB 字符串）→ 速览备注文本
function profileToText(v) {
  if (!v) return '';
  if (typeof v === 'string') {
    try { return JSON.parse(v).noteTop || ''; } catch (e) { return v; }
  }
  if (typeof v === 'object') return v.noteTop || '';
  return '';
}

module.exports = { profileToText };
