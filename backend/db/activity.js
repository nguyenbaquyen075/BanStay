// Hoạt động giả lập trong 9 tháng gần nhất: khách, yêu cầu, tin nhắn, đánh giá, thông báo.
// Người, số điện thoại và nội dung đều hư cấu; bản ghi mang cờ is_demo, nhãn "giả lập" do giao diện hiển thị.
import { todayVN } from '../src/stay.js';

const DAY = 86400000;
const MINUTE = 60000;
export const GUESTS = 120;
const BOOKINGS = 460;

const surnames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô', 'Phan', 'Dương'];
const given = ['Minh Anh', 'Thu Hà', 'Quang Huy', 'Ngọc Linh', 'Đức Anh', 'Thanh Tùng', 'Phương Thảo', 'Hải Yến', 'Tuấn Kiệt', 'Khánh Vy',
  'Hoài Nam', 'Bảo Ngọc', 'Việt Hoàng', 'Thùy Dương', 'Gia Bảo', 'Mai Chi', 'Trung Kiên', 'Hồng Nhung', 'Anh Tú', 'Diệu Linh'];
const staff = { admin: ['Quản trị BanStay'], owner: ['Vàng Thị Mai', 'Lò Văn Hải', 'Hoàng Đức Lâm', 'Nguyễn Thu Hoa', 'Sùng Mí Chá'] };
export function personName(role, i) {
  if (role !== 'guest') return staff[role][i];
  // 12 và 20 có bội chung 60 nên dịch họ sau mỗi vòng để 120 tên không trùng.
  return surnames[(i + Math.floor(i / 60)) % surnames.length] + ' ' + given[i % given.length];
}

const month = [0.6, 0.9, 1, 1.1, 0.9, 0.6, 0.7, 0.7, 1.3, 1.7, 1.7, 1.1]; // mùa lúa chín và hoa tam giác mạch đông khách
const notes = ['Mình đến khoảng 17h.', 'Đoàn đi xe máy, nhờ nhà mình chỉ chỗ để xe.', 'Mình có thể đến muộn, khoảng 20h.', 'Cho mình hỏi thêm về bữa tối nhé.',
  'Nhóm mình muốn ở phòng yên tĩnh.', 'Mình đi cùng bố mẹ, nhờ nhà mình xếp phòng dễ đi lại.'];
