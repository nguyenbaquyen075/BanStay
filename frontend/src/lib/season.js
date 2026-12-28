export const seasons = { xuan: 'Mùa xuân', ha: 'Mùa hạ', thu: 'Mùa thu', dong: 'Mùa đông' };
// Lấy lựa chọn hợp lệ đầu tiên; không có (hoặc là 'auto') thì theo tháng.
export function seasonOf(month, ...chosen) {
  return chosen.find(value => Object.hasOwn(seasons, value ?? ''))
    ?? Object.keys(seasons)[month <= 3 ? 0 : month <= 8 ? 1 : month <= 10 ? 2 : 3];
}
