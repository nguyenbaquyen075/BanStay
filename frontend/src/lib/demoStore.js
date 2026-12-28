// Bản demo – dữ liệu giả lập. Các hàm async là ranh giới để thay bằng API.
// localStorage chỉ mô phỏng phân quyền, không bảo mật trước người có quyền truy cập trình duyệt.
import { accounts, demoPassword, properties, seedRooms } from './demoFixture.js';
import { canCancel, statuses, dateError, guestErrors, normalizePhone, phoneError, quote, shiftDate, stayLimitError, todayVN, validEmail } from './booking.js';

import { withPhoto } from './areaPhoto.js';
import { seasons } from './season.js';
import { clearVisits, recentlyViewed, recordVisit } from './stayLists.js';
import { bookingPage, filterBookings, matchText, paginate, vnDay } from './listing.js';
import catalogHomes from '../../../backend/src/data/homestays.json' with { type: 'json' };
import areas from '../../../backend/src/data/areas.json' with { type: 'json' };

export { canCancel, statuses, areas as demoAreas };
// Tăng số bản khi đổi danh mục mẫu để trình duyệt cũ nạp lại dữ liệu.
const key = 'banstay.demo.v4';
const oldKeys = ['banstay.demo.v1', 'banstay.demo.v2', 'banstay.demo.v3'];
// Bản phát hành dùng số liệu xuất từ DB giả lập (npm run demo:snapshot trong backend); test và bản dev dùng bộ nhỏ trong seed().
const snapshot = import.meta.env?.PROD ? (await import('./demoSnapshot.json')).default : null;
const now = () => new Date().toISOString();
function fail(message, field) {
  const error = new Error(message);
  if (field) error.field = field;
  throw error;
}
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const publicUser = ({ id, name, role, email, avatar, phone, createdAt }) => ({ id, name, role, email, avatar, phone, createdAt });

function seed() {
  if (snapshot) return structuredClone(snapshot);
  const rooms = seedRooms();
  const past = minutes => new Date(Date.now() - minutes * 60000).toISOString();
  const requests = [...Object.keys(statuses), 'pending'].map((status, index) => {
    const home = properties[index === 4 ? 0 : index];
    const types = rooms.filter(r => r.slug === home.slug);
    const room = status === 'accepted' ? types.at(-1) : types[0];
    // Để bản demo có sẵn một kỳ hết phòng.
    if (status === 'accepted') room.quantity = 1;
    const checkIn = shiftDate(todayVN(), 5 + index * 3);
    const history = [{ status: 'pending', at: past(120 + index * 60) }];
    if (status !== 'pending') history.push({ status, at: past(90 + index * 60) });
    const guest = accounts.find(u => u.id === (index === 4 ? 'khach2' : 'khach1'));
    return { id: 'BS-000' + (index + 1), guestId: guest.id, ownerId: home.ownerId, slug: home.slug,
      guest: { name: guest.name, email: guest.email }, roomId: room.id, roomName: room.name,
      price: room.price, total: room.price * 2, nights: 2, checkIn, checkOut: shiftDate(checkIn, 2),
      guests: 2, status, history };
  });
  const conversations = [requests[0], requests[1], requests[4]].map(({ guestId, ownerId, slug }, i) => ({
    id: 'chat-' + i, guestId, ownerId, slug, messages: [
      { senderId: guestId, text: 'Chào bạn, nhà mình có nước nóng không?', at: past(60 + i * 30) },
      { senderId: ownerId, text: 'Chào bạn, nhà mình có nước nóng nhé.', at: past(50 + i * 30) },
    ],
  }));
  const homes = properties.map(h => ({
    ...h, instantBook: catalogHomes.find(item => item.slug === h.slug)?.instantBook ?? false,
  }));
  return { users: accounts.map(user => ({ ...user, createdAt: now() })), session: null, properties: homes, rooms, requests, conversations };
}

function save(db) {
  try { localStorage.setItem(key, JSON.stringify(db)); }
  catch { fail('Không lưu được dữ liệu. Hãy kiểm tra quyền lưu trữ và dung lượng trình duyệt.'); }
}

function read() {
  let raw;
  try { raw = localStorage.getItem(key); }
  catch { fail('Hãy bật quyền lưu trữ trên trình duyệt để dùng bản demo.'); }
  if (!raw) {
    const db = seed();
    save(db);
    try { for (const old of oldKeys) localStorage.removeItem(old); } catch { /* Bản cũ còn lại không ảnh hưởng. */ }
    return db;
  }
  try {
    const db = JSON.parse(raw);
    if (['users', 'properties', 'rooms', 'requests', 'conversations'].every(k => Array.isArray(db[k]))) return db;
  } catch { /* Không ghi đè dữ liệu lỗi. */ }
  fail('Dữ liệu demo bị lỗi. Hãy đặt lại dữ liệu theo hướng dẫn trong README.');
}

function actor(db, role) {
  const user = db.users.find(u => u.id === db.session);
  if (!user) fail('Vui lòng đăng nhập để tiếp tục.');
  if (user.locked) fail('Tài khoản đã bị khoá.');
  if (role && user.role !== role) fail(role === 'guest' ? 'Chỉ tài khoản khách được thực hiện thao tác này.' : 'Bạn không có quyền thực hiện thao tác này.');
  return user;
}

export async function siteSettings() { return { season: read().season ?? 'auto' }; }
export async function currentUser() {
  const db = read();
  return db.session ? publicUser(actor(db)) : null;
}

async function passwordHash(password, salt) {
  if (!crypto.subtle) fail('Hãy mở bản demo bằng HTTPS hoặc localhost để dùng tài khoản tự đăng ký.');
  const encode = value => new TextEncoder().encode(value);
  const base = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encode(salt), iterations: 150000 }, base, 256);
  return Array.from(new Uint8Array(bits)).join('.');
}

export async function register({ name, email, password, role }) {
  name = name.trim();
  email = email.trim().toLowerCase();
  if (name.length < 2 || name.length > 60) fail('Họ tên cần từ 2 đến 60 ký tự.', 'name');
  if (!validEmail(email)) fail('Email không đúng định dạng.', 'email');
  strong(password);
  if (!['guest', 'owner'].includes(role)) fail('Chỉ có thể đăng ký làm khách hoặc chủ homestay.');
  const salt = id();
  const hash = await passwordHash(password, salt);
  const db = read();
  if (db.users.some(u => u.email === email)) fail('Email đã được đăng ký. Hãy đăng nhập hoặc chọn email khác.', 'email');
  const user = { id: id(), createdAt: now(), name, email, role, salt, hash };
  db.users.push(user);
  db.session = user.id;
  save(db);
  return publicUser(user);
}

export async function login({ email, password }) {
  email = email.trim().toLowerCase();
  if (!validEmail(email)) fail('Email không đúng định dạng.', 'email');
  if (!password) fail('Vui lòng nhập mật khẩu.', 'password');
  const user = read().users.find(u => u.email === email);
  if (!user) fail('Email hoặc mật khẩu chưa đúng.');
  const success = await matches(user, password);
  const db = read();
  const account = find(db.users,user.id);
  account.logins = [{id:id(),at:now(),success}, ...(account.logins || [])].slice(0,20);
  save(db);
  if (!success) fail('Email hoặc mật khẩu chưa đúng.');
  if (user.locked) fail('Tài khoản đã bị khoá.');
  db.session = user.id;
  save(db);
  return publicUser(user);
}

export async function logout() {
  const db = read();
  db.session = null;
  save(db);
}

// Chỉ công khai khoảng hết phòng. Ngày trả phòng có thể nhận khách mới.
function roomCalendar(room, requests) {
  const changes = new Map();
  for (const r of requests) {
    if (r.roomId !== room.id || r.status !== 'accepted') continue;
    changes.set(r.checkIn, (changes.get(r.checkIn) || 0) + (r.rooms || 1));
    changes.set(r.checkOut, (changes.get(r.checkOut) || 0) - (r.rooms || 1));
  }
  const unavailable = [];
  let occupied = 0;
  let start;
  for (const date of [...changes.keys()].sort()) {
    occupied += changes.get(date);
    if (!start && occupied >= room.quantity) start = date;
    if (start && occupied < room.quantity) {
      unavailable.push([start, date]);
      start = undefined;
    }
  }
  return { ...room, unavailable };
}

