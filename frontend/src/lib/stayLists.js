// Chỉ lưu slug. Giá, đánh giá và tình trạng công khai luôn lấy lại từ danh mục.
export const compareKey = 'banstay.compare';
const recentKey = userId => 'banstay.recent.' + (userId ?? 'anonymous');
function read(key, limit) {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(list)) {
      return [...new Set(list.filter(s => typeof s === 'string' && /^[a-z0-9-]+$/.test(s)))].slice(0, limit);
    }
  } catch { /* Vẫn cho phép tìm homestay khi không thể đọc bộ nhớ. */ }
  return [];
}

export const comparison = () => read(compareKey, 3);
export function toggleComparison(slugs, slug) {
  if (slugs.includes(slug)) return slugs.filter(s => s !== slug);
  if (slugs.length >= 3) throw new Error('Chỉ so sánh tối đa 3 homestay. Hãy bỏ một lựa chọn trước.');
  return [...slugs, slug];
}
export const recentlyViewed = userId => read(recentKey(userId), 12);
export function recordVisit(userId, slug) {
  const next = [slug, ...recentlyViewed(userId).filter(s => s !== slug)].slice(0, 12);
  localStorage.setItem(recentKey(userId), JSON.stringify(next));
}
export const clearVisits = userId => localStorage.removeItem(recentKey(userId));