const cancelReasons = ['Đổi lịch trình.', 'Thời tiết xấu nên hoãn chuyến.', 'Bận việc đột xuất.', 'Đoàn giảm người.'];
const rejectReasons = ['Ngày này nhà đã nhận khách đặt trực tiếp.', 'Nhà có việc gia đình, tạm không nhận khách.', 'Phòng đang sửa trong thời gian này.'];
const comments = {
  5: ['Chủ nhà thân thiện, hỏi gì cũng trả lời nhanh.', 'Phòng gọn gàng, đúng như mô tả.', 'Buổi sáng mở cửa ra là thấy núi, rất thích.', 'Nhận phòng nhanh, mọi thứ đúng như đã hẹn.',
    'Cả nhóm ngủ ngon sau một ngày chạy xe.', 'Không gian yên tĩnh, hợp để nghỉ lại một hai đêm.', 'Được chỉ đường và gợi ý chỗ chơi rất kỹ.'],
  4: ['Chỗ nghỉ ổn, giá hợp lý.', 'Phòng sạch, chăn đệm ấm.', 'Vị trí tiện cho chặng tiếp theo.', 'Chủ nhà nhiệt tình, phòng hơi nhỏ một chút.', 'Mọi thứ tốt, đường vào ban đêm cần đi chậm.'],
  3: ['Phòng ổn so với giá, phù hợp nghỉ một đêm.', 'Chỗ ở được, buổi tối nghe tiếng xe ngoài đường.', 'Tạm ổn, mong có thêm chỗ phơi đồ.'],
};
const endings = ['Sẽ quay lại nếu có dịp.', 'Cảm ơn nhà mình!', 'Mình đi vào cuối tuần.', 'Nhóm mình ở {n} đêm.', '', '', ''];
const replies = ['Cảm ơn bạn đã ghé nhà mình, hẹn gặp lại!', 'Cảm ơn bạn đã góp ý, nhà mình sẽ làm tốt hơn.', 'Nhà mình rất vui vì bạn hài lòng. Chúc bạn nhiều chuyến đi vui!'];
const chats = [
  ['Chào nhà mình, ngày {d} còn phòng không ạ?', 'Chào bạn, ngày đó nhà mình còn phòng nhé.', 'Vậy mình gửi yêu cầu luôn ạ.', 'Ok bạn, mình sẽ xác nhận sớm.'],
  ['Cho mình hỏi nhận phòng sớm được không ạ?', 'Nếu phòng trống từ hôm trước thì được bạn nhé. Bạn dự kiến mấy giờ tới?', 'Khoảng 11h ạ.', 'Mình ghi lại rồi, gần ngày mình báo bạn.'],
  ['Từ trung tâm thành phố lên nhà mình đi đường nào tiện ạ?', 'Bạn đi theo bản đồ trên trang homestay là tới, gần đến nơi thì nhắn mình.', 'Vâng, cảm ơn ạ.'],
  ['Mình đi {g} người, đặt {r} phòng có đủ không ạ?', 'Đủ bạn nhé.', 'Vâng, mình đặt cho ngày {d}.'],
  ['Nhà mình có nấu bữa tối không ạ?', 'Bạn báo trước trong ngày để nhà mình chuẩn bị nhé.', 'Dạ, mình sẽ nhắn trước.', 'Cảm ơn bạn.'],
  ['Nếu trời mưa mình đổi ngày được không ạ?', 'Bạn báo sớm giúp mình, còn phòng thì đổi được nhé.'],
  ['Mình vừa gửi yêu cầu cho ngày {d}, nhờ nhà mình xem giúp ạ.', 'Mình thấy rồi, để mình kiểm tra lịch.', 'Cảm ơn nhà mình.'],
];

