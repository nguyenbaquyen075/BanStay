export { canCancel, statuses } from './booking.js';
import { withPhoto } from './areaPhoto.js';

const base = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
const tokenKey = 'banstay.session.token';
function token() {
  // Vẫn xem được danh mục công khai khi trình duyệt chặn lưu trữ.
  try { return sessionStorage.getItem(tokenKey) || localStorage.getItem(tokenKey); }
  catch { return null; }
}
function forget() {
  sessionStorage.removeItem(tokenKey);
  localStorage.removeItem(tokenKey);
}
const encode = encodeURIComponent;

async function request(path, { method = 'GET', body, params, signal, auth = true } = {}) {
  const session = auth ? token() : null;
  const headers = { Accept: 'application/json' };
  if (session) headers.Authorization = 'Bearer ' + session;
  const multipart = body instanceof FormData;
  if (body && !multipart) headers['Content-Type'] = 'application/json';
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (value != null && value !== '') query.set(key, value);
  }
  let response;
  try {
    response = await fetch(base + path + (query.size ? '?' + query : ''), {
      method, headers, signal, body: multipart ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Không kết nối được với máy chủ. Vui lòng thử lại.');
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    // Bỏ qua 401 do sai mật khẩu hoặc phản hồi cũ sau khi đã đổi phiên.
    if (response.status === 401 && auth && session === token()) {
      forget();
      globalThis.window?.dispatchEvent(new Event('banstay:unauthorized'));
    }
    const error = new Error(result?.message || 'Máy chủ không xử lý được yêu cầu. Vui lòng thử lại.');
    error.status = response.status;
    error.response = response;
    throw error;
  }
  if (result?.data === undefined) throw new Error('Phản hồi của máy chủ không hợp lệ.');
  return result;
}

// Phiên mặc định hết khi đóng tab; chọn ghi nhớ thì giữ đến khi máy chủ cho hết hạn (7 ngày).
async function authenticate(path, body, remember) {
  const { data } = await request(path, { method: 'POST', body, auth: false });
  try {
    forget();
    (remember ? localStorage : sessionStorage).setItem(tokenKey, data.token);
  }
  catch { throw new Error('Hãy bật quyền lưu trữ trên trình duyệt để đăng nhập.'); }
  return data.user;
}
export const login = ({ email, password, remember }) => authenticate('/auth/login', { email, password }, remember);
export const register = ({ name, email, password, role }) =>
  authenticate('/auth/register', { name, email, password, role });

export async function currentUser(signal) {
  return token() ? (await request('/auth/me', { signal })).data : null;
}

export async function logout() {
  const session = token();
  if (!session) return;
  try { await request('/auth/logout', { method: 'POST' }); }
  finally { if (session === token()) forget(); }
}

// Không gửi phiên để phiên hết hạn không làm trang đăng nhập mất cài đặt.
export const siteSettings = async signal => (await request('/settings', { signal, auth: false })).data;
export const catalog = (path, params, signal) => request(path, { params, signal });

// Chỉ chi tiết yêu cầu đã nhận mới dùng liên hệ riêng. Danh mục có thể được chia sẻ.
function publicHome({ hotline, email, phone, roomTypes, ...home }) {
  const rooms = roomTypes.map(room => ({
    ...room, id: String(room.id), slug: home.slug, maxGuests: room.capacity, amenities: home.amenities,
  }));
  return { ...withPhoto(home), rooms, roomId: rooms[0]?.id };
}

export async function search(params = {}, signal) {
  const { data, pagination } = await catalog('/homestays', params, signal);
  return { data: data.map(publicHome), pagination };
}

export async function getHomestay(slug, signal) {
  const { data } = await catalog('/homestays/' + encode(slug), undefined, signal);
  return publicHome(data);
}

async function allHomes(filters, signal) {
  const { data, pagination } = await search({ ...filters, limit: 50 }, signal);
  for (let page = 2; page <= Math.ceil(pagination.total / pagination.limit); page++) {
    const next = await search({ ...filters, page, limit: pagination.limit }, signal);
    data.push(...next.data);
  }
  return data;
}

export async function listRooms(slug, signal) {
  if (slug) return (await getHomestay(slug, signal)).rooms;
  return (await allHomes({}, signal)).flatMap(home => home.rooms);
}

// API chi tiết chỉ có số lượng gốc, số phòng trống theo ngày lấy riêng cho đúng nhà này.
export async function roomsForDates(home, { checkIn, checkOut }, signal) {
  const { data } = await catalog('/homestays/' + encode(home.slug) + '/availability', { checkIn, checkOut }, signal);
  return home.rooms.map(room => ({
    ...room, available: data.find(r => String(r.id) === room.id)?.available ?? 0,
  }));
}

const utc = value => value.includes('T') ? value : value.replace(' ', 'T') + 'Z';
function booking({ contact, history, ...item }) {
  const nights = (Date.parse(item.checkOut) - Date.parse(item.checkIn)) / 86400000;
  return {
    ...item, roomId: String(item.roomTypeId), name: item.homestayName, nights,
    // Nhà còn công khai mà chưa có ảnh thì dùng ảnh minh hoạ chung.
    ...(item.area && { image: withPhoto(item).image }),
    total: item.price == null ? null : item.price * nights * item.rooms,
    history: history.map(change => ({ status: change.toStatus, at: utc(change.changedAt), ...(change.reason && { reason: change.reason }), ...(change.actorName && { actorName: change.actorName }) })),
    ...(item.status === 'accepted' && contact && { ownerEmail: contact.email, hotline: contact.hotline }),
  };
}

export async function createRequest({ roomId, checkIn, checkOut, guests, rooms = 1, guest, phone = guest?.phone, note = guest?.note }) {
  const body = { roomTypeId: Number(roomId), checkIn, checkOut, guests, rooms, phone, note };
  const { data } = await request('/bookings', { method: 'POST', body });
  return booking(data);
}

export async function updateRequestStatus(id, status, reason) {
  const { data } = await request('/bookings/' + encode(id) + '/status', { method: 'PATCH', body: decisions(status, reason) });
  return booking(data);
}
export const cancelRequest = (id, reason) => updateRequestStatus(id, 'cancelled', reason);

export async function listMyRequests(signal) {
  const { data } = await request('/bookings', { signal });
  return data.map(booking);
}

function message({ content, createdAt, ...item }) {
  return { ...item, text: content, at: utc(createdAt) };
}
const messagePath = id => '/conversations/' + encode(id) + '/messages';

// Trang 1 là các tin mới nhất, trang sau cũ hơn.
export async function listMessages(id, signal, params) {
  const result = await request(messagePath(id), { signal, params });
  return { ...result, data: result.data.map(message) };
}

export async function listConversations(signal, user) {
  const { data } = await request('/conversations', { signal });
  if (!data.length) return [];
  const actor = user ?? await currentUser(signal);
  return data.map(({ lastMessage, image, areaId, slug, ...thread }) => ({
    ...thread, name: thread.homestayName,
    ...(slug && { ...withPhoto({ image, areaId }), slug }),
    other: actor.id === thread.guestId ? thread.ownerName : thread.guestName,
    messages: lastMessage ? [message(lastMessage)] : [],
  }));
}

export async function openConversation(slug, signal) {
  const home = await getHomestay(slug, signal);
  const { data } = await request('/conversations', { method: 'POST', body: { homestayId: home.id }, signal });
  return { ...data, slug, image: home.image, name: data.homestayName, other: data.ownerName };
}

export async function sendMessage(id, text) {
  const { data } = await request(messagePath(id), { method: 'POST', body: { content: text.trim() } });
  return message(data);
}

const readData = (path, signal, params) => request(path, { signal, params }).then(r => r.data);
const write = (method, path, body) => request(path, { method, body }).then(r => r.data);
export const markRead = (id, lastId) => write('PATCH', messagePath(id), { lastId });
const ownerHome = id => '/owner/homestays/' + encode(id);
const ownerRoom = id => '/owner/room-types/' + encode(id);
// Màn hình tổng hợp và xuất CSV cần đủ mọi dòng nên đi hết các trang.
// shortcut: phân trang theo offset, có dòng mới chen giữa hai lần gọi thì lệch một dòng; dữ liệu lớn thì thêm API tổng hợp ở máy chủ.
async function allPages(path, params, signal) {
  const query = { ...params, limit: 200 };
  const { data, total, limit } = await request(path, { params: query, signal });
  for (let page = 2; page <= Math.ceil(total / limit); page++)
    data.push(...(await request(path, { params: { ...query, page }, signal })).data);
  return data;
}
const paged = (path, params, signal) => request(path, { params, signal });
const decisions = (status, reason) => reason ? { status, reason } : { status };

export const management = {
  homes: (admin, signal) => readData(admin ? '/admin/homestays' : '/owner/homestays', signal),
  home: (id, signal) => readData(ownerHome(id), signal),
  areas: signal => readData('/areas', signal),
  amenities: signal => readData('/amenities', signal),
  saveHome: (id, fields) => id ? write('PATCH', ownerHome(id), fields) : write('POST', '/owner/homestays', fields),
  createPartnerHome: ({ ownerId, ownerName, ownerEmail, ownerPhone, ...home }) => write('POST', '/admin/homestays',
    { ...home, ...(ownerId === 'new' ? { owner: { name: ownerName, email: ownerEmail, phone: ownerPhone } } : { ownerId: Number(ownerId) }) }),
  setAmenities: (id, amenityIds) => write('PUT', ownerHome(id) + '/amenities', { amenityIds }),
  saveRoom: (homeId, id, fields) => id ? write('PATCH', ownerRoom(id), fields)
    : write('POST', ownerHome(homeId) + '/room-types', fields),
  deleteRoom: id => write('DELETE', ownerRoom(id)),
  upload(id, file) {
    const body = new FormData();
    body.append('image', file);
    return write('POST', ownerHome(id) + '/images', body);
  },
  replaceImage: (id, file) => uploadImage('/owner/images/' + encode(id), file),
  deleteHome: id => write('DELETE', ownerHome(id)),
  deleteImage: id => write('DELETE', '/owner/images/' + encode(id)),
  availability: (id, checkIn, checkOut, signal) =>
    readData(ownerRoom(id) + '/availability', signal, { checkIn, checkOut }),
  bookings: (admin, signal, params) => allPages(admin ? '/admin/bookings' : '/bookings', params, signal),
  bookingPage: (admin, params, signal) => paged(admin ? '/admin/bookings' : '/bookings', params, signal),
  booking: (admin, id, signal) => readData((admin ? '/admin/bookings/' : '/bookings/') + encode(id), signal),
  decide: (id, status, reason) => write('PATCH', '/bookings/' + encode(id) + '/status', decisions(status, reason)),
  bookingConversation: id => write('POST', '/owner/bookings/' + encode(id) + '/conversation'),
  conversations: signal => readData('/conversations', signal),
  announcements: signal => readData('/admin/announcements', signal),
  createAnnouncement: fields => write('POST', '/admin/announcements', fields),
  saveSiteSettings: fields => write('PATCH', '/admin/settings', fields),
  unread: async signal => (await readData('/conversations', signal)).reduce((n, c) => n + c.unread, 0),
  commissions: (month, signal) => readData('/admin/commissions', signal, { month }),
  setCommissionRate: rate => write('PATCH', '/admin/commissions', { rate }),
  markCommission: (homeId, month, paid) => write('PUT', '/admin/commissions/' + encode(homeId), { month, paid }),
  stats: signal => readData('/admin/stats', signal),
  userPage: (params, signal) => paged('/admin/users', params, signal),
  user: (id, signal) => readData('/admin/users/' + encode(id), signal),
  lock: (id, locked) => write('PATCH', '/admin/users/' + encode(id) + '/lock', { locked }),
  log: (signal, params) => allPages('/admin/moderation', params, signal),
  logPage: (params, signal) => paged('/admin/moderation', params, signal),
  moderate: (id, status, reason) => write('PATCH', '/admin/homestays/' + encode(id) + '/status', decisions(status, reason)),
  blocks: (roomId, signal) => readData(ownerRoom(roomId) + '/blocks', signal),
  addBlock: (roomId, { startDate, endDate, rooms, reason, note }) =>
    write('POST', ownerRoom(roomId) + '/blocks', { startDate, endDate, rooms: Number(rooms), reason, note }),
  removeBlock: id => write('DELETE', '/owner/blocks/' + encode(id)),
  settings: (id, fields) => write('PATCH', ownerHome(id) + '/settings', fields),
  quickReplies: signal => readData('/owner/quick-replies', signal),
  saveQuickReply: (id, { title, body }) => id ? write('PATCH', '/owner/quick-replies/' + encode(id), { title, body })
    : write('POST', '/owner/quick-replies', { title, body }),
  deleteQuickReply: id => write('DELETE', '/owner/quick-replies/' + encode(id)),
  setRole: (id, role) => write('PATCH', '/admin/users/' + encode(id) + '/role', { role }),
  forceLogout: id => write('POST', '/admin/users/' + encode(id) + '/logout'),
  audit: (params, signal) => paged('/admin/audit', params, signal),
  auditAll: (params, signal) => allPages('/admin/audit', params, signal),
  violations: (params, signal) => paged('/admin/reports', params, signal),
  violation: (id, signal) => readData('/admin/reports/' + encode(id), signal),
  handleViolation: (id, { status, action, resolution }) => write('PATCH', '/admin/reports/' + encode(id), { status, action, resolution }),
  saveAmenity: (id, { name, category }) => id ? write('PATCH', '/admin/amenities/' + encode(id), { name, category })
    : write('POST', '/admin/amenities', { name, category }),
  deleteAmenity: id => write('DELETE', '/admin/amenities/' + encode(id)),
  backups: signal => readData('/admin/backups', signal),
  createBackup: () => write('POST', '/admin/backups'),
  async downloadBackup(name) {
    const response = await fetch(base + '/admin/backups/' + encode(name), { headers: { Authorization: 'Bearer ' + token() } });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.message || 'Không tải được bản sao lưu.');
    return response.blob();
  },
};

