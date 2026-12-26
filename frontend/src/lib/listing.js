// Lọc và phân trang phía trình duyệt, cùng quy tắc và cùng dạng kết quả với API (bản demo, danh sách của khách).
import { todayVN } from './booking.js';
import { countBy } from './dashboard.js';

export const fold = value => String(value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
export const matchText = (values, q) => !q?.trim() || fold(values.filter(v => v != null).join(' ')).includes(fold(q.trim()));
export const vnDay = at => new Date(at.includes('T') ? at : at.replace(' ', 'T') + 'Z')
  .toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });

export function paginate(rows, { page = 1, limit = 50 } = {}) {
  page = Number(page) || 1;
  return { data: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, limit };
}
export function filterBookings(rows, { status, home, from, to, arrival, q, sort } = {}) {
  const today = todayVN();
  const term = q?.trim().replace(/^#/, '');
  const result = rows.filter(r => (!status || r.status === status) && (!home || String(r.homestayId) === String(home)) &&
    (!from || r.checkOut > from) && (!to || r.checkIn <= to) &&
    (!arrival || (arrival === 'next' ? r.checkIn >= today : r.checkIn < today)) &&
    matchText([r.id, r.guestName, r.guestPhone, r.roomName, r.homestayName, r.ownerName], term));
  return result.sort(sort === 'old' ? (a, b) => a.createdAt.localeCompare(b.createdAt)
    : sort === 'date' ? (a, b) => a.checkIn.localeCompare(b.checkIn)
      : (a, b) => b.createdAt.localeCompare(a.createdAt));
}
export const bookingPage = (rows, params = {}) =>
  ({ ...paginate(filterBookings(rows, params), params), counts: countBy(rows, 'status') });