export function seedActivity(db, { ids, listings }) {
  // mulberry32: cùng hạt giống thì cùng kết quả.
  let state = 20261226;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (min, max) => min + Math.floor(random() * (max - min + 1));
  const pick = (list) => list[Math.floor(random() * list.length)];
  const weighted = (list, weight) => {
    let left = random() * list.reduce((sum, x) => sum + weight(x), 0);
    return list.find((x) => (left -= weight(x)) < 0) ?? list.at(-1);
  };
  const insert = (sql, ...values) => db.prepare(sql).run(...values).lastInsertRowid;
  const now = Date.now();
  const today = Date.parse(todayVN());
  const date = (ms) => new Date(ms).toISOString().slice(0, 10);
  const stamp = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
  // Giờ hoạt động 7h–22h giờ Việt Nam, đổi sang UTC như CSDL lưu.
  const daytime = (day) => day + between(0, 15 * 60) * MINUTE;
  const viDate = (ms) => date(ms).split('-').reverse().slice(0, 2).join('/');

  const popularity = new Map(listings.map((home) => [home, 0.4 + random() * 1.6]));
  const guests = ids.guest.slice(1);
  const plans = [];
  const plan = (guest, home, day, created, extra = {}) => {
    const room = weighted(home.rooms, (r) => 1 / r.price);
    const nights = weighted([1, 2, 3, 4], (n) => [0, 5, 4, 2, 1][n]);
    if (plans.some((p) => p.guest === guest && p.day < day + nights * DAY && p.end > day)) return;
    const rooms = room.capacity === 1 ? between(1, Math.min(3, room.quantity)) : 1;
    plans.push({ guest, home, room, rooms, people: between(Math.ceil((room.capacity * rooms) / 2), Math.min(room.capacity * rooms, 10)),
      nights, day, end: day + nights * DAY, created: Math.min(created, now - between(5, 50) * MINUTE), ...extra });
  };
  const listing = () => weighted(listings, (home) => popularity.get(home));
  while (plans.length < BOOKINGS) {
    const day = today + between(-270, 60) * DAY;
    const weekday = new Date(day).getUTCDay();
    if (random() * 3.4 > month[new Date(day).getUTCMonth()] * ([5, 6].includes(weekday) ? 2 : 1)) continue;
    const booked = day - between(1, 40) * DAY;
    // Yêu cầu của hôm nay được tạo riêng ở dưới; ngày sau đó chưa ai đặt được.
    if (booked < today) plan(pick(guests), listing(), day, daytime(booked));
  }
  // Mỗi chủ nhà luôn có vài yêu cầu mới chờ xử lý, tài khoản khách thử có đủ các tình huống.
  for (const owner of ids.owner)
    for (let i = 0; i < 3; i++)
      plan(pick(guests), pick(listings.filter((h) => h.owner === owner && !h.instantBook)), today + between(5, 40) * DAY, now - between(1, 30) * 60 * MINUTE, { outcome: 'pending' });
  const main = ids.guest[0];
  const manual = listings.filter((h) => !h.instantBook);
  [[-190, 'accepted', 5], [-118, 'cancelled'], [-64, 'accepted', 4], [-9, 'accepted', 0], [12, 'accepted'], [33, 'pending']].forEach(([offset, outcome, rating], i) =>
    plan(main, manual[i * 3], today + offset * DAY, offset > 20 ? now - 5 * 60 * MINUTE : daytime(today + (Math.min(offset, 0) - 7) * DAY), { outcome, rating }));
  plans.sort((a, b) => a.created - b.created);

  const firstSeen = new Map();
  const notices = [];
  const note = (user, type, title, link, at) => at <= now && notices.push({ user, type, title, link, at });
  const reviews = [];
  const talks = new Map();
  for (const p of plans) {
    const { guest, home, created } = p;
    if (!firstSeen.has(guest)) firstSeen.set(guest, created - between(10, 8 * 1440) * MINUTE);
    const booking = insert(
      `INSERT INTO booking_requests(guest_id,room_type_id,check_in,check_out,guests,rooms,price,created_at,is_demo)
      VALUES(?,?,?,?,?,?,?,?,1)`, guest, p.room.id, date(p.day), date(p.end), p.people, p.rooms, p.room.price, stamp(created));
    insert('INSERT INTO booking_contacts(booking_id,phone,note) VALUES(?,?,?)', booking,
      '00000' + String(guest).padStart(5, '0'), random() < 0.35 ? pick(notes) : null);
    const move = (actor, from, to, at, reason) => {
      if (from) db.prepare('UPDATE booking_requests SET status=? WHERE id=?').run(to, booking);
      const row = insert('INSERT INTO booking_status_history(booking_id,actor_id,from_status,to_status,changed_at) VALUES(?,?,?,?,?)',
        booking, actor, from, to, stamp(at));
      if (reason) insert('INSERT INTO booking_reasons VALUES(?,?)', row, reason);
    };
    const tell = (label, at) => note(guest, 'booking', `Yêu cầu #${booking} tại ${home.name} ${label}.`, '/yeu-cau', at);
    const ownerLink = `/quan-ly/yeu-cau/${booking}`;
    move(guest, null, 'pending', created);
    note(home.owner, 'booking', home.instantBook ? `Yêu cầu #${booking} tại ${home.name} đã được tự động xác nhận.`
      : `Yêu cầu mới #${booking} tại ${home.name}.`, ownerLink, created);

    const decided = home.instantBook ? created : Math.min(created + between(8, 900) * MINUTE, p.day + 12 * 60 * MINUTE);
    const chance = random();
    let outcome = p.outcome ?? (home.instantBook ? 'accepted' : chance < 0.09 ? 'rejected' : chance < 0.13 ? 'withdrawn' : 'accepted');
    if (decided > now) outcome = 'pending';
    if (outcome === 'withdrawn') {
      move(guest, 'pending', 'cancelled', decided, pick(cancelReasons));
      note(home.owner, 'booking', `Yêu cầu #${booking} đã bị khách huỷ.`, ownerLink, decided);
    } else if (outcome === 'rejected') {
      move(home.owner, 'pending', 'rejected', decided, pick(rejectReasons));
      tell('bị từ chối', decided);
    } else if (outcome !== 'pending') {
      try {
        move(home.owner, 'pending', 'accepted', decided, home.instantBook ? 'Tự động xác nhận' : null);
        tell('được chấp nhận', decided);
      } catch (error) {
        // Hết phòng thật theo lịch thì trigger chặn, chủ nhà từ chối như trên web.
        if (error.message !== 'overbooking') throw error;
        outcome = 'rejected';
        move(home.owner, 'pending', 'rejected', decided, 'Đã hết phòng trong những ngày này.');
        tell('bị từ chối', decided);
      }
      const latest = Math.min(now, p.day - 6 * 60 * MINUTE);
      if (latest > decided && (outcome === 'cancelled' || (outcome === 'accepted' && !p.outcome && random() < 0.08))) {
        const at = decided + Math.floor(random() * (latest - decided));
        move(guest, 'accepted', 'cancelled', at, pick(cancelReasons));
        note(home.owner, 'booking', `Yêu cầu #${booking} đã bị khách huỷ.`, ownerLink, at);
        outcome = 'cancelled';
      }
    }
    const reviewed = p.end + between(4 * 60, 5 * 1440) * MINUTE;
    if (outcome === 'accepted' && reviewed < now && p.rating !== 0 && (p.rating || random() < 0.55))
      reviews.push({ booking, home, guest, at: reviewed, nights: p.nights, rating: p.rating ?? weighted([5, 4, 3], (r) => ({ 5: 55, 4: 34, 3: 11 })[r]) });
    const key = guest + '-' + home.id;
    if (!talks.has(key) && (guest === main || random() < 0.45)) talks.set(key, p);
  }

  reviews.sort((a, b) => a.at - b.at);
  for (const { booking, home, guest, at, nights, rating } of reviews) {
    const comment = (pick(comments[rating]) + ' ' + pick(endings).replace('{n}', nights)).trim();
    const replied = random() < 0.45 ? at + between(60, 3 * 1440) * MINUTE : Infinity;
    insert('INSERT INTO reviews(booking_id,rating,comment,created_at,reply,replied_at,is_demo) VALUES(?,?,?,?,?,?,1)',
      booking, rating, comment, stamp(at), replied < now ? pick(replies) : null, replied < now ? stamp(replied) : null);
    note(home.owner, 'review', `Đánh giá mới ${rating}★ cho ${home.name}.`, '/quan-ly/danh-gia', at);
    note(guest, 'review', `Chủ nhà ${home.name} đã phản hồi đánh giá của bạn.`, '/yeu-cau', replied);
  }

  const messages = [];
  for (const p of talks.values()) {
    const chat = insert('INSERT INTO conversations(guest_id,owner_id,homestay_id,is_demo) VALUES(?,?,?,1)', p.guest, p.home.owner, p.home.id);
    let at = p.created - between(5, 180) * MINUTE;
    pick(chats).forEach((text, i) => {
      const from = i % 2 ? p.home.owner : p.guest;
      const content = text.replace('{d}', viDate(p.day)).replace('{g}', p.people).replace('{r}', p.rooms);
      if (at < now) messages.push({ chat, from, to: i % 2 ? p.guest : p.home.owner, content, at });
      at += between(2, 90) * MINUTE;
    });
  }
  messages.sort((a, b) => a.at - b.at);
  const name = db.prepare('SELECT name FROM users WHERE id=?');
  const recent = now - 2 * DAY;
  for (const m of messages) {
    const row = insert('INSERT INTO messages(conversation_id,sender_id,content,created_at) VALUES(?,?,?,?)', m.chat, m.from, m.content, stamp(m.at));
    note(m.to, 'message', `Tin nhắn mới từ ${name.get(m.from).name}.`, `/tin-nhan?c=${m.chat}`, m.at);
    // Người gửi đã đọc tới tin của mình; người nhận còn vài tin gần đây chưa đọc.
    for (const user of m.at < recent ? [m.from, m.to] : [m.from])
      db.prepare('INSERT INTO message_reads VALUES(?,?,?) ON CONFLICT(conversation_id,user_id) DO UPDATE SET last_id=excluded.last_id').run(m.chat, user, row);
  }

  for (const guest of ids.guest)
    for (const home of new Set(Array.from({ length: guest === main ? 5 : between(0, 4) }, listing)))
      insert('INSERT INTO favorites(user_id,homestay_id) VALUES(?,?)', guest, home.id);

  for (const guest of ids.guest) {
    let at = now - between(10, 3 * 1440) * MINUTE;
    for (const home of new Set(guest === main ? listings.filter((h) => h.photo).slice(0, 10) : Array.from({ length: between(2, 9) }, listing))) {
      insert('INSERT INTO recent_views VALUES(?,?,?)', guest, home.id, stamp(at));
      at -= between(3, 2000) * MINUTE;
    }
  }
  // Hai nhà hư cấu đang chờ duyệt để quản trị có việc xử lý; chưa duyệt nên không hiện công khai.
  [['Nhà sàn Suối Reo (mẫu)', 'nha-san-suoi-reo-mau', 'quan-ba', 350000], ['Homestay Đồi Thông (mẫu)', 'homestay-doi-thong-mau', 'yen-minh', 280000]]
    .forEach(([name, slug, area, price], i) => {
      const owner = ids.owner[i];
      const home = insert(`INSERT INTO homestays(owner_id,slug,name,area_id,address,description,hotline,email,status,details,is_demo)
        VALUES(?,?,?,?,'Địa chỉ mẫu, Hà Giang','Homestay hư cấu dùng để thử quy trình kiểm duyệt.',?,?,'pending','{}',1)`,
        owner, slug, name, area, '000000090' + i, `mau${i + 1}@example.test`);
      insert("INSERT INTO room_types(homestay_id,name,capacity,price,quantity) VALUES(?,'Phòng đôi',2,?,3)", home, price);
      insert('INSERT INTO homestay_amenities SELECT ?,id FROM amenities ORDER BY id LIMIT 3', home);
    });

  const opened = today - 310 * DAY;
  const admin = ids.admin[0];
  const log = [];
  const audit = (at, action, type, target, detail) => log.push([admin, action, type, target, detail, '127.0.0.1', stamp(at)]);
  listings.forEach((home, i) => {
    const at = opened + (Math.floor(i / 4) + 1) * DAY + (i % 4) * 25 * MINUTE;
    insert("INSERT INTO moderation_log(actor_id,homestay_id,homestay_name,status,reason,changed_at) VALUES(?,?,?,'approved',NULL,?)", admin, home.id, home.name, stamp(at));
    audit(at, 'moderation.approved', 'homestay', home.id, home.name);
    note(home.owner, 'moderation', `Homestay ${home.name} đã được duyệt.`, '/quan-ly/homestay', at);
  });
  for (let day = 280; day > 0; day -= 14) audit(today - day * DAY, 'backup.create', 'backup', null, 'Sao lưu định kỳ (giả lập)');
  for (const [day, audience, title] of [[96, 'all', 'Mùa lúa chín đã đến, hãy đặt chỗ sớm cho dịp cuối tuần.'], [58, 'owner', 'Nhắc chủ nhà cập nhật số phòng trước mùa hoa tam giác mạch.'],
    [6, 'all', 'Kiểm tra lịch nghỉ Tết Dương lịch trước khi gửi yêu cầu đặt chỗ.']]) {
    const at = today - day * DAY + 3 * 60 * MINUTE;
    const to = [...ids.owner, ...(audience === 'all' ? [...ids.guest, admin] : [])];
    const row = insert('INSERT INTO announcements(sender_id,audience,title,link,recipient_count,created_at) VALUES(?,?,?,NULL,?,?)', admin, audience, title, to.length, stamp(at));
    to.forEach((user) => note(user, 'system', title, null, at));
    audit(at, 'announcement.create', 'announcement', row, `${audience === 'all' ? 'Tất cả' : 'Chủ homestay'} · ${to.length} người nhận · ${title}`);
  }
  [['sai_thong_tin', 'Giờ nhận phòng trên trang khác với lời chủ nhà nhắn.', 'resolved', 71], ['khac', 'Bản đồ chỉ lệch vị trí một đoạn.', 'resolved', 40],
    ['spam', null, 'dismissed', 22], ['sai_thong_tin', 'Ảnh là ảnh khu vực, mình muốn xem ảnh phòng.', 'processing', 4], ['khac', 'Mình chưa thấy ghi rõ giờ trả phòng.', 'new', 1]]
    .forEach(([reason, description, status, day], i) => {
      const at = today - day * DAY + 2 * 60 * MINUTE;
      const done = ['resolved', 'dismissed'].includes(status);
      const resolution = status === 'resolved' ? 'Đã nhắc chủ nhà cập nhật thông tin.' : done ? 'Không phát hiện vi phạm.' : null;
      const row = insert(`INSERT INTO reports(reporter_id,target_type,target_id,reason,description,status,resolution,handled_by,handled_at,created_at,is_demo)
        VALUES(?,'homestay',?,?,?,?,?,?,?,?,1)`, ids.guest[i * 7], listings[i * 5 + 1].id, reason, description, status, resolution, done ? admin : null, done ? stamp(at + 5 * 60 * MINUTE) : null, stamp(at));
      if (done) audit(at + 5 * 60 * MINUTE, 'report.' + status, 'report', row, resolution);
    });
  insert(`INSERT INTO reports(reporter_id,target_type,target_id,reason,description,created_at,is_demo)
    SELECT ?,'review',max(id),'khac','Nội dung giống một đánh giá khác, nhờ kiểm tra giúp.',?,1 FROM reviews`, ids.owner[2], stamp(now - 7 * 60 * MINUTE));
  log.sort((a, b) => (a[6] < b[6] ? -1 : 1)).forEach((row) =>
    insert('INSERT INTO audit_log(actor_id,action,target_type,target_id,detail,ip,created_at) VALUES(?,?,?,?,?,?,?)', ...row));

  notices.sort((a, b) => a.at - b.at);
  for (const { user, type, title, link, at } of notices)
    insert('INSERT INTO notifications(user_id,type,title,link,created_at,read_at) VALUES(?,?,?,?,?,?)',
      user, type, title, link, stamp(at), at < recent ? stamp(Math.min(at + between(5, 1200) * MINUTE, now)) : null);

  for (const owner of ids.owner) {
    insert('INSERT INTO quick_replies(owner_id,title,body) VALUES(?,?,?)', owner, 'Còn phòng', 'Chào bạn, ngày bạn chọn nhà mình còn phòng. Bạn gửi yêu cầu đặt chỗ để mình xác nhận nhé.');
    insert('INSERT INTO quick_replies(owner_id,title,body) VALUES(?,?,?)', owner, 'Chỉ đường', 'Bạn đi theo bản đồ trên trang homestay nhé, gần đến nơi thì nhắn mình.');
    // Chặn sau mọi kỳ đã đặt nên không đụng yêu cầu nào.
    insert(`INSERT INTO room_blocks(room_type_id,start_date,end_date,rooms,reason,note,created_by) VALUES(?,?,?,1,'bao_tri','Sơn lại phòng',?)`,
      listings.find((h) => h.owner === owner).rooms[0].id, date(today + 75 * DAY), date(today + 78 * DAY), owner);
  }
  const joined = db.prepare('UPDATE user_creation SET created_at=? WHERE user_id=?');
  for (const user of [...ids.admin, ...ids.owner]) joined.run(stamp(opened - 5 * DAY), user);
  for (const guest of ids.guest) joined.run(stamp(firstSeen.get(guest) ?? today - between(3, 250) * DAY), guest);
}
