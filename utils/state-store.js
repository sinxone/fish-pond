const API_URL = 'https://fish-pond-production.up.railway.app/rest/v1';
const API_KEY = 'fish-pond-2026';

// 内存缓存
const _cache = {};
const _cacheKeys = new Map();

function _cacheKey(table, filter, select) {
  return table + '|' + (filter || '') + '|' + (select || '');
}

function _cacheGet(table, filter, select) {
  const key = _cacheKey(table, filter, select);
  const entry = _cache[key];
  if (entry && Date.now() - entry.t < 30000) return entry.data;
  return null;
}

function _cacheSet(table, filter, select, data) {
  const key = _cacheKey(table, filter, select);
  _cache[key] = { data, t: Date.now() };
  if (!_cacheKeys.has(table)) _cacheKeys.set(table, new Set());
  _cacheKeys.get(table).add(key);
}

function invalidateTable(table) {
  const keys = _cacheKeys.get(table);
  if (keys) {
    keys.forEach(k => { delete _cache[k]; });
    keys.clear();
  }
}

function invalidateAll() {
  Object.keys(_cache).forEach(k => { delete _cache[k]; });
  _cacheKeys.clear();
}

function apiRequest(method, path, body) {
  return new Promise(resolve => {
    wx.request({
      url: API_URL + path,
      method,
      data: body,
      header: {
        'apikey': API_KEY,
        'Authorization': 'Bearer ' + API_KEY,
        'Content-Type': 'application/json',
      },
      success: res => resolve(res),
      fail: err => resolve({ statusCode: 0, data: null, errMsg: (err && err.errMsg) || 'request fail' }),
    });
  });
}

async function fetchAdminRegions() {
  const cached = _cacheGet('admin_regions', 'all', 'cols=*&order=level,sort_order');
  if (cached) return cached;
  try {
    const res = await apiRequest('GET', '/admin_regions?cols=*&order=level,sort_order');
    if (res.statusCode === 200 && Array.isArray(res.data)) {
      _cacheSet('admin_regions', 'all', 'cols=*&order=level,sort_order', res.data);
      return res.data;
    }
  } catch (e) {}
  return [];
}

async function insertAdminRegion(record) {
  try {
    const res = await apiRequest('POST', '/admin_regions', record);
    if (res.statusCode >= 200 && res.statusCode < 300) invalidateTable('admin_regions');
    return res.statusCode >= 200 && res.statusCode < 300;
  } catch (e) { return false; }
}

async function deleteAdminRegion(code) {
  try {
    const res = await apiRequest('DELETE', '/admin_regions?code=eq.' + code);
    if (res.statusCode >= 200 && res.statusCode < 300) invalidateTable('admin_regions');
    return res.statusCode >= 200 && res.statusCode < 300;
  } catch (e) { return false; }
}

async function fetchTable(table, filter, select) {
  const cached = _cacheGet(table, filter, select);
  if (cached) return cached;
  try {
    const sel = (select && select !== 'cols=*') ? select : '';
    const qs = sel ? (filter ? sel + '&' + filter : sel) : (filter || '');
    const res = await apiRequest('GET', '/' + table + '?' + qs);
    if (res.statusCode === 200 && Array.isArray(res.data)) {
      _cacheSet(table, filter, select, res.data);
      return res.data;
    }
  } catch (e) {}
  return [];
}

async function insertRow(table, record) {
  try {
    const res = await apiRequest('POST', '/' + table, record);
    if (res.statusCode >= 200 && res.statusCode < 300) {
      invalidateTable(table);
      const loc = (res.header && (res.header.Location || res.header.location)) || '';
      const m = loc.match(/id=eq\.(\d+)/);
      const id = m ? Number(m[1]) : null;
      return (id && id > 0) ? id : true;
    }
  } catch (e) {}
  return false;
}

async function updateRow(table, where, patch) {
  try {
    const conds = Object.keys(where).map(k => k + '=eq.' + where[k]).join('&');
    const res = await apiRequest('PATCH', '/' + table + '?' + conds, patch);
    if (res.statusCode >= 200 && res.statusCode < 300) invalidateTable(table);
    return res.statusCode >= 200 && res.statusCode < 300;
  } catch (e) { return false; }
}

async function deleteRow(table, where) {
  try {
    const conds = Object.keys(where).map(k => k + '=eq.' + where[k]).join('&');
    const res = await apiRequest('DELETE', '/' + table + '?' + conds);
    if (res.statusCode >= 200 && res.statusCode < 300) invalidateTable(table);
    return res.statusCode >= 200 && res.statusCode < 300;
  } catch (e) { return false; }
}

module.exports = {
  fetchAdminRegions, insertAdminRegion, deleteAdminRegion,
  fetchTable, insertRow, updateRow, deleteRow,
  invalidateTable, invalidateAll,
};