export async function listRooms(slug) {
  const db = read();
  return db.rooms.filter(r => (!slug || r.slug === slug) && listed(db, property(db, r.slug))).map(r => roomCalendar(r, db.requests));
}

function property(db, slug) {
  return db.properties.find(h => h.slug === slug) || fail('Không tìm thấy homestay.');
}

function ensureNotDuplicate(db,guestId,roomId,checkIn,checkOut,except){
  const duplicate=db.requests.find(b=>b.guestId===guestId&&b.id!==except&&b.roomId===roomId&&canCancel(b.status)&&b.checkIn<checkOut&&b.checkOut>checkIn);
  if(duplicate)conflict('Bạn đã có yêu cầu #'+duplicate.id+' cho loại phòng này trong khoảng ngày giao nhau.');
}

export async function createRequest({ slug, roomId, checkIn, checkOut, guests, rooms = 1, guest, phone = guest?.phone, note = guest?.note }) {
  const db = read();
  const user = actor(db, 'guest');
  const home = property(db, slug);
  if (!listed(db, home)) fail('Homestay chưa được duyệt.');
  if (home.paused) conflict('Homestay đang tạm ngừng nhận yêu cầu đặt chỗ.');
  const room = db.rooms.find(r => r.slug === slug && r.id === roomId);
  const available = room && inventory(db, room, checkIn, checkOut).available;
  const cost = quote(room && { ...room, available }, { checkIn, checkOut, guests, rooms });
  if (cost.error) {
    if (available < rooms && rooms <= room.quantity) conflict(cost.error);
    fail(cost.error);
  }
  ensureNotDuplicate(db,user.id,roomId,checkIn,checkOut);
  guest = {name:user.name,email:user.email,phone:normalizePhone(phone),note};
  const error = Object.values(guestErrors(guest))[0];
  if (error) fail(error);
  const request = { id: 'BS-' + id().slice(0, 10).toUpperCase(), guestId: user.id, ownerId: home.ownerId,
    guest: { name: guest.name.trim(), phone: guest.phone.trim(), email: guest.email?.trim(), note: guest.note?.trim() },
    slug, roomId, roomName: room.name, price: room.price, checkIn, checkOut, guests, rooms, ...cost, commissionRate: db.commissionRate ?? 10,
    status: 'pending', history: [{ status: 'pending', at: now() }] };
  db.requests.unshift(request);
  if (home.instantBook) recordDecision(db, request, 'accepted', 'Tự động xác nhận');
  const title = home.instantBook
    ? `Yêu cầu #${request.id} tại ${home.name} đã được tự động xác nhận.`
    : `Yêu cầu mới #${request.id} tại ${home.name}.`;
  notify(db, home.ownerId, 'booking', title, '/quan-ly/yeu-cau/' + request.id);
  save(db);
  return guestRequest(db, request);
}

function recordDecision(db, request, status, reason, actorId) {
  request.status = status;
  request.history.push({ status, at: now(), reason, actorId });
  notify(db, request.guestId, 'booking', 'Yêu cầu #' + request.id + ' · ' + statuses[status], '/tai-khoan/yeu-cau/' + request.id);
}

function guestRequest(db, r) {
  const { name, image, area, email, hotline } = managedHome(db, property(db, r.slug));
  const info = requestInfo(db, r);
  const history = info.history.map(({ toStatus, changedAt, reason, actorName }) =>
    ({ status: toStatus, at: changedAt, reason, actorName }));
  return { ...info, history, name, image, area, ...(r.status === 'accepted' && { ownerEmail: email, hotline }) };
}

export async function listMyRequests() {
  const db = read();
  const user = actor(db, 'guest');
  return db.requests.filter(r => r.guestId === user.id).map(r => guestRequest(db, r));
}

export async function cancelRequest(requestId, reason) {
  const db = read();
  const user = actor(db, 'guest');
  const request = db.requests.find(r => r.id === requestId && r.guestId === user.id);
  if (!request) fail('Bạn không có quyền huỷ yêu cầu này.');
  if (!canCancel(request.status)) fail('Chỉ có thể huỷ yêu cầu đang chờ hoặc đã chấp nhận.');
  if (!canCancel(request.status, request.checkIn)) fail('Đã đến ngày nhận phòng nên không thể huỷ yêu cầu.');
  request.status = 'cancelled';
  request.history.push({ status: request.status, at: now(), reason });
  notify(db,request.ownerId,'booking','Khách đã huỷ yêu cầu #'+request.id,'/quan-ly/yeu-cau/'+request.id);
  save(db);
  return request;
}

const participates = (thread, user) => thread.guestId === user.id || thread.ownerId === user.id;
function threadInfo(db, thread, user) {
  const home = property(db, thread.slug);
  const { name, image, areaPhoto } = withPhoto(managedHome(db, home));
  const otherId = user.id === thread.guestId ? thread.ownerId : thread.guestId;
  return { ...thread, homestayId:home.slug, messages:threadMessages(thread).slice(-1), slug: published(home) ? thread.slug : undefined, name, image, areaPhoto, unread: unreadCount(thread, user.id), other: db.users.find(u => u.id === otherId).name };
}

const threadMessages = thread => thread.messages.map((m,i)=>({...m,id:i+1,reportId:thread.id+'-'+(i+1)}));

export async function listConversations() {
  const db = read();
  const user = actor(db);
  return db.conversations.filter(t => participates(t, user)).map(t => threadInfo(db, t, user));
}

export async function openConversation(slug) {
  const db = read();
  const user = actor(db, 'guest');
  const home = property(db, slug);
  if (!published(home)) fail('Homestay chưa được duyệt.');
  const { ownerId } = home;
  let thread = db.conversations.find(t => t.guestId === user.id && t.slug === slug);
  if (!thread) {
    thread = { id: id(), slug, guestId: user.id, ownerId, messages: [] };
    db.conversations.unshift(thread);
    save(db);
  }
  return threadInfo(db, thread, user);
}

export async function listMessages(threadId, signal, { page = 1, limit = 50 } = {}) {
  const db = read();
  const user = actor(db);
  const thread = db.conversations.find(t => t.id === threadId && participates(t, user));
  if (!thread) fail('Bạn không có quyền xem hội thoại này.');
  const result = paginate(threadMessages(thread).reverse(), { page, limit });
  return { ...result, data: result.data.reverse() };
}

export async function sendMessage(threadId, text) {
  const db = read();
  const user = actor(db);
  const thread = db.conversations.find(t => t.id === threadId && participates(t, user));
  if (!thread) fail('Bạn không có quyền gửi tin vào hội thoại này.');
  text = text.trim();
  if (!text || text.length > 2000) fail('Nội dung cần từ 1 đến 2.000 ký tự.');
  const recent=db.conversations.flatMap(t=>t.messages).filter(m=>m.senderId===user.id&&Date.parse(m.at)>Date.now()-60000);
  if(recent.length>=10)fail('Bạn gửi tin quá nhanh, vui lòng chờ một chút.');
  notify(db,thread.guestId===user.id?thread.ownerId:thread.guestId,'message','Tin nhắn mới từ '+user.name,'/tin-nhan?c='+thread.id);
  const message = { id:thread.messages.length+1, senderId: user.id, text, at: now() };
  thread.messages.push(message);
  db.conversations = [thread, ...db.conversations.filter(t => t !== thread)];
  save(db);
  return message;
}

export async function catalog(url, params, signal) {
  const { default: staticApi } = await import('../api/staticApi.js');
  return (await staticApi({ url, params, signal })).data;
}

