export const statuses = {
  pending: 'Chờ xử lý', accepted: 'Đã chấp nhận', rejected: 'Bị từ chối', cancelled: 'Đã huỷ',
};
export const canCancel = status => status === 'pending' || status === 'accepted';

const day = 86400000;
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
export const todayVN = () => calendar.format(new Date());
export const displayDate = iso => iso.split('-').reverse().join('/');

export function isDate(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}

export function shiftDate(iso, days) {
  if (!isDate(iso)) return '';
  const date = new Date(Date.parse(iso) + days * day).toISOString().slice(0, 10);
  return isDate(date) ? date : '';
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

export function quote(item, rules, selection) {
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

export function checkoutUrl(type, slug, selection) {
  return '/dat-cho?' + new URLSearchParams({ type, slug, ...selection });
}

export function guestErrors({ name, phone, email, agree }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Vui lòng nhập họ tên.';
  if (!/^(?:0|\+84)(?:[35789]\d{8}|2\d{9})$/.test(phone.replace(/[\s.-]/g, '')))
    errors.phone = 'Nhập số điện thoại Việt Nam hợp lệ, bắt đầu bằng 0 hoặc +84.';
  if (email.trim() && !/^[^\s@.]+(?:\.[^\s@.]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email.trim()))
    errors.email = 'Email không đúng định dạng.';
  if (!agree) errors.agree = 'Bạn cần đồng ý trước khi xác nhận.';
  return errors;
}
