/**
 * 获取商品副标题，保证各商品卡片使用同一展示规则。
 */
export function createProductSubtitle(item = {}) {
  return item.subtitle ? String(item.subtitle).trim() : ''
}
