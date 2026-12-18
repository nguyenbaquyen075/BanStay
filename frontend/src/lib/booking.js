export const statuses = {
  pending: 'Chờ xử lý', accepted: 'Đã chấp nhận', rejected: 'Bị từ chối', cancelled: 'Đã huỷ',
};
export const canCancel = status => status === 'pending' || status === 'accepted';

const day = 86400000;
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
export const todayVN = () => calendar.format(new Date());
export const displayDate = iso => iso.split('-').reverse().join('/');
export const displayTime = iso => new Date(iso).toLocaleString('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short',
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
    const matches = rooms.filter(r => r.slug === home.slug && !soldOut(r, filters) && r.maxGuests >= +guests &&
      r.price >= +(minPrice || 0) && r.price <= ceiling).sort((a, b) => a.price - b.price);
    if (matches.length) result.push({ ...home, roomId: matches[0].id, price: matches[0].price,
      priceTo: matches.at(-1).price, priceText: '', priceUnit: 'đêm' });
  }
  if (sort === 'price_asc') result.sort((a, b) => a.price - b.price);
  if (sort === 'price_desc') result.sort((a, b) => b.price - a.price);
  return result;
}

export function quote(room, selection) {
  if (!room || room.quantity < 1) return { error: 'Hãy chọn loại phòng hợp lệ.' };
  const { checkIn, checkOut, guests, rooms = 1 } = selection;
  const error = dateError(selection);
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

export function guestErrors({ name = '', phone = '', email = '' } = {}) {
  const errors = {};
  if (!name.trim()) errors.name = 'Vui lòng nhập họ tên.';
  if (!/^(?:0|\+84)\d{9}$/.test(phone.replace(/[\s.-]/g, '')))
    errors.phone = 'Nhập số điện thoại Việt Nam hợp lệ, bắt đầu bằng 0 hoặc +84.';
  if (email.trim() && !validEmail(email.trim())) errors.email = 'Email không đúng định dạng.';
  return errors;
}

export function bookingRules(item, type, today = todayVN()) {
  const offer = type === 'offer';
  const stay = !offer || Boolean(item.homestaySlug || (!item.tourSlug && item.priceUnit === 'đêm'));
  const first = offer && item.validFrom > today ? item.validFrom : today;
  const until = offer ? item.validTo : '9999-12-31';
  return { stay, first, until, last: stay ? shiftDate(until, -1) : until,
    minGuests: stay ? 1 : item.minGuests,
    maxGuests: (stay && item.homestay?.maxGuests) || item.maxGuests,
    perPerson: !stay || item.priceUnit === 'người' };
}

export function orderQuote(item, rules, selection) {
  const { stay, first, last, until, minGuests, maxGuests, perPerson } = rules;
  const { checkIn, checkOut, guests } = selection;
  if (first > last) return { error: 'Đã hết thời gian đặt ưu đãi.' };
  if (!isDate(checkIn) || checkIn < first || checkIn > last)
    return { error: 'Chọn ngày ' + (stay ? 'nhận phòng' : 'khởi hành') + ' hợp lệ từ ' + displayDate(first) +
      (item.validTo ? ' đến ' + displayDate(last) : '') + '.' };
  if (stay && (!isDate(checkOut) || checkOut <= checkIn || checkOut > until))
    return { error: 'Ngày trả phải sau ngày nhận' + (item.validTo ? ' và không quá ' + displayDate(until) : '') + '.' };
  if (!Number.isInteger(guests) || guests < minGuests || guests > maxGuests)
    return { error: 'Vui lòng chọn từ ' + minGuests + ' đến ' + maxGuests + ' khách.' };
  const nights = stay ? (Date.parse(checkOut) - Date.parse(checkIn)) / day : 0;
  const quantity = (stay ? nights : 1) * (perPerson ? guests : 1);
  const factors = [stay && nights + ' đêm', perPerson && guests + (stay ? ' khách' : ' người')].filter(Boolean).join(' × ');
  return { nights, factors, total: item.price * quantity, discount: ((item.originalPrice ?? item.price) - item.price) * quantity };
}

export function orderUrl(type, slug, selection) {
  return '/dat-cho?' + new URLSearchParams({ type, slug, ...selection });
}

export function orderErrors({ name, phone, email, agree }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Vui lòng nhập họ tên.';
  if (!/^(?:0|\+84)(?:[35789]\d{8}|2\d{9})$/.test(phone.replace(/[\s.-]/g, '')))
    errors.phone = 'Nhập số điện thoại Việt Nam hợp lệ, bắt đầu bằng 0 hoặc +84.';
  if (email.trim() && !/^[^\s@.]+(?:\.[^\s@.]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email.trim()))
    errors.email = 'Email không đúng định dạng.';
  if (!agree) errors.agree = 'Bạn cần đồng ý trước khi xác nhận.';
  return errors;
}
