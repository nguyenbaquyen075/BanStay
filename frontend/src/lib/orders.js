import { isDate, todayVN } from './booking.js';

const key = 'hgs.bookings';
export const pending = 'Chờ chủ nhà xác nhận';
export const cancelled = 'Đã huỷ';

function validOrder(o) {
  return o && typeof o.code === 'string' && /^HGS-\d{6}-[0-9A-Z]{4}$/.test(o.code) &&
    [pending, cancelled].includes(o.status) && ['stay', 'offer'].includes(o.type) &&
    typeof o.title === 'string' && typeof o.image === 'string' && /^\/images\/[\w./-]+$/.test(o.image) &&
    typeof o.hotline === 'string' && typeof o.payment === 'string' && typeof o.factors === 'string' &&
    isDate(o.checkIn) && (o.checkOut === undefined || (isDate(o.checkOut) && o.checkOut > o.checkIn)) &&
    [o.guests, o.price, o.total].every(n => Number.isSafeInteger(n) && n > 0) &&
    Number.isSafeInteger(o.discount) && o.discount >= 0 &&
    (o.originalPrice === undefined ? o.discount === 0 : Number.isSafeInteger(o.originalPrice));
}

export function readOrders() {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? list.filter(validOrder) : [];
  } catch { return []; }
}

function writeOrders(list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
    return true;
  } catch { return false; }
}

export function createOrder(details) {
  const list = readOrders();
  const prefix = 'HGS-' + todayVN().slice(2).replaceAll('-', '') + '-';
  let code;
  do {
    code = prefix + Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, '0').toUpperCase();
  } while (list.some(order => order.code === code));
  const order = { ...details, code, status: pending };
  return validOrder(order) && writeOrders([order, ...list]) ? code : null;
}

export function cancelOrder(code) {
  const list = readOrders();
  const order = list.find(o => o.code === code);
  if (!order) return false;
  order.status = cancelled;
  return writeOrders(list);
}