function uploadImage(path, file) {
  const data = new FormData();
  data.append('image', file);
  return write('PUT', path, data);
}
export const updateProfile = ({ name, phone }) => write('PATCH', '/auth/me', { name, phone });
export const updateAvatar = file => uploadImage('/auth/me/avatar', file);
export const loginHistory = signal => readData('/auth/me/logins', signal);
export const changePassword = ({ currentPassword, newPassword }) => write('PUT', '/auth/password', { currentPassword, newPassword });
const publicPost = (path, body) => request(path, { method: 'POST', auth: false, body }).then(r => r.data);
export const forgotPassword = email => publicPost('/auth/forgot', { email });
export const resetPassword = (token, password) => publicPost('/auth/reset', { token, password });
export const editRequest = (id, { roomTypeId, checkIn, checkOut, guests, rooms, phone, note }) =>
  write('PATCH', '/bookings/' + encode(id), { roomTypeId: roomTypeId == null ? undefined : Number(roomTypeId), checkIn, checkOut, guests, rooms, phone, note });
export const createReview = (id, { rating, comment }) => write('POST', '/bookings/' + encode(id) + '/review', { rating, comment });
export const editReview = (id, { rating, comment }) => write('PATCH', '/reviews/' + encode(id), { rating, comment });
export const homeReviews = (id, signal) => request('/reviews/homestay/' + encode(id), { signal });
export const ownerReviews = signal => readData('/reviews/mine', signal);
export const replyReview = (id, reply) => write('PUT', '/reviews/' + encode(id) + '/reply', { reply });
export const adminReviews = (params, signal) => request('/admin/reviews', { params, signal });
export const moderateReview = (id, hidden, reason) => write('PATCH', '/admin/reviews/' + encode(id), { hidden, reason });
export const favorites = async signal => (await readData('/me/favorites', signal)).map(h => h.unavailable ? h : withPhoto(h));
export const recentViews = async signal => (await readData('/me/recent', signal)).map(withPhoto);
export const recordView = id => write('PUT', '/me/recent/' + encode(id));
export const clearViews = () => write('DELETE', '/me/recent');
export const setFavorite = (id, active) => write(active ? 'PUT' : 'DELETE', '/me/favorites/' + encode(id));
export const mergeFavorites = slugs => write('POST', '/me/favorites/merge', { slugs });
export const notifications = (limit = 100, signal) => request('/me/notifications', { params: { limit }, signal });
export const readNotification = id => write('PATCH', '/me/notifications/' + encode(id) + '/read');
export const readAllNotifications = () => write('POST', '/me/notifications/read-all');
export const reports = signal => readData('/me/reports', signal);
export const report = ({ targetType, targetId, reason, description }) => write('POST', '/me/reports', { targetType, targetId, reason, description });