export const search = (params, signal) => catalog('/homestays', params, signal);
export async function getHomestay(slug, signal) {
  const { data } = await catalog('/homestays/' + encodeURIComponent(slug), undefined, signal);
  return { ...data, rooms: await listRooms(slug) };
}

export async function roomsForDates(home,{checkIn,checkOut}) {
  const db=read();
  return home.rooms.map(room=>({...room,available:inventory(db,room,checkIn,checkOut).available}));
}

// Bổ sung dữ liệu cho phiên demo cũ, giữ nguyên thay đổi đã lưu.
const published = home => (home.status ?? 'approved') === 'approved';
// Công khai = đã duyệt và chủ nhà không bị khoá.
const listed = (db, home) => published(home) && !db.users.find(u => u.id === home.ownerId)?.locked;
// Khi nhà bị ẩn/từ chối: từ chối yêu cầu đang chờ, giữ yêu cầu đã nhận và báo các bên.
function unlist(db, h, status, actorId) {
  const reason = {
    hidden: 'Homestay tạm ẩn bởi quản trị viên',
    rejected: 'Homestay bị quản trị viên từ chối',
    locked: 'Tài khoản chủ homestay đã bị khóa',
  }[status];
  const rows = db.requests.filter(r => r.slug === h.slug);
  for (const r of rows.filter(r => r.status === 'pending')) recordDecision(db, r, 'rejected', reason, actorId);
  const kept = rows.filter(r => r.status === 'accepted' && r.checkOut > todayVN());
  for (const r of kept) notify(db, r.guestId, 'booking', `${reason}. Yêu cầu #${r.id} đã chấp nhận vẫn được giữ.`, '/tai-khoan/yeu-cau/' + r.id);
  if (kept.length) notify(db, h.ownerId, 'booking', `${h.name ?? managedHome(db, h).name}: còn ${kept.length} yêu cầu đã chấp nhận, bạn vẫn cần đón khách.`, '/quan-ly/yeu-cau');
}
function setLock(db, admin, u, locked) {
  if (!!u.locked === locked) return;
  if (locked && u.role === 'admin') fail('Không thể khoá tài khoản quản trị viên.');
  u.locked = locked;
  (u.history ??= []).push({ id: id(), actorName: admin.name, actorId: admin.id, locked, changedAt: now() });
  if (locked) for (const h of db.properties.filter(h => h.ownerId === u.id)) unlist(db, h, 'locked', admin.id);
}
const countedReviews = (db, slug) => (db.reviews || []).filter(v => v.homestayId === slug && !v.hidden &&
  db.requests.some(r => r.id === v.bookingId && r.status === 'accepted'));
