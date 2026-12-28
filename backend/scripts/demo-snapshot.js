// Xuất dữ liệu giả lập trong DB thành dữ liệu mẫu cho bản demo tĩnh, để link công khai có cùng số liệu.
// Không xuất mật khẩu, phiên, lịch sử đăng nhập hay IP. Dừng nếu gặp dòng không phải dữ liệu giả lập.
import { writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../src/config/index.js';
import catalog from '../src/data/homestays.json' with { type: 'json' };

const db = new DatabaseSync(config.dbPath, { readOnly: true });
const all = (sql) => db.prepare(sql).all();
for (const table of ['users', 'homestays', 'booking_requests', 'conversations', 'reviews', 'reports'])
  if (db.prepare(`SELECT 1 FROM ${table} WHERE is_demo=0`).get()) throw Error(`Bảng ${table} có dữ liệu không phải giả lập, không xuất.`);

const iso = (at) => (at ? at.replace(' ', 'T') + 'Z' : null);
const drop = (row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null && v !== undefined));
const group = (rows, key) => Map.groupBy(rows, (r) => r[key]);

// Mã tài khoản và email theo quy ước của demoFixture.js để nút đăng nhập nhanh vẫn dùng được.
const count = { guest: 0, owner: 0, admin: 0 }, names = { guest: 'khach', owner: 'chu', admin: 'admin' };
const users = all(`SELECT u.id,u.name,u.role,u.locked,c.created_at at FROM users u LEFT JOIN user_creation c ON c.user_id=u.id ORDER BY u.id`);
const user = new Map(users.map((u) => [u.id, names[u.role] + (u.role === 'admin' && !count.admin++ ? '' : ++count[u.role])]));
const nameOf = new Map(users.map((u) => [u.id, u.name]));
const slug = new Map(all('SELECT id,slug FROM homestays').map((h) => [h.id, h.slug]));
const homeName = new Map(all('SELECT id,name FROM homestays').map((h) => [h.id, h.name]));
const roomId = (id, homeId) => slug.get(homeId) + '-' + id;

const amenities = group(all('SELECT homestay_id home,name FROM homestay_amenities JOIN amenities ON id=amenity_id ORDER BY id'), 'home');
const amenityNames = (id) => (amenities.get(id) ?? []).map((a) => a.name);
const known = new Map(catalog.map((h) => [h.slug, h]));
const properties = all('SELECT * FROM homestays ORDER BY id').map((h) => {
  const { instantBook = false, paused, rules, cancellation, checkIn, checkOut } = JSON.parse(h.details), seed = known.get(h.slug);
  return drop({
    slug: h.slug, name: h.name, ownerId: user.get(h.owner_id), status: h.status, hotline: h.hotline, email: h.email,
    instantBook, paused: paused ? true : undefined, rules, cancellation,
    ...(seed ? { price: seed.price, capacity: seed.maxGuests, image: seed.image }
      : { areaId: h.area_id, address: h.address, description: h.description, checkIn, checkOut, amenities: amenityNames(h.id), images: [] }),
  });
});
const rooms = all('SELECT * FROM room_types ORDER BY id').map((r) => ({ id: roomId(r.id, r.homestay_id), slug: slug.get(r.homestay_id),
  name: r.name, maxGuests: r.capacity, price: r.price, quantity: r.quantity, amenities: amenityNames(r.homestay_id) }));

const history = group(all(`SELECT h.booking_id booking,h.to_status status,h.changed_at at,h.actor_id actor,r.reason
  FROM booking_status_history h LEFT JOIN booking_reasons r ON r.history_id=h.id ORDER BY h.id`), 'booking');
const bookings = all(`SELECT b.*,r.name room_name,r.homestay_id,h.owner_id,c.phone,c.note FROM booking_requests b
  JOIN room_types r ON r.id=b.room_type_id JOIN homestays h ON h.id=r.homestay_id
  LEFT JOIN booking_contacts c ON c.booking_id=b.id ORDER BY b.created_at DESC,b.id DESC`);
const requests = bookings.map((b) => {
  const nights = (Date.parse(b.check_out) - Date.parse(b.check_in)) / 86400000, guestId = user.get(b.guest_id);
  return { id: String(b.id), guestId, ownerId: user.get(b.owner_id), slug: slug.get(b.homestay_id),
    guest: drop({ name: nameOf.get(b.guest_id), email: guestId + '@banstay.example', phone: b.phone, note: b.note }),
    roomId: roomId(b.room_type_id, b.homestay_id), roomName: b.room_name, price: b.price, total: b.price * nights * b.rooms, nights,
    checkIn: b.check_in, checkOut: b.check_out, guests: b.guests, rooms: b.rooms, status: b.status, commissionRate: b.commission_rate,
    history: history.get(b.id).map((h) => drop({ status: h.status, at: iso(h.at), actorId: user.get(h.actor), reason: h.reason })) };
});

