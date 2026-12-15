// 表单未保存提示工具：所有页面共用
// 用法：
//   打开表单时：page._formOriginal = JSON.stringify(form)
//   关闭表单时：require('../../utils/form-guard').confirmDiscard(page, form, original, isEdit)
// 逻辑判定：
//   - 新增表单：只要填了任意内容 → 提示「内容尚未保存，确定放弃？」
//   - 编辑表单：只要与原始内容有差异 → 提示「修改尚未保存，确定放弃？」
//   - 无差异：直接关闭，不打扰

function isDirty(form, original) {
  if (!form || !original) return false;
  try {
    const cur = JSON.stringify(form);
    return cur !== original;
  } catch (e) {
    return false;
  }
}

// 返回 Promise<boolean>：true = 确认放弃，false = 继续编辑
function confirmDiscard(page, form, original, isEdit) {
  if (!isDirty(form, original)) return Promise.resolve(true);
  const content = isEdit ? '修改尚未保存，确定放弃修改？' : '新增内容尚未保存，确定放弃？';
  return new Promise(resolve => {
    wx.showModal({
      title: '未保存',
      content,
      confirmText: '放弃',
      cancelText: '继续编辑',
      success: (r) => resolve(!!r.confirm),
    });
  });
}

module.exports = { isDirty, confirmDiscard };
