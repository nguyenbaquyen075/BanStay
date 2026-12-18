export { canCancel, statuses } from './booking.js';

const base = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
const tokenKey = 'banstay.session.token';
function token() {
  // Vẫn xem được danh mục công khai khi trình duyệt chặn lưu trữ.
  try { return sessionStorage.getItem(tokenKey); }
  catch { return null; }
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
      sessionStorage.removeItem(tokenKey);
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

async function authenticate(path, body) {
  const { data } = await request(path, { method: 'POST', body, auth: false });
  try { sessionStorage.setItem(tokenKey, data.token); }
  catch { throw new Error('Hãy bật quyền lưu trữ trên trình duyệt để đăng nhập.'); }
  return data.user;
}
export const login = ({ email, password }) => authenticate('/auth/login', { email, password });
export const register = ({ name, email, password, role }) =>
  authenticate('/auth/register', { name, email, password, role });

export async function currentUser(signal) {
  return token() ? (await request('/auth/me', { signal })).data : null;
}

export async function logout() {
  const session = token();
  if (!session) return;
  try { await request('/auth/logout', { method: 'POST' }); }
  finally { if (session === token()) sessionStorage.removeItem(tokenKey); }
}

export const catalog = (path, params, signal) => request(path, { params, signal });

// Chỉ chi tiết yêu cầu đã nhận mới dùng liên hệ riêng. Danh mục có thể được chia sẻ.
function publicHome({ hotline, email, phone, roomTypes, ...home }) {
  const rooms = roomTypes.map(room => ({
    ...room, id: String(room.id), slug: home.slug, maxGuests: room.capacity, amenities: home.amenities,
  }));
  return { ...home, image: home.image || '/images/guide-landscape.svg', rooms, roomId: rooms[0]?.id };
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

// API chi tiết chỉ có số lượng gốc. Tìm theo ngày trả về các loại còn phòng.
export async function roomsForDates(home, { checkIn, checkOut }, signal) {
  const homes = await allHomes({ area: home.areaId, checkIn, checkOut }, signal);
  const matches = homes.find(h => h.id === home.id)?.rooms || [];
  return home.rooms.map(room => ({
    ...room, available: matches.find(r => r.id === room.id)?.available ?? 0,
  }));
}

const utc = value => value.includes('T') ? value : value.replace(' ', 'T') + 'Z';
function booking({ contact, history, ...item }, home) {
  const roomId = String(item.roomTypeId);
  const price = item.price ?? home?.rooms.find(r => r.id === roomId)?.price;
  const nights = (Date.parse(item.checkOut) - Date.parse(item.checkIn)) / 86400000;
  return {
    ...item, roomId, name: item.homestayName, image: home?.image, area: home?.area, nights, price,
    total: price == null ? null : price * nights * item.rooms,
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
  if (!data.length) return [];
  // Lịch sử và liên hệ chỉ có ở chi tiết. Nhà tạm ẩn vẫn có thể có yêu cầu.
  const [homes, details] = await Promise.all([
    allHomes({}, signal),
    Promise.all(data.map(item => request('/bookings/' + encode(item.id), { signal }))),
  ]);
  return details.map(({ data }) => booking(data, homes.find(home => home.id === data.homestayId)));
}

function message({ content, createdAt, ...item }) {
  return { ...item, text: content, at: utc(createdAt) };
}
const messagePath = id => '/conversations/' + encode(id) + '/messages';

export async function listMessages(id, signal) {
  const { data } = await request(messagePath(id), { signal });
  return data.map(message);
}

export async function listConversations(signal, user) {
  const { data } = await request('/conversations', { signal });
  if (!data.length) return [];
  const [homes, actor, messages] = await Promise.all([
    allHomes({}, signal), user ?? currentUser(signal),
    Promise.all(data.map(t => listMessages(t.id, signal))),
  ]);
  return data.map((thread, index) => {
    const home = homes.find(h => h.id === thread.homestayId);
    return { ...thread, name: thread.homestayName, slug: home?.slug, image: home?.image,
      other: actor.id === thread.guestId ? thread.ownerName : thread.guestName, messages: messages[index] };
  });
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
const decisions = (status, reason) => reason ? { status, reason } : { status };

export const management = {
  homes: (admin, signal) => readData(admin ? '/admin/homestays' : '/owner/homestays', signal),
  home: (id, signal) => readData(ownerHome(id), signal),
  areas: signal => readData('/areas', signal),
  amenities: signal => readData('/amenities', signal),
  saveHome: (id, fields) => id ? write('PATCH', ownerHome(id), fields) : write('POST', '/owner/homestays', fields),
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
  bookings: (admin, signal) => readData(admin ? '/admin/bookings' : '/bookings', signal),
  booking: (admin, id, signal) => readData((admin ? '/admin/bookings/' : '/bookings/') + encode(id), signal),
  decide: (id, status, reason) => write('PATCH', '/bookings/' + encode(id) + '/status', decisions(status, reason)),
  bookingConversation: id => write('POST', '/owner/bookings/' + encode(id) + '/conversation'),
  conversations: signal => readData('/conversations', signal),
  announcements: signal => readData('/admin/announcements', signal),
  createAnnouncement: fields => write('POST', '/admin/announcements', fields),
  unread: async signal => (await readData('/conversations', signal)).reduce((n, c) => n + c.unread, 0),
  stats: signal => readData('/admin/stats', signal),
  users: signal => readData('/admin/users', signal),
  user: (id, signal) => readData('/admin/users/' + encode(id), signal),
  lock: (id, locked) => write('PATCH', '/admin/users/' + encode(id) + '/lock', { locked }),
  log: signal => readData('/admin/moderation', signal),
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
  audit: (params, signal) => request('/admin/audit', { params: { limit: 200, ...params }, signal }).then(r => r.data),
  violations: signal => readData('/admin/reports', signal),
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
export const adminReviews = signal => readData('/admin/reviews', signal);
export const moderateReview = (id, hidden, reason) => write('PATCH', '/admin/reviews/' + encode(id), { hidden, reason });
export const favorites = signal => readData('/me/favorites', signal);
export const setFavorite = (id, active) => write(active ? 'PUT' : 'DELETE', '/me/favorites/' + encode(id));
export const mergeFavorites = slugs => write('POST', '/me/favorites/merge', { slugs });
export const notifications = (limit = 100, signal) => request('/me/notifications', { params: { limit }, signal });
export const readNotification = id => write('PATCH', '/me/notifications/' + encode(id) + '/read');
export const readAllNotifications = () => write('POST', '/me/notifications/read-all');
export const reports = signal => readData('/me/reports', signal);
export const report = ({ targetType, targetId, reason, description }) => write('POST', '/me/reports', { targetType, targetId, reason, description });