const messages = group(all('SELECT * FROM messages ORDER BY id'), 'conversation_id');
const reads = group(all('SELECT * FROM message_reads'), 'conversation_id');
const position = new Map(); // mã tin nhắn trong DB -> mã trong bản demo
const conversations = all(`SELECT c.*,(SELECT max(id) FROM messages WHERE conversation_id=c.id) last FROM conversations c ORDER BY last DESC`).map((c) => {
  const list = messages.get(c.id) ?? [];
  list.forEach((m, i) => position.set(m.id, c.id + '-' + (i + 1)));
  return { id: String(c.id), guestId: user.get(c.guest_id), ownerId: user.get(c.owner_id), slug: slug.get(c.homestay_id),
    messages: list.map((m) => ({ senderId: user.get(m.sender_id), text: m.content, at: iso(m.created_at) })),
    read: Object.fromEntries((reads.get(c.id) ?? []).map((r) => [user.get(r.user_id), list.filter((m) => m.id <= r.last_id).length])) };
});
const reviews = all(`SELECT v.*,b.guest_id,h.id home,h.owner_id FROM reviews v JOIN booking_requests b ON b.id=v.booking_id
  JOIN room_types r ON r.id=b.room_type_id JOIN homestays h ON h.id=r.homestay_id ORDER BY v.id DESC`).map((v) => drop({
  id: String(v.id), bookingId: String(v.booking_id), rating: v.rating, comment: v.comment, createdAt: iso(v.created_at), updatedAt: iso(v.updated_at),
  reply: v.reply, repliedAt: iso(v.replied_at), hidden: v.hidden, hiddenReason: v.hidden_reason, isDemo: 1, guestId: user.get(v.guest_id),
  guestName: nameOf.get(v.guest_id), ownerId: user.get(v.owner_id), homestayId: slug.get(v.home), homestayName: homeName.get(v.home) }));

const favorites = group(all('SELECT * FROM favorites ORDER BY created_at DESC'), 'user_id');
const notes = group(all('SELECT * FROM notifications ORDER BY id DESC'), 'user_id');
const targets = { homestay: (id) => slug.get(id), review: String, message: (id) => position.get(id) };
const reports = group(all('SELECT * FROM reports ORDER BY id DESC'), 'reporter_id');
const replies = group(all('SELECT * FROM quick_replies ORDER BY id'), 'owner_id');
const accounts = users.map((u) => drop({
  id: user.get(u.id), name: u.name, role: u.role, email: user.get(u.id) + '@banstay.example', locked: u.locked ? true : undefined, createdAt: iso(u.at),
  favorites: favorites.get(u.id)?.map((f) => slug.get(f.homestay_id)),
  // Trang thông báo hiện tối đa 100 dòng; giữ thêm dòng chưa đọc để số đếm đúng.
  notifications: notes.get(u.id)?.filter((n, i) => i < 100 || !n.read_at).map((n) => ({ id: String(n.id), type: n.type, title: n.title,
    link: n.link, createdAt: iso(n.created_at), readAt: iso(n.read_at) })),
  reports: reports.get(u.id)?.map((r) => drop({ id: String(r.id), targetType: r.target_type, targetId: targets[r.target_type](r.target_id), reason: r.reason,
    description: r.description, status: r.status, resolution: r.resolution, handledAt: iso(r.handled_at), handlerName: nameOf.get(r.handled_by), createdAt: iso(r.created_at) })),
  quickReplies: replies.get(u.id)?.map((q) => ({ id: String(q.id), title: q.title, body: q.body, createdAt: iso(q.created_at) })),
}));

const snapshot = {
  users: accounts, session: null, properties, rooms, requests, conversations, reviews,
  blocks: all('SELECT k.*,r.homestay_id FROM room_blocks k JOIN room_types r ON r.id=k.room_type_id').map((b) => drop({ id: String(b.id),
    roomTypeId: roomId(b.room_type_id, b.homestay_id), startDate: b.start_date, endDate: b.end_date, rooms: b.rooms, reason: b.reason, note: b.note, createdAt: iso(b.created_at) })),
  log: all('SELECT * FROM moderation_log ORDER BY id DESC').map((m) => drop({ id: String(m.id), actorId: user.get(m.actor_id), actorName: nameOf.get(m.actor_id),
    homestayId: slug.get(m.homestay_id), homestayName: m.homestay_name, status: m.status, reason: m.reason, changedAt: iso(m.changed_at) })),
  announcements: all('SELECT * FROM announcements ORDER BY id DESC').map((a) => ({ id: String(a.id), senderId: user.get(a.sender_id), senderName: nameOf.get(a.sender_id),
    audience: a.audience, title: a.title, link: a.link, recipientCount: a.recipient_count, createdAt: iso(a.created_at) })),
  commissionPayments: all('SELECT * FROM commission_payments').map((p) => ({ homestayId: slug.get(p.homestay_id), month: p.month, amount: p.amount,
    paidAt: iso(p.paid_at), actorName: nameOf.get(p.actor_id) })),
  commissionRate: Number(all("SELECT value FROM settings WHERE key='commission'")[0]?.value ?? 10),
};
db.close();
const file = new URL('../../frontend/src/lib/demoSnapshot.json', import.meta.url);
writeFileSync(file, JSON.stringify(snapshot) + '\n');
console.log(`Đã xuất ${requests.length} yêu cầu, ${accounts.length} tài khoản, ${properties.length} homestay.`);