const features = [...new Set(catalogHomes.flatMap(h => h.amenities))].map((name, i) => ({ id: i + 1, name }));
const find = (rows, key) => rows.find(row => row.id === key) || fail('Không tìm thấy dữ liệu.');
const owned = (db, slug) => {
  const h = property(db, slug);
  const user = actor(db);
  if (user.role !== 'admin' && h.ownerId !== user.id) fail('Bạn không có quyền sửa homestay này.');
  return h;
};
function managedHome(db, h) {
  const seed = catalogHomes.find(item => item.slug === h.slug);
  const images = h.images ?? [seed?.image, ...(seed?.gallery ?? [])].filter(Boolean)
    .map((path, i) => ({ id: h.slug + '-' + i, path }));
  const amenities = h.amenities ?? seed?.amenities ?? [];
  const roomTypes = db.rooms.filter(r => r.slug === h.slug).map(r => ({ ...r, capacity: r.maxGuests }));
  const reviews=countedReviews(db,h.slug);
  return {
    ownerName: db.users.find(u => u.id === h.ownerId)?.name,
    ...seed, ...h, instantBook: h.instantBook ?? false, rating:average(reviews), reviewCount:reviews.length, id: h.slug, status: h.status ?? 'approved', area: areas.find(a => a.id === (h.areaId ?? seed?.areaId))?.name,
    hotline: h.hotline ?? '', email: h.email ?? find(db.users, h.ownerId).email,
    images, image: images[0]?.path ?? null, gallery: images.slice(1).map(i => i.path),
    amenities, amenityIds: features.filter(a => amenities.includes(a.name)).map(a => a.id),
    price: roomTypes.length ? Math.min(...roomTypes.map(r => r.price)) : null,
    priceTo: roomTypes.length ? Math.max(...roomTypes.map(r => r.price)) : null,
    roomTypes, maxGuests: Math.max(0, ...roomTypes.map(r => r.capacity)),
  };
}
export function publicHomes() {
  const db = read();
  return db.properties.filter(h => listed(db, h)).map(h => {
    const { hotline, email, phone, reason, ownerName, roomTypes, images, ...home } = managedHome(db, h);
    return withPhoto(home);
  });
}
// Cùng quy tắc với máy chủ: quản trị viên sửa thì giữ trạng thái duyệt và báo chủ nhà.
function edited(db, h) {
  const user = actor(db);
  if (user.role !== 'admin') return void (h.status = 'pending');
  audit(db, user, 'home.update', 'homestay', h.slug, h.name);
  if (published(h)) notify(db, h.ownerId, 'moderation', `Quản trị viên đã cập nhật homestay ${h.name}.`, '/quan-ly/homestay/' + h.slug);
}
function saveEdit(db, h) {
  edited(db, h);
  if (h.status === 'pending') delete h.reason;
  save(db);
  return managedHome(db, h);
}
function inventory(db, room, start, end) {
  // Ngày chủ nhà chặn được tính như phòng đã có khách.
  const stays = [...db.requests.filter(r => r.roomId === room.id && r.status === 'accepted'),
    ...(db.blocks || []).filter(b => b.roomTypeId === room.id).map(b => ({ checkIn: b.startDate, checkOut: b.endDate, rooms: b.rooms }))]
    .filter(r => r.checkIn < end && start < r.checkOut);
  const days = [...new Set(stays.flatMap(r => [r.checkIn, r.checkOut]))].sort();
  const spans = [];
  let available = room.quantity;
  for (const [i, day] of days.entries()) {
    if (day >= end || days[i + 1] <= start) continue;
    const occupied = stays.filter(r => r.checkIn <= day && day < r.checkOut).reduce((n,r)=>n+(r.rooms||1),0);
    if (occupied) spans.push({ start: day, end: days[i + 1], occupied });
    available = Math.min(available, room.quantity - occupied);
  }
  return { quantity: room.quantity, available, spans };
}
function requestInfo(db, r) {
  const h = property(db, r.slug);
  const review = db.reviews?.find(v=>v.bookingId===r.id);
  return { ...r, review,reviewId:review?.id, canReview:r.status==='accepted' && !review && r.checkOut<=todayVN(),
    guestPhone:r.guest.phone, note:r.guest.note, rooms: r.rooms||1, roomTypeId: r.roomId, homestayId: r.slug, homestayName: h.name,
    guestName: find(db.users,r.guestId).name, ownerName: db.users.find(u => u.id === r.ownerId)?.name, createdAt: r.history[0].at,
    history: r.history.map(({ status, at, reason }, index) => {
      const actorId = r.history[index].actorId ?? (['accepted', 'rejected'].includes(status) ? r.ownerId : r.guestId);
      return { actorId, actorName: find(db.users, actorId).name, changedAt: at, fromStatus: r.history[index - 1]?.status ?? null, toStatus: status, reason };
    }) };
}
function unreadCount(thread, userId) {
  return thread.messages.slice(thread.read?.[userId] || 0).filter(m => m.senderId !== userId).length;
}
export async function markRead(key, lastId) {
  const db = read();
  const user = actor(db);
  const thread = find(db.conversations, key);
  if (!participates(thread, user)) fail('Bạn không thuộc hội thoại.');
  thread.read ??= {};
  if ((thread.read[user.id] || 0) >= lastId) return;
  thread.read[user.id] = lastId;
  save(db);
}
function adminDB() {
  const db = read();
  actor(db, 'admin');
  return db;
}
const adminUser = u => ({ ...publicUser(u), locked: !!u.locked, createdAt: u.createdAt });
const conflict = message => { throw Object.assign(new Error(message), { status: 409 }); };
export const management = {
  async homes(admin) {
    const db = read();
    const user = actor(db, admin ? 'admin' : 'owner');
    return db.properties.filter(h => admin || h.ownerId === user.id).map(h => managedHome(db, h));
  },
  async home(key) {
    const db = read();
    return managedHome(db, owned(db, key));
  },
  async areas() { return areas; },
  async amenities() { return read().amenities ?? features; },
  async saveHome(key, { name, description, address, hotline, email, areaId }) {
    const db = read();
    const h = key ? owned(db, key) : { slug: id(), ownerId: actor(db, 'owner').id };
    if (!key) db.properties.push(h);
    Object.assign(h, { name, description, address, hotline, email, areaId });
    return saveEdit(db, h);
  },
  async createPartnerHome({ ownerId, ownerName, ownerEmail, ownerPhone, name, description, address, hotline, email, areaId }) {
    const db = adminDB(), admin = actor(db);
    let owner, inviteLink;
    if (ownerId === 'new') {
      const address = ownerEmail.trim().toLowerCase();
      if (!ownerName.trim() || !validEmail(address)) fail('Nhập họ tên và email hợp lệ của đối tác.');
      checkPhone(ownerPhone);
      if (db.users.some(u => u.email === address)) conflict('Email này đã có tài khoản.');
      const token = id() + id();
      // hash không khớp mật khẩu nào cho tới khi đối tác tự đặt qua đường dẫn.
      owner = { id: id(), name: ownerName.trim(), email: address, phone: ownerPhone ? normalizePhone(ownerPhone) : undefined, role: 'owner',
        salt: id(), hash: '-', createdAt: now(), reset: { token, until: Date.now() + 7 * 86400000 } };
      inviteLink = '/dat-lai-mat-khau?token=' + token;
      db.users.push(owner);
      audit(db, admin, 'user.create', 'user', owner.id, address);
    } else owner = db.users.find(u => u.id === ownerId && u.role === 'owner' && !u.locked) ?? fail('Chủ homestay không tồn tại hoặc đã bị khoá.');
    const h = { slug: id(), ownerId: owner.id, name, description, address, hotline, email, areaId, status: 'pending' };
    db.properties.push(h);
    audit(db, admin, 'home.create', 'homestay', h.slug, name);
    notify(db, owner.id, 'moderation', `Quản trị viên đã thêm homestay ${name} cho bạn.`, '/quan-ly/homestay/' + h.slug);
    save(db);
    return { ...managedHome(db, h), inviteLink };
  },
  async setAmenities(key, ids) {
    const db = read();
    const h = owned(db, key);
    h.amenities = ids.map(i => find(features, i).name);
    for (const room of db.rooms) if (room.slug === key) room.amenities = h.amenities;
    return saveEdit(db, h);
  },
  async saveRoom(slug, key, { name, capacity, price, quantity }) {
    const db = read();
    const h = owned(db, slug);
    const types = db.rooms.filter(r => r.slug === slug);
    if (types.some(r => r.name === name && r.id !== key)) conflict('Tên loại phòng đã tồn tại.');
    const room = key ? find(types, key) : { id: id(), slug };
    if (key && (inventory(db, room, '', '9999-12-31').available + quantity < room.quantity ||
      db.requests.some(r => r.roomId === key && canCancel(r.status) && r.guests > capacity*(r.rooms||1) || r.roomId===key && canCancel(r.status) && (r.rooms||1)>quantity)))
      conflict('Số phòng hoặc sức chứa xung đột với yêu cầu hiện tại.');
    Object.assign(room, { name, maxGuests: capacity, price, quantity, amenities: managedHome(db, h).amenities });
    if (!key) db.rooms.push(room);
    saveEdit(db, h);
    return room;
  },
  async deleteRoom(key) {
    const db = read();
    const h = owned(db, find(db.rooms, key).slug);
    if (db.requests.some(r => r.roomId === key)) conflict('Không thể xoá phòng đã có yêu cầu.');
    db.rooms = db.rooms.filter(r => r.id !== key);
    saveEdit(db, h);
  },
  async upload(key, file) {
    const path = await imageData(file);
    const db = read();
    const h = owned(db, key);
    h.images = [...managedHome(db, h).images, { id: id(), path }];
    saveEdit(db, h);
  },
  async replaceImage(key,file) {
    const path=await imageData(file);
    const db=read();
    const h=db.properties.find(item=>managedHome(db,item).images.some(i=>i.id===key));
    owned(db,h?.slug);
    h.images=managedHome(db,h).images.map(i=>i.id===key?{...i,path}:i);
    saveEdit(db,h);
    return {id:key,path};
  },
  async deleteHome(key) {
    const db=read();
    owned(db,key);
    if([...db.requests,...db.conversations].some(x=>x.slug===key)) conflict('Không thể xoá vì còn dữ liệu liên quan.');
    db.properties=db.properties.filter(h=>h.slug!==key);
    db.rooms=db.rooms.filter(r=>r.slug!==key);
    save(db);
    return {id:key};
  },
  async deleteImage(key) {
    const db = read();
    const h = db.properties.find(item => managedHome(db, item).images.some(i => i.id === key));
    owned(db, h?.slug);
    h.images = managedHome(db, h).images.filter(i => i.id !== key);
    saveEdit(db, h);
  },
  async availability(key, start, end) {
    const db = read();
    const room = find(db.rooms, key);
    owned(db, room.slug);
    return inventory(db, room, start, end);
  },
  async conversations() {
    const db = read(), user = actor(db);
    if (user.role === 'admin') fail('Bạn không có quyền xem hội thoại.');
    return db.conversations.filter(t => participates(t, user)).map(t => ({
      id: t.id, homestayName: property(db, t.slug).name,
      guestName: find(db.users, t.guestId).name, ownerName: find(db.users, t.ownerId).name,
    }));
  },
  async bookingConversation(key) {
    const db = read(), user = actor(db, 'owner');
    const { guestId, slug } = find(db.requests.filter(r => r.ownerId === user.id), key);
    owned(db, slug);
    if (find(db.users, guestId).role !== 'guest') conflict('Tài khoản này không còn là khách hàng.');
    let thread = db.conversations.find(t => t.guestId === guestId && t.slug === slug);
    if (!thread) {
      thread = { id: id(), guestId, slug, ownerId: user.id, messages: [] };
      db.conversations.unshift(thread);
      save(db);
    }
    return { id: thread.id };
  },
  async saveSiteSettings({ season }) {
    const db = adminDB();
    if (season !== 'auto' && !Object.hasOwn(seasons, season)) fail('Giao diện mùa không hợp lệ.');
    db.season = season;
    audit(db, actor(db), 'settings.update', null, null, 'Giao diện mùa: ' + (seasons[season] ?? 'Tự động theo tháng'));
    save(db);
    return { season };
  },
  async commissions(month) {
    const db = adminDB(), payments = db.commissionPayments ?? [], months = {};
    const stays = commissionStays(db);
    for (const s of stays.filter(s => s.checkOut <= todayVN())) {
      const row = months[s.month] ??= { month: s.month, amount: 0, paid: 0 };
      row.amount += s.commission;
      if (payments.some(p => p.homestayId === s.homestayId && p.month === s.month)) row.paid += s.commission;
    }
    return { month, rate: db.commissionRate ?? 10, stays: stays.filter(s => s.month === month),
      payments: payments.filter(p => p.month === month),
      months: Object.values(months).sort((a, b) => a.month.localeCompare(b.month)) };
  },
  async setCommissionRate(rate) {
    const db = adminDB();
    if (!Number.isInteger(rate) || rate < 0 || rate > 50) fail('Tỷ lệ hoa hồng phải là số nguyên từ 0 đến 50.');
    audit(db, actor(db), 'commission.rate', null, null, `${db.commissionRate ?? 10}% → ${rate}%`);
    db.commissionRate = rate;
    save(db);
    return { rate };
  },
  async markCommission(homestayId, month, paid) {
    const db = adminDB(), user = actor(db);
    if (month >= todayVN().slice(0, 7)) fail('Chỉ ghi nhận hoa hồng của tháng đã kết thúc.');
    const amount = commissionStays(db).filter(s => s.homestayId === homestayId && s.month === month).reduce((n, s) => n + s.commission, 0);
    if (paid && !amount) fail('Homestay không có hoa hồng trong tháng này.');
    db.commissionPayments = (db.commissionPayments ?? []).filter(p => p.homestayId !== homestayId || p.month !== month);
    if (paid) db.commissionPayments.push({ homestayId, month, amount, paidAt: now(), actorName: user.name });
    audit(db, user, paid ? 'commission.paid' : 'commission.unpaid', 'homestay', homestayId,
      `${property(db, homestayId).name} · ${month.split('-').reverse().join('/')} · ${amount.toLocaleString('vi-VN')} ₫`);
    save(db);
    return { homestayId, month, paid, amount };
  },
  async announcements() { return adminDB().announcements ?? []; },
  async createAnnouncement({ title, audience, link }) {
    const db = adminDB(), sender = actor(db);
    if (typeof title !== 'string' || !title.trim() || title.length > 200 || title.includes('\0'))
      fail('Tiêu đề phải có từ 1 đến 200 ký tự.');
    if (!['all', 'guest', 'owner'].includes(audience)) fail('Đối tượng nhận thông báo không hợp lệ.');
    if (link != null && link !== '' && (typeof link !== 'string' || !/^\/(?!\/)[^\\\s\x00-\x1f]*$/.test(link)))
      fail('Liên kết phải là đường dẫn nội bộ bắt đầu bằng một dấu /.');
    const recipients = db.users.filter(u => !u.locked && (audience === 'all' || u.role === audience));
    const row = { id: id(), senderId: sender.id, senderName: sender.name, audience,
      title: title.trim(), link: link || null, recipientCount: recipients.length, createdAt: now() };
    for (const user of recipients) notify(db, user.id, 'system', row.title, row.link);
    (db.announcements ??= []).unshift(row);
    audit(db, sender, 'announcement.create', 'announcement', row.id, row.title);
    save(db);
    return row;
  },
  async bookings(admin, signal, params) {
    const db = read();
    const user = actor(db, admin ? 'admin' : undefined);
    if(!admin && user.role==='admin')fail('Bạn không có quyền xem yêu cầu này.');
    const rows = db.requests.filter(r => admin || (user.role === 'owner' ? r.ownerId : r.guestId) === user.id).map(r => requestInfo(db, r));
    return params ? filterBookings(rows, params) : rows;
  },
  async bookingPage(admin, params) { return bookingPage(await management.bookings(admin), params); },
  async booking(admin, key) { return find(await management.bookings(admin), key); },
  async decide(key, status, reason) {
    const db = read();
    const r = find(db.requests, key);
    const h = owned(db, r.slug);
    if (r.status !== 'pending' || !['accepted', 'rejected'].includes(status)) conflict('Trạng thái không hợp lệ.');
    if (status === 'accepted') {
      if (r.checkIn < todayVN()) fail('Ngày nhận phòng đã qua nên không thể chấp nhận yêu cầu này.');
      if (!published(h)) conflict('Homestay chưa được duyệt.');
      if (inventory(db, find(db.rooms, r.roomId), r.checkIn, r.checkOut).available < (r.rooms||1))
        conflict('Đã đủ phòng cho khoảng ngày này');
    }
    recordDecision(db, r, status, reason);
    save(db);
    return requestInfo(db, r);
  },
  async unread() {
    const db = read();
    const user = actor(db);
    return db.conversations.filter(t => participates(t, user)).reduce((n, t) => n + unreadCount(t, user.id), 0);
  },
  async stats() {
    const db = adminDB();
    const count = (rows, field) => rows.reduce((acc, row) => {
      const key = row[field] ?? 'approved';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
    const reported = db.users.flatMap(u => u.reports || []);
    return { counts: { reports: reported.length }, reports: count(reported, 'status'),
      reportedReviews: new Set(openReviewReports(db)).size, users: count(db.users, 'role'), homestays: count(db.properties, 'status'), bookings: count(db.requests, 'status') };
  },
  async userPage({ q, role, locked, sort, page, limit } = {}) {
    const db = adminDB();
    const all = db.users.map(u => ({ ...adminUser(u),
      homeCount: db.properties.filter(h => h.ownerId === u.id).length,
      requestCount: db.requests.filter(r => r.guestId === u.id).length }));
    const rows = all.filter(u => (!role || u.role === role) && (!locked || String(Number(u.locked)) === String(locked)) && matchText([u.name, u.email], q));
    if (sort === 'name') rows.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    if (sort === 'recent') rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const counts = { total: all.length, guest: 0, owner: 0, admin: 0, locked: all.filter(u => u.locked).length };
    for (const u of all) counts[u.role]++;
    return { ...paginate(rows, { page, limit }), counts };
  },
  async user(key) {
    const db = adminDB();
    const user = find(db.users, key);
    return { ...adminUser(user), history: user.history ?? [],
      requestCount: db.requests.filter(r => [r.ownerId, r.guestId].includes(key)).length,
      homes: db.properties.filter(h => h.ownerId === key).map(h => managedHome(db, h)) };
  },
  async lock(key, locked) {
    const db = adminDB();
    const admin = actor(db);
    if (key === admin.id) fail('Không thể tự khoá tài khoản.');
    const u = find(db.users, key);
    const changed = !!u.locked !== locked;
    setLock(db, admin, u, locked);
    // Chỉ ghi khi thật sự đổi, như API; đường xử lý vi phạm đã có nhật ký report.* riêng nên không ghi ở đây.
    if (changed) audit(db, admin, locked ? 'user.lock' : 'user.unlock', 'user', key, u.email);
    save(db);
    return adminUser(u);
  },
  async log(signal, { q, status, actor: by, home, from, to } = {}) {
    return (adminDB().log ?? []).filter(r => (!home || r.homestayId === home) && (!status || r.status === status) && (!by || String(r.actorId) === String(by)) &&
      (!from || vnDay(r.changedAt) >= from) && (!to || vnDay(r.changedAt) <= to) && matchText([r.actorName, r.homestayName, r.reason], q));
  },
  async logPage(params = {}) {
    const actors = [...new Map((adminDB().log ?? []).map(r => [r.actorId, { id: r.actorId, name: r.actorName }])).values()];
    return { ...paginate(await management.log(undefined, params), params), actors };
  },
  async moderate(key, status, reason) {
    const db = adminDB();
    const h = property(db, key);
    const admin = actor(db);
    if (!['approved', 'rejected', 'hidden'].includes(status)) fail('Trạng thái không hợp lệ.');
    if (status !== 'approved' && ['approved', 'pending'].includes(h.status ?? 'approved')) unlist(db, h, status, admin.id);
    Object.assign(h, { status, reason });
    notify(db,h.ownerId,'moderation','Kết quả kiểm duyệt · '+h.name+(reason?' · '+reason:''),'/quan-ly/homestay/'+key);
    (db.log ??= []).unshift({ id: id(), actorId: admin.id, actorName: admin.name, homestayId: key,
      homestayName: h.name, status, reason, changedAt: now() });
    save(db);
    return managedHome(db, h);
  },
  async blocks(roomId) {
    const db = read();
    owned(db, find(db.rooms, roomId).slug);
    return (db.blocks || []).filter(b => b.roomTypeId === roomId).sort((a, b) => a.startDate.localeCompare(b.startDate));
  },
  async addBlock(roomId, { startDate, endDate, rooms, reason, note }) {
    const db = read();
    const room = find(db.rooms, roomId);
    owned(db, room.slug);
    const error = dateError({ checkIn: startDate, checkOut: endDate }, '0000-01-01');
    if (error) fail(error);
    if (!['bao_tri', 'dung_rieng', 'khac'].includes(reason)) fail('Lý do chặn không hợp lệ.');
    rooms = Number(rooms);
    if (!Number.isInteger(rooms) || rooms < 1 || rooms > room.quantity) fail('Số phòng chặn không hợp lệ.');
    const free = inventory(db, room, startDate, endDate).available;
    if (free < rooms) conflict(`Chỉ còn ${free} phòng trống trong khoảng này, không thể chặn ${rooms} phòng.`);
    const block = { id: id(), roomTypeId: roomId, startDate, endDate, rooms, reason, note: note || null, createdAt: now() };
    (db.blocks ??= []).push(block);
    save(db);
    return block;
  },
  async removeBlock(key) {
    const db = read();
    const block = find(db.blocks || [], key);
    owned(db, find(db.rooms, block.roomTypeId).slug);
    db.blocks = db.blocks.filter(b => b.id !== key);
    save(db);
    return { id: key };
  },
  async settings(key, fields) {
    const db = read();
    const h = owned(db, key);
    for (const k of ['checkIn', 'checkOut']) if (fields[k] !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(fields[k])) fail('Giờ phải có dạng HH:MM.');
    for (const k of ['paused', 'instantBook'])
      if (fields[k] !== undefined && typeof fields[k] !== 'boolean') fail(`Trường ${k} phải là true hoặc false.`);
    const old = managedHome(db, h);
    const changed = ['rules', 'cancellation'].some(k => fields[k] !== undefined && fields[k] !== (old[k] ?? ''));
    for (const k of ['paused', 'instantBook', 'checkIn', 'checkOut', 'rules', 'cancellation']) if (fields[k] !== undefined) h[k] = fields[k];
    if (actor(db).role === 'admin' || (changed && old.status === 'approved')) edited(db, h);
    save(db);
    return managedHome(db, h);
  },
  async quickReplies() {
    const db = read();
    const user = actor(db, 'owner');
    return user.quickReplies ??= [
      { id: id(), title: 'Còn phòng', body: 'Chào bạn, ngày bạn chọn nhà mình còn phòng. Bạn gửi yêu cầu đặt chỗ để mình xác nhận nhé.' },
    ];
  },
  async saveQuickReply(key, { title, body }) {
    const db = read();
    const user = actor(db, 'owner');
    if (!title?.trim() || title.length > 100 || !body?.trim() || body.length > 1000) fail('Cần tiêu đề (≤100 ký tự) và nội dung (≤1000 ký tự).');
    const rows = user.quickReplies ??= [];
    const row = key ? find(rows, key) : { id: id(), createdAt: now() };
    Object.assign(row, { title: title.trim(), body: body.trim() });
    if (!key) rows.push(row);
    save(db);
    return row;
  },
  async deleteQuickReply(key) {
    const db = read();
    const user = actor(db, 'owner');
    find(user.quickReplies || [], key);
    user.quickReplies = user.quickReplies.filter(r => r.id !== key);
    save(db);
    return { id: key };
  },
  async setRole(key, role) {
    const db = adminDB();
    const admin = actor(db);
    if (key === admin.id) fail('Bạn không thể tự đổi vai trò của mình.');
    if (!['guest', 'owner', 'admin'].includes(role)) fail('Vai trò không hợp lệ.');
    const u = find(db.users, key);
    if (u.role === 'owner' && db.properties.some(h => h.ownerId === key)) conflict('Chủ homestay còn homestay nên không thể đổi vai trò.');
    if (u.role === 'guest' && (db.requests.some(r => r.guestId === key && ['pending', 'accepted'].includes(r.status) && r.checkOut > todayVN()) || db.conversations.some(c => c.guestId === key)))
      conflict('Khách còn yêu cầu đặt chỗ hoặc hội thoại nên không thể đổi vai trò.');
    audit(db, admin, 'user.role', 'user', key, `${u.email}: ${u.role} → ${role}`);
    u.role = role;
    save(db);
    return adminUser(u);
  },
  async forceLogout(key) {
    const db = adminDB();
    const admin = actor(db);
    if (key === admin.id) fail('Bạn không thể tự buộc đăng xuất.');
    const u = find(db.users, key);
    audit(db, admin, 'user.logout', 'user', key, u.email);
    save(db);
    // shortcut: bản demo tĩnh không có phiên trên máy chủ, chỉ ghi nhật ký.
    return { id: key, sessions: 0 };
  },
  async auditAll({ q, action, from, to } = {}) {
    return (adminDB().audit ?? []).filter(r => (!action || r.action === action) &&
      (!from || vnDay(r.createdAt) >= from) && (!to || vnDay(r.createdAt) <= to) && matchText([r.actorName, r.detail, r.ip], q));
  },
  async audit(params = {}) {
    return paginate(await management.auditAll(params), params);
  },
  async violations({ status, type, reason, page, limit } = {}) {
    const all = allViolations();
    const rows = all.filter(r => (!status || r.status === status) && (!type || r.targetType === type) && (!reason || r.reason === reason));
    const counts = {};
    for (const r of all) counts[r.status] = (counts[r.status] || 0) + 1;
    return { ...paginate(rows, { page, limit }), counts };
  },
  async violation(key) {
    const rows = allViolations();
    const row = find(rows, key);
    return { ...row, related: rows.filter(r => r.id !== key && r.targetType === row.targetType && r.targetId === row.targetId) };
  },
  async handleViolation(key, { status, action = 'none', resolution = '' }) {
    const db = adminDB();
    const admin = actor(db);
    const owner = db.users.find(u => (u.reports || []).some(r => r.id === key));
    const report = owner && find(owner.reports, key);
    if (!report) fail('Không tìm thấy dữ liệu.');
    if (!['processing', 'resolved', 'dismissed'].includes(status)) fail('Trạng thái xử lý không hợp lệ.');
    if (['resolved', 'dismissed'].includes(report.status)) fail('Báo cáo này đã được xử lý xong.');
    if (status !== 'resolved' && action !== 'none') fail('Chỉ ẩn nội dung hoặc khoá người dùng khi xử lý báo cáo.');
    resolution = resolution.trim();
    if (status !== 'processing' && !resolution) fail('Cần ghi kết quả xử lý.');
    const target = violationInfo(db, owner, report).target;
    if (action === 'hide') {
      if (report.targetType === 'homestay') {
        const h = property(db, report.targetId);
        if (['approved', 'pending'].includes(h.status ?? 'approved')) unlist(db, h, 'hidden', admin.id);
        Object.assign(h, { status: 'hidden', reason: resolution });
      }
      else if (report.targetType === 'review') Object.assign(find(db.reviews || [], report.targetId), { hidden: 1, hiddenReason: resolution });
      else (db.hiddenMessages ??= []).push(report.targetId);
    }
    if (action === 'lock' && target?.ownerId) {
      const u = find(db.users, target.ownerId);
      setLock(db, admin, u, true);
    }
    Object.assign(report, { status, resolution: resolution || null, handledAt: now(), handlerName: admin.name });
    notify(db, owner.id, 'report', `Báo cáo đã ${({ processing: 'được tiếp nhận', resolved: 'được xử lý', dismissed: 'bị bác bỏ' })[status]}${resolution ? ': ' + resolution : ''}.`, '/tai-khoan/bao-cao');
    audit(db, admin, 'report.' + status, 'report', key, resolution);
    save(db);
    return violationInfo(db, owner, report);
  },
  async saveAmenity(key, { name, category }) {
    const db = adminDB();
    if (!name?.trim() || name.length > 60) fail('Tên cần từ 1 đến 60 ký tự.');
    if (!['Dịch vụ', 'Sinh hoạt', 'Ẩm thực'].includes(category)) fail('Nhóm tiện nghi không hợp lệ.');
    const rows = db.amenities ??= features.map(f => ({ ...f }));
    if (rows.some(a => a.id !== key && a.name.toLowerCase() === name.trim().toLowerCase())) conflict('Tên đã tồn tại.');
    const row = key ? find(rows, key) : { id: Math.max(0, ...rows.map(a => a.id)) + 1 };
    Object.assign(row, { name: name.trim(), category });
    if (!key) rows.push(row);
    save(db);
    return row;
  },
  async deleteAmenity(key) {
    const db = adminDB();
    const rows = db.amenities ??= features.map(f => ({ ...f }));
    const row = find(rows, key);
    if (db.properties.some(h => managedHome(db, h).amenities.includes(row.name))) conflict('Không thể xóa vì còn dữ liệu liên quan.');
    db.amenities = rows.filter(a => a.id !== key);
    save(db);
    return { id: key };
  },
  async backups() { adminDB(); return []; },
  async createBackup() { adminDB(); fail('Bản demo tĩnh lưu dữ liệu trong trình duyệt nên không tạo được bản sao lưu máy chủ.'); },
  async downloadBackup() { fail('Bản demo tĩnh không có bản sao lưu máy chủ.'); },
};
// Cùng cách tính với backend/src/commission.js; yêu cầu mẫu cũ chưa có tỷ lệ thì dùng 10%.
function commissionStays(db) {
  return db.requests.filter(r => r.status === 'accepted').map(r => {
    const { id, homestayId, homestayName, ownerName, guestName, roomName, rooms, checkIn, checkOut, price } = requestInfo(db, r);
    const rate = r.commissionRate ?? 10;
    const total = price * rooms * (Date.parse(checkOut) - Date.parse(checkIn)) / 86400000;
    return { id, homestayId, homestayName, ownerName, guestName, roomName, rooms, checkIn, checkOut, total, rate,
      month: checkOut.slice(0, 7), commission: Math.round(total * rate / 100) };
  }).sort((a, b) => b.checkOut.localeCompare(a.checkOut));
}
function allViolations() {
  const db = adminDB();
  return db.users.flatMap(u => (u.reports || []).map(r => violationInfo(db, u, r))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
function audit(db, actorUser, action, targetType, targetId, detail) {
  (db.audit ??= []).unshift({ id: id(), actorId: actorUser.id, actorName: actorUser.name, action, targetType, targetId, detail, ip: '', createdAt: now() });
}
function violationInfo(db, reporter, r) {
  let target = null;
  if (r.targetType === 'homestay') {
    const h = db.properties.find(p => p.slug === r.targetId);
    if (h) target = { id: h.slug, title: h.name, content: managedHome(db, h).description, ownerId: h.ownerId, hidden: h.status === 'hidden' ? 1 : 0 };
  } else if (r.targetType === 'review') {
    const v = (db.reviews || []).find(x => x.id === r.targetId);
    if (v) target = { id: v.id, title: property(db, v.homestayId)?.name, content: v.comment, ownerId: v.guestId, hidden: v.hidden ? 1 : 0 };
  } else {
    for (const t of db.conversations) t.messages.forEach((m, i) => {
      if (t.id + '-' + (i + 1) === r.targetId) target = { id: r.targetId, title: 'Tin nhắn', content: m.text, ownerId: m.senderId,
        hidden: (db.hiddenMessages || []).includes(r.targetId) ? 1 : 0 };
    });
  }
  if (target?.ownerId) target.ownerName = db.users.find(u => u.id === target.ownerId)?.name;
  return { ...r, reporterId: reporter.id, reporterName: reporter.name, target };
}

// Các trường mới được khởi tạo khi dùng để giữ dữ liệu của bản demo trước.
function notify(db, userId, type, title, link) {
  (find(db.users,userId).notifications ??= []).unshift({id:id(),type,title,link,createdAt:now(),readAt:null});
}
function imageData(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || !file.size || file.size>5*1024*1024) fail('Chỉ chấp nhận ảnh JPG, PNG hoặc WebP tối đa 5 MB.');
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('Không đọc được ảnh.'));
    reader.readAsDataURL(file);
  });
}
function strong(password) {
  if (password.trim().length<8 || password.length>128 || !/[a-z]/i.test(password) || !/\d/.test(password)) fail('Mật khẩu cần 8–128 ký tự, có cả chữ và số.', 'password');
}
const matches = async (u,p) => u.hash ? await passwordHash(p,u.salt)===u.hash : p===demoPassword;
function checkPhone(phone) {
  const error = phone && phoneError(phone);
  if(error) fail(error);
}
export async function updateProfile({name,phone}) {
  const db=read(),user=actor(db);
  if(name!==undefined){
    if(!name.trim()||name.length>100) fail('Họ tên cần từ 1 đến 100 ký tự.');
    user.name=name.trim();
  }
  if(phone!==undefined){checkPhone(phone);user.phone=normalizePhone(phone);}
  save(db);
  return publicUser(user);
}
export async function updateAvatar(file) {
  const avatar=await imageData(file),db=read(),user=actor(db);
  user.avatar=avatar;save(db);return publicUser(user);
}
export async function loginHistory(){return actor(read()).logins||[];}
async function setPassword(user,password,token) {
  strong(password);
  const salt=id(),hash=await passwordHash(password,salt);
  const db=read(),u=find(db.users,user.id);
  if(token && (u.reset?.token!==token || u.reset.until<=Date.now())) fail('Đường dẫn đặt lại đã hết hạn hoặc đã được dùng.');
  if(!token && actor(db).id!==u.id) fail('Phiên đăng nhập đã thay đổi.');
  Object.assign(u,{salt,hash});
  delete u.reset;
  if(token && db.session===u.id)db.session=null;
  notify(db,u.id,'security','Mật khẩu tài khoản vừa được thay đổi.','/tai-khoan');
  save(db);return {success:true};
}
export async function changePassword({currentPassword,newPassword}) {
  const user=actor(read());
  if(!await matches(user,currentPassword)) fail('Mật khẩu hiện tại không đúng.');
  if(currentPassword===newPassword)fail('Mật khẩu mới phải khác mật khẩu cũ.');
  return setPassword(user,newPassword);
}
export async function forgotPassword(email) {
  const db=read(),u=db.users.find(x=>x.email===email.trim().toLowerCase()&&!x.locked);
  const result={message:'Nếu email có trong hệ thống, đường dẫn đặt lại mật khẩu đã được gửi.'};
  if(u){
    u.reset={token:id()+id(),until:Date.now()+1800000};
    result.demoLink='/dat-lai-mat-khau?token='+u.reset.token;save(db);
  }
  return result;
}
export async function resetPassword(token,password) {
  const u=read().users.find(x=>token && x.reset?.token===token && x.reset.until>Date.now());
  if(!u)fail('Đường dẫn đặt lại đã hết hạn hoặc đã được dùng.');
  return setPassword(u,password,token);
}
export async function recentViews(){
  const u=actor(read()),homes=publicHomes();
  return recentlyViewed(u.id).map(slug=>homes.find(h=>h.slug===slug)).filter(Boolean);
}
export async function recordView(slug){recordVisit(actor(read()).id,slug);}
export async function clearViews(){clearVisits(actor(read()).id);}
export async function favorites(){
  const u=actor(read()),homes=publicHomes();
  return (u.favorites||[]).map(key=>homes.find(h=>h.slug===key)||{id:key,unavailable:true});
}
export async function mergeFavorites(slugs){
  const db=read(),u=actor(db);
  u.favorites=[...new Set([...(u.favorites||[]),...slugs.filter(s=>db.properties.some(h=>h.slug===s&&listed(db,h)))])];
  save(db);return {success:true};
}
export async function setFavorite(key,active){
  const db=read(),u=actor(db);
  if(active&&!listed(db,property(db,key)))fail('Không tìm thấy homestay.');
  u.favorites=(u.favorites||[]).filter(s=>s!==key);
  if(active)u.favorites.unshift(key);
  save(db);return {homestayId:key,favorite:active};
}
export async function notifications(limit=100){
  const rows=actor(read()).notifications||[];
  return {data:rows.slice(0,limit),unread:rows.filter(n=>!n.readAt).length};
}
export async function readNotification(key){
  const db=read();find(actor(db).notifications||[],key).readAt??=now();save(db);return {id:key};
}
export async function readAllNotifications(){
  const db=read();for(const n of actor(db).notifications||[])n.readAt??=now();save(db);return {success:true};
}
export async function reports(){
  const db=read(),u=actor(db);
  return (u.reports||[]).map(r=>{const t=violationInfo(db,u,r).target;return {...r,targetName:r.targetType==='message'?t?.ownerName:t?.title};});
}
export async function report({targetType,targetId,reason,description}){
  const db=read(),u=actor(db),rows=u.reports??=[];
  const valid={homestay:()=>published(property(db,targetId)),review:()=>!find(db.reviews||[],targetId).hidden,
    message:()=>db.conversations.some(t=>participates(t,u)&&t.messages.some((m,i)=>t.id+'-'+(i+1)===targetId&&m.senderId!==u.id))};
  if(!valid[targetType]?.())fail('Không tìm thấy dữ liệu.');
  if(reason==='khac'&&!description?.trim())fail('Vui lòng mô tả khi chọn lý do khác.');
  if(rows.some(r=>r.targetType===targetType&&r.targetId===targetId&&['new','processing'].includes(r.status)))fail('Bạn đã báo cáo nội dung này, quản trị viên đang xử lý.');
  const row={id:id(),targetType,targetId,reason,description,status:'new',createdAt:now()};
  rows.unshift(row);save(db);return row;
}
export async function editRequest(key,fields){
  const db=read(),u=actor(db,'guest'),r=find(db.requests,key);
  if(r.guestId!==u.id)fail('Bạn không có quyền sửa yêu cầu này.');
  if(r.status!=='pending')conflict('Chỉ sửa được yêu cầu đang chờ xử lý.');
  const {roomTypeId=r.roomId,checkIn=r.checkIn,checkOut=r.checkOut,guests=r.guests,rooms=r.rooms||1,phone=r.guest.phone,note=r.guest.note}=fields;
  checkPhone(phone);
  // Chỉ sửa SĐT/ghi chú thì không kiểm tra lại ngày và phòng.
  if(roomTypeId!==r.roomId||checkIn!==r.checkIn||checkOut!==r.checkOut||guests!==r.guests||rooms!==(r.rooms||1)){
    const room=find(db.rooms,roomTypeId);
    if(room.slug!==r.slug||!listed(db,property(db,r.slug))) fail('Chỉ chọn loại phòng của cùng homestay đã duyệt.');
    const error=dateError({checkIn,checkOut})||stayLimitError(checkIn,checkOut);if(error)fail(error);
    if(!Number.isInteger(guests)||!Number.isInteger(rooms)||rooms<1||guests<1||guests>room.maxGuests*rooms||rooms>room.quantity)fail('Số phòng hoặc số khách vượt sức chứa.');
    if(inventory(db,room,checkIn,checkOut).available<rooms)conflict('Không còn đủ phòng trong thời gian này.');
    ensureNotDuplicate(db,u.id,roomTypeId,checkIn,checkOut,key);
    const price=roomTypeId!==r.roomId||checkIn!==r.checkIn||checkOut!==r.checkOut?room.price:r.price;
    const nights=(Date.parse(checkOut)-Date.parse(checkIn))/86400000;
    Object.assign(r,{roomId:room.id,roomName:room.name,checkIn,checkOut,guests,rooms,nights,price,total:price*nights*rooms});
  }
  Object.assign(r.guest,{phone:normalizePhone(phone),note});
  r.history.push({status:'pending',at:now(),reason:'Khách sửa yêu cầu'});
  notify(db,r.ownerId,'booking','Khách đã sửa yêu cầu #'+key,'/quan-ly/yeu-cau/'+key);
  save(db);return requestInfo(db,r);
}
const average=rows=>rows.length?Math.round(rows.reduce((n,v)=>n+v.rating,0)*10/rows.length)/10:null;
function reviewFields({rating,comment}){
  if(!Number.isInteger(rating)||rating<1||rating>5||!comment?.trim()||comment.length>2000)fail('Chọn 1–5 sao và nhập nhận xét từ 1 đến 2.000 ký tự.');
  return {rating,comment:comment.trim()};
}
export async function createReview(key,fields){
  const db=read(),u=actor(db,'guest'),r=find(db.requests,key);
  if(r.guestId!==u.id||r.status!=='accepted'||r.checkOut>todayVN())fail('Chỉ đánh giá được sau khi kết thúc kỳ lưu trú đã được chấp nhận.');
  if(db.reviews?.some(v=>v.bookingId===key))conflict('Bạn đã đánh giá yêu cầu này.');
  const v={...reviewFields(fields),id:id(),createdAt:now(),hidden:0,guestId:u.id,guestName:u.name,bookingId:key,ownerId:r.ownerId,homestayId:r.slug,homestayName:property(db,r.slug).name};
  (db.reviews??=[]).unshift(v);
  notify(db,r.ownerId,'review','Đánh giá mới cho '+v.homestayName,'/quan-ly/danh-gia');
  save(db);return v;
}
export async function homeReviews(key){
  const db=read(),home=db.properties.find(h=>h.slug===key);
  const data=(home&&listed(db,home)?countedReviews(db,key):[]).map(({hiddenReason,guestId,bookingId,...v})=>v);
  return {data,summary:{average:average(data),count:data.length}};
}
export async function ownerReviews(){
  const db=read(),u=actor(db,'owner');return (db.reviews||[]).filter(v=>v.ownerId===u.id);
}
const openReviewReports=db=>db.users.flatMap(u=>u.reports||[]).filter(r=>r.targetType==='review'&&['new','processing'].includes(r.status)).map(r=>r.targetId);
export async function adminReviews({view,home,rating,q,page,limit}={}){
  const db=adminDB(),open=openReviewReports(db);
  const all=(db.reviews||[]).map(v=>({...v,reportCount:open.filter(id=>id===v.id).length}));
  const rows=all.filter(r=>(!view||(view==='reported'?r.reportCount>0:!!r.hidden))&&(!home||String(r.homestayId)===String(home))&&(!rating||r.rating===+rating)&&matchText([r.homestayName,r.guestName,r.comment],q));
  return {...paginate(rows,{page,limit}),counts:{total:all.length,reported:all.filter(r=>r.reportCount>0).length,hidden:all.filter(r=>r.hidden).length},
    homes:[...new Map(all.map(r=>[r.homestayId,{id:r.homestayId,name:r.homestayName}])).values()]};
}
export async function editReview(key,fields){
  const db=read(),v=find(db.reviews||[],key);
  if(actor(db,'guest').id!==v.guestId)fail('Bạn không có quyền sửa đánh giá.');
  if(Date.now()-Date.parse(v.createdAt)>7*86400000)conflict('Chỉ sửa được đánh giá trong 7 ngày.');
  Object.assign(v,reviewFields({...v,...fields}),{updatedAt:now()});save(db);return v;
}
export async function replyReview(key,reply){
  const db=read(),v=find(db.reviews||[],key);
  if(actor(db,'owner').id!==v.ownerId||!reply.trim()||reply.length>2000)fail('Không thể gửi phản hồi.');
  Object.assign(v,{reply:reply.trim(),repliedAt:now()});
  notify(db,v.guestId,'review','Chủ nhà đã phản hồi đánh giá của bạn.','/tai-khoan/danh-gia');save(db);return v;
}
export async function moderateReview(key,hidden,reason){
  const db=adminDB(),v=find(db.reviews||[],key);
  if(hidden&&!reason?.trim())fail('Cần nhập lý do khi ẩn đánh giá.');
  Object.assign(v,{hidden:Number(hidden),hiddenReason:hidden?reason.trim():null});save(db);return v;
}

export async function updateRequestStatus(key, status, reason) {
  return status === 'cancelled' ? cancelRequest(key, reason) : management.decide(key, status, reason);
}
