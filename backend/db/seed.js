import homes from '../src/data/homestays.json' with { type: 'json' };
import { hashPassword } from '../src/password.js';
import { transaction } from '../src/db.js';
import { todayVN } from '../src/stay.js';
import { GUESTS, personName, seedActivity } from './activity.js';

const messages = [
  'Chào anh chị, nhà mình còn phòng cho hai người không?',
  'Chào bạn, bạn cho mình xin ngày đến nhé.',
  'Mình dự định ở hai đêm, có chỗ để xe không?',
  'Bạn gửi yêu cầu trên BanStay để mình kiểm tra lịch nhé.',
];

// activity: thay bộ mẫu nhỏ cố định (dùng cho kiểm thử) bằng hoạt động nhiều tháng như web đã chạy.
export async function seed(db, { activity = false } = {}) {
  // Tài khoản thử (kể cả admin) dùng mật khẩu công khai nên không được tạo trên máy thật.
  if (process.env.NODE_ENV === 'production')
    throw Error('Từ chối nạp dữ liệu giả lập khi NODE_ENV=production (tài khoản thử dùng mật khẩu công khai).');
  if (db.prepare('SELECT 1 FROM users LIMIT 1').get())
    throw Error('Đã có dữ liệu. Chỉ dùng db:reset khi muốn tạo lại.');
  let state = 20261217;
  const random = (max) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state % max;
  };
  const users = [];
  let shared;
  for (const [role, count, label] of [
    ['admin', 1, 'Quản trị'],
    ['owner', 5, 'Chủ nhà'],
    ['guest', activity ? GUESTS : 15, 'Khách'],
  ]) {
    for (let i = 1; i <= count; i++) {
      const username = role === 'admin' ? role : role + i;
      const salt = Buffer.from('demo-banstay-' + username).toString('hex');
      users.push([
        activity ? personName(role, i - 1) : label + ' ' + i + ' (giả lập)',
        username + '@example.test',
        // Khách từ 16 trở đi dùng chung một hash để nạp nhanh; mật khẩu thử vốn công khai.
        i > 15 ? (shared ??= await hashPassword('Demo1234', salt)) : await hashPassword('Demo1234', salt),
        role,
      ]);
    }
  }
  transaction(db, () => {
    const insert = (sql, ...values) => db.prepare(sql).run(...values).lastInsertRowid;
    const ids = { admin: [], owner: [], guest: [] };
    for (const user of users)
      ids[user[3]].push(
        insert('INSERT INTO users(name,email,password_hash,role,is_demo) VALUES(?,?,?,?,1)', ...user),
      );
    const listings = homes.map((h, i) => {
      const owner = ids.owner[i % ids.owner.length];
      const { distance, badge, checkIn, checkOut, lat, lng, coordsApprox, cancellation, source, sourceName } = h;
      const details = JSON.stringify({
        distance,
        instantBook: h.instantBook ?? false,
        badge,
        checkIn,
        checkOut,
        lat,
        lng,
        coordsApprox,
        cancellation,
        source,
        sourceName,
      });
      const id = insert(
        `INSERT INTO homestays(owner_id,slug,name,area_id,address,description,hotline,email,status,details,is_demo)
        VALUES(?,?,?,?,?,?,?,?,'approved',?,1)`,
        owner,
        h.slug,
        h.name,
        h.areaId,
        h.address,
        h.description,
        String(i + 1).padStart(10, '0'),
        `nha${i + 1}@example.test`,
        details,
      );
      for (const path of [h.image, ...h.gallery].filter(Boolean))
        insert('INSERT INTO images(homestay_id,path) VALUES(?,?)', id, path);
      for (const name of h.amenities)
        insert(
          'INSERT INTO homestay_amenities VALUES(?,(SELECT id FROM amenities WHERE name=?))',
          id,
          name,
        );
      const room = (name, capacity, price, quantity) =>
        insert(
          'INSERT INTO room_types(homestay_id,name,capacity,price,quantity) VALUES(?,?,?,?,?)',
          id,
          name,
          capacity,
          price,
          quantity,
        );
      // Hạng phòng lấy theo nguồn; số phòng nguồn không ghi thì giả lập.
      const types = h.rooms ?? [
        { name: 'Phòng đôi', capacity: 2, price: h.price },
        { name: 'Phòng gia đình', capacity: h.maxGuests, price: h.priceTo || h.price + 350000, quantity: 1 },
      ];
      const rooms = types.map((t) => ({
        id: room(t.name, t.capacity, t.price, t.quantity ?? 2 + random(3)),
        capacity: t.capacity,
      }));
      return { id, owner, rooms, name: h.name, photo: Boolean(h.image), instantBook: h.instantBook ?? false };
    });
    if (activity) {
      const types = db.prepare('SELECT id,capacity,price,quantity FROM room_types WHERE homestay_id=?');
      for (const home of listings) home.rooms = types.all(home.id);
      return seedActivity(db, { ids, listings });
    }
    // Mọi mốc tính theo ngày nạp dữ liệu để yêu cầu chờ luôn ở tương lai, kỳ đã ở luôn ở quá khứ.
    const today = Date.parse(todayVN());
    const fromToday = (days) => new Date(today + days * 86400000).toISOString().slice(0, 10);
    const timestamp = (i, minute) => `${fromToday(i - 61)} 09:${String(minute).padStart(2, '0')}:00`;
    const day = (i) => fromToday(31 + i);
    for (let i = 0; i < 60; i++) {
      const home = listings[i % listings.length];
      const guest = ids.guest[i % 15];
      const start = 4 * Math.floor(i / 4);
      const status = ['accepted', 'pending', 'rejected', 'cancelled'][i % 4];
      const room = home.rooms[random(home.rooms.length)];
      const booking = insert(
        `INSERT INTO booking_requests(guest_id,room_type_id,check_in,check_out,guests,rooms,created_at,is_demo)
        VALUES(?,?,?,?,?,1,?,1)`,
        guest,
        room.id,
        day(start),
        day(start + 1 + random(3)),
        Math.min(room.capacity, 1 + random(2)),
        timestamp(i, 0),
      );
      insert(
        "INSERT INTO booking_status_history VALUES(NULL,?,?,NULL,'pending',?)",
        booking,
        guest,
        timestamp(i, 0),
      );
      insert(
        'INSERT INTO booking_contacts(booking_id,phone,note) VALUES(?,?,?)',
        booking,
        '09' + String(10000000 + i * 1234567).slice(-8),
        i % 3 ? null : 'Đến khoảng 17h, cần chỗ để xe máy. (giả lập)',
      );
      if (status !== 'pending') {
        db.prepare('UPDATE booking_requests SET status=? WHERE id=?').run(status, booking);
        insert(
          "INSERT INTO booking_status_history VALUES(NULL,?,?,'pending',?,?)",
          booking,
          status === 'cancelled' ? guest : home.owner,
          status,
          timestamp(i, 5),
        );
      }
      if (i < 15) {
        const chat = insert(
          'INSERT INTO conversations(guest_id,owner_id,homestay_id,is_demo) VALUES(?,?,?,1)',
          guest,
          home.owner,
          home.id,
        );
        messages.forEach((content, j) =>
          insert(
            'INSERT INTO messages(conversation_id,sender_id,content,created_at) VALUES(?,?,?,?)',
            chat,
            j % 2 ? home.owner : guest,
            content,
            timestamp(i, j),
          ),
        );
      }
    }

    // Kỳ lưu trú đã kết thúc (2 tuần đến 2 tháng trước) để có đánh giá giả lập hợp lệ.
    const reviewTexts = [
      [5, 'Nhà sạch, chủ nhà nhiệt tình, view núi đẹp. (Đánh giá giả lập)'],
      [4, 'Phòng ấm, bữa sáng ngon, đường vào hơi dốc. (Đánh giá giả lập)'],
      [5, 'Vị trí thuận tiện đi Mã Pí Lèng. (Đánh giá giả lập)'],
      [3, 'Ổn so với giá, nước nóng hơi yếu. (Đánh giá giả lập)'],
      [4, 'Không gian yên tĩnh, sẽ quay lại. (Đánh giá giả lập)'],
    ];
    const past = (i, extra = 0) => fromToday(4 * i + extra - 59);
    for (let i = 0; i < 12; i++) {
      const home = listings[i % listings.length];
      const guest = ids.guest[(i + 3) % 15];
      const booking = insert(
        `INSERT INTO booking_requests(guest_id,room_type_id,check_in,check_out,guests,rooms,created_at,is_demo)
        VALUES(?,?,?,?,1,1,?,1)`,
        guest, home.rooms[0].id, past(i), past(i, 2),
        timestamp(i, 30),
      );
      insert("INSERT INTO booking_status_history VALUES(NULL,?,?,NULL,'pending',?)", booking, guest, timestamp(i, 30));
      db.prepare("UPDATE booking_requests SET status='accepted' WHERE id=?").run(booking);
      insert("INSERT INTO booking_status_history VALUES(NULL,?,?,'pending','accepted',?)", booking, home.owner, timestamp(i, 40));
      if (i < 10) {
        const [rating, comment] = reviewTexts[i % reviewTexts.length];
        insert(
          'INSERT INTO reviews(booking_id,rating,comment,created_at,reply,replied_at,is_demo) VALUES(?,?,?,?,?,?,1)',
          booking, rating, comment, timestamp(i + 40, 0),
          i % 3 ? null : 'Cảm ơn bạn đã ở lại, hẹn gặp lại! (Phản hồi giả lập)', i % 3 ? null : timestamp(i + 41, 0),
        );
      }
    }
    db.exec('UPDATE booking_requests SET price=(SELECT price FROM room_types WHERE id=room_type_id)');
    for (const guest of ids.guest.slice(0, 5))
      for (const home of listings.slice(0, 3))
        insert('INSERT INTO favorites(user_id,homestay_id) VALUES(?,?)', guest, home.id);
    const note = (user, type, title, link, read) =>
      insert('INSERT INTO notifications(user_id,type,title,link,read_at) VALUES(?,?,?,?,?)',
        user, type, title + ' (giả lập)', link, read ? timestamp(50, 0) : null);
    for (const owner of ids.owner) {
      note(owner, 'booking', 'Có yêu cầu đặt chỗ mới cần xử lý.', '/quan-ly/yeu-cau', false);
      note(owner, 'moderation', 'Homestay của bạn đã được duyệt.', '/quan-ly/homestay', true);
    }
    for (const guest of ids.guest) {
      note(guest, 'booking', 'Yêu cầu đặt chỗ của bạn đã được chấp nhận.', '/tai-khoan/yeu-cau', false);
      note(guest, 'message', 'Bạn có tin nhắn mới từ chủ nhà.', '/tai-khoan/tin-nhan', true);
    }
    const reportRows = [
      ['homestay', listings[1].id, 'sai_thong_tin', 'Ảnh không giống thực tế.', 'new'],
      ['homestay', listings[4].id, 'spam', null, 'processing'],
      ['review', 1, 'ngon_tu', 'Đánh giá có từ ngữ không phù hợp.', 'new'],
      ['homestay', listings[7].id, 'sai_thong_tin', 'Giờ nhận phòng khác với trang.', 'resolved'],
      ['review', 2, 'khac', 'Không phải người đã ở.', 'dismissed'],
    ];
    reportRows.forEach(([type, target, reason, description, status], i) =>
      insert(
        `INSERT INTO reports(reporter_id,target_type,target_id,reason,description,status,resolution,handled_by,handled_at,created_at,is_demo)
        VALUES(?,?,?,?,?,?,?,?,?,?,1)`,
        ids.guest[i], type, target, reason, description ? description + ' (giả lập)' : null, status,
        ['resolved', 'dismissed'].includes(status) ? 'Đã xem xét (giả lập).' : null,
        ['resolved', 'dismissed'].includes(status) ? ids.admin[0] : null,
        ['resolved', 'dismissed'].includes(status) ? timestamp(55, i) : null,
        timestamp(52, i),
      ),
    );
    // v4: mẫu trả lời nhanh, ngày chặn phòng và nhật ký mẫu (giả lập).
    const replies = [
      ['Còn phòng', 'Chào bạn, ngày bạn chọn nhà mình còn phòng. Bạn gửi yêu cầu đặt chỗ để mình xác nhận nhé.'],
      ['Chỉ đường', 'Nhà mình cách trung tâm khoảng 2 km, bạn đi theo bản đồ trên trang homestay nhé.'],
    ];
    for (const owner of ids.owner)
      for (const [title, body] of replies) insert('INSERT INTO quick_replies(owner_id,title,body) VALUES(?,?,?)', owner, title, body);
    const rooms = db.prepare('SELECT r.id FROM room_types r JOIN homestays h ON h.id=r.homestay_id WHERE h.owner_id=? ORDER BY r.id LIMIT 2').all(ids.owner[0]);
    [[fromToday(182), fromToday(185), 'bao_tri', 'Sơn lại phòng (giả lập)'], [fromToday(201), fromToday(203), 'dung_rieng', 'Gia đình về chơi (giả lập)']]
      .forEach(([start, end, reason, note], i) => insert(`INSERT INTO room_blocks(room_type_id,start_date,end_date,rooms,reason,note,created_by)
        VALUES(?,?,?,1,?,?,?)`, rooms[i % rooms.length].id, start, end, reason, note, ids.owner[0]));
    [['backup.create', 'backup', null, 'Sao lưu định kỳ (giả lập)'], ['user.lock', 'user', ids.guest[14], 'Thử khoá tài khoản (giả lập)'],
      ['user.unlock', 'user', ids.guest[14], 'Thử mở khoá (giả lập)']]
      .forEach(([action, type, target, detail], i) => insert(`INSERT INTO audit_log(actor_id,action,target_type,target_id,detail,ip,created_at)
        VALUES(?,?,?,?,?,'127.0.0.1',?)`, ids.admin[0], action, type, target, detail, timestamp(54, i)));
  });
}
