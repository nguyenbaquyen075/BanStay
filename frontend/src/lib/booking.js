import { stayLimitError, todayVN } from '../../../backend/src/stay.js';

export { MAX_ADVANCE_DAYS, MAX_NIGHTS, stayLimitError, todayVN } from '../../../backend/src/stay.js';
export const statuses = {
  pending: 'Chờ xử lý', accepted: 'Đã chấp nhận', rejected: 'Bị từ chối', cancelled: 'Đã huỷ',
};
// Yêu cầu đã nhận chỉ huỷ được trước ngày nhận phòng.
export const canCancel = (status, checkIn, today = todayVN()) =>
  status === 'pending' || (status === 'accepted' && !(checkIn <= today));

const day = 86400000;
export const displayDate = iso => iso.split('-').reverse().join('/');
export const displayTime = iso => new Date(iso).toLocaleString('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export function isDate(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}

export function shiftDate(iso, days) {
  if (!isDate(iso)) return '';
  const date = new Date(Date.parse(iso) + days * day).toISOString().slice(0, 10);
  return isDate(date) ? date : '';
}

export function dateError({ checkIn, checkOut }, today = todayVN()) {
  if (!isDate(checkIn) || checkIn < today || checkIn >= '9999-12-31')
    return 'Chọn ngày nhận phòng hợp lệ từ ' + displayDate(today) + '.';
  if (!isDate(checkOut) || checkOut <= checkIn) return 'Ngày trả phòng phải sau ngày nhận phòng.';
}

export function searchError(filters) {
  if (filters.instantBook != null && !['true', 'false'].includes(String(filters.instantBook)))
    return 'Bộ lọc instantBook không hợp lệ.';
  const { checkIn, checkOut, minPrice, maxPrice, guests } = filters;
  const invalid = v => v != null && v !== '' && (!/^\d+$/.test(v) || !Number.isSafeInteger(+v));
  if (invalid(guests) || (guests != null && +guests < 1)) return 'Số khách phải là số nguyên dương.';
  if ([minPrice, maxPrice].some(invalid) ||
      (maxPrice != null && maxPrice !== '' && +(minPrice || 0) > +maxPrice))
    return 'Khoảng giá không hợp lệ. Hãy kiểm tra mức giá thấp nhất và cao nhất.';
  if (checkIn || checkOut) return dateError(filters);
}

export function soldOut(room, { checkIn, checkOut }) {
  return room.quantity < 1 || room.available === 0 || !!room.unavailable?.some(([start, end]) => start < checkOut && end > checkIn);
}

export function matchRooms(homes, rooms, filters) {
  const { guests = 2, minPrice, maxPrice, sort } = filters;
  const ceiling = maxPrice == null || maxPrice === '' ? Infinity : +maxPrice;
  const result = [];
  for (const home of homes) {
    const matches = [];
    for (const room of rooms) {
      if (room.slug !== home.slug || soldOut(room, filters)) continue;
      const auto = filters.rooms === 'auto';
      const count = auto ? Math.ceil(guests / room.maxGuests) : Number(filters.rooms ?? 1);
      const price = auto ? room.price * count : room.price;
      if (count > (room.available ?? room.quantity) || room.maxGuests * count < guests) continue;
      if (price >= +(minPrice || 0) && price <= ceiling) matches.push({ id: room.id, count, price });
    }
    matches.sort((a, b) => a.price - b.price);
    if (matches.length) result.push({ ...home, roomId: matches[0].id, roomCount: matches[0].count, price: matches[0].price,
      priceTo: matches.at(-1).price, priceText: '', priceUnit: 'đêm' });
  }
  if (sort === 'price_asc') result.sort((a, b) => a.price - b.price);
  if (sort === 'price_desc') result.sort((a, b) => b.price - a.price);
  return result;
}

export function quote(room, selection) {
  if (!room || room.quantity < 1) return { error: 'Hãy chọn loại phòng hợp lệ.' };
  const { checkIn, checkOut, guests, rooms = 1 } = selection;
  const error = dateError(selection) || stayLimitError(checkIn, checkOut);
  if (error) return { error };
  if (soldOut(room, selection)) return { error: 'Loại phòng này đã hết trong khoảng ngày đã chọn. Hãy đổi phòng hoặc ngày lưu trú.' };
  if (!Number.isInteger(rooms) || rooms < 1 || rooms > (room.available ?? room.quantity))
    return { error: 'Không còn đủ phòng trong thời gian này.' };
  if (!Number.isInteger(guests) || guests < 1 || guests > room.maxGuests * rooms)
    return { error: 'Lựa chọn này nhận từ 1 đến ' + room.maxGuests * rooms + ' khách. Hãy đổi phòng hoặc số khách.' };
  const nights = (Date.parse(checkOut) - Date.parse(checkIn)) / day;
  return { nights, total: room.price * nights * rooms };
}

export function checkoutUrl(slug, selection) {
  return '/dat-cho?' + new URLSearchParams({ slug, ...selection });
}

export const validEmail = email => /^[^\s@.]+(?:\.[^\s@.]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email);

export function normalizePhone(phone) {
  return phone?.replace(/[\s.-]/g, '').replace(/^\+84/, '0');
}

export function phoneError(phone) {
  if (!/^0\d{9}$/.test(normalizePhone(phone)))
    return 'Nhập số điện thoại Việt Nam hợp lệ, bắt đầu bằng 0 hoặc +84.';
}

export function guestErrors({ name = '', phone = '', email = '' } = {}) {
  const errors = {};
  if (!name.trim()) errors.name = 'Vui lòng nhập họ tên.';
  const error = phoneError(phone);
  if (error) errors.phone = error;
  if (email.trim() && !validEmail(email.trim())) errors.email = 'Email không đúng định dạng.';
  return errors;
}
