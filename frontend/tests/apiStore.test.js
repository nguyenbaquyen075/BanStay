import test from 'node:test';
import assert from 'node:assert/strict';
import {
  login, logout, register, currentUser, search, getHomestay, roomsForDates, listMyRequests,
  createRequest, updateRequestStatus, cancelRequest, listConversations, openConversation, sendMessage, management,
} from '../src/lib/apiStore.js';

const user = { id: 7, role: 'guest', email: 'guest1@example.test', name: 'Khách 1' };
const session = { user, token: 'a'.repeat(64), expiresAt: Date.now() + 60000 };
const credentials = { email: user.email, password: 'Demo1234' };
const dates = { checkIn: '2030-01-01', checkOut: '2030-01-03' };
const home = {
  id: 1, slug: 'nha-co-chu-than', name: 'Nhà cổ', instantBook: true, areaId: 'dong-van', amenities: ['Bữa sáng'],
  roomTypes: [{ id: 2, name: 'Gia đình', capacity: 4, quantity: 1, available: 1, price: 450000 }],
};
const pagination = { page: 1, limit: 50, total: 1 };

function mockApi(t, respond) {
  const storage = new Map(), kept = new Map();
  const browser = new EventTarget();
  const area = map => ({
    getItem: k => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: k => map.delete(k),
  });
  const mocks = { window: browser, sessionStorage: area(storage), localStorage: area(kept) };
  for (const [key, value] of Object.entries(mocks)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const call = { url, method: options.method, headers: options.headers,
      body: options.body && JSON.parse(options.body) };
    calls.push(call);
    const { status = 200, ...payload } = respond(call);
    return Response.json(payload, { status });
  });
  return { storage, kept, browser, calls };
}

test('Đăng nhập chỉ lưu token phiên, /me và đăng xuất gửi Bearer', async t => {
  const { storage, calls } = mockApi(t, ({ url }) => ({
    data: url === '/api/auth/login' ? session : url === '/api/auth/me' ? user : { success: true },
  }));
  assert.equal(await currentUser(), null);
  assert.deepEqual(await login({ ...credentials, role: 'admin' }), user);
  assert.deepEqual([...storage.values()], [session.token]);
  assert.deepEqual(await currentUser(), user);
  await logout();
  assert.equal(storage.size, 0);
  assert.deepEqual(calls.map(c => [c.method, c.url]), [
    ['POST', '/api/auth/login'], ['GET', '/api/auth/me'], ['POST', '/api/auth/logout'],
  ]);
  assert.deepEqual(calls[0].body, credentials);
  assert.equal(calls[0].headers.Authorization, undefined);
  assert.equal(calls[0].headers['Content-Type'], 'application/json');
  for (const call of calls.slice(1)) assert.equal(call.headers.Authorization, 'Bearer ' + session.token);
});

test('Ghi nhớ đăng nhập giữ phiên sau khi đóng tab, đăng xuất hoặc đăng nhập lại thì xoá', async t => {
  const { storage, kept, calls } = mockApi(t, ({ url }) => ({ data: url === '/api/auth/login' ? session : user }));
  await login({ ...credentials, remember: 'on' });
  assert.deepEqual(calls[0].body, credentials);
  assert.deepEqual([[...storage.values()], [...kept.values()]], [[], [session.token]]);
  assert.deepEqual(await currentUser(), user);
  await login(credentials);
  assert.deepEqual([[...storage.values()], [...kept.values()]], [[session.token], []]);
  await login({ ...credentials, remember: 'on' });
  await logout();
  assert.equal(storage.size + kept.size, 0);
});

test('Đăng ký bỏ trường nhập lại và dùng ngay phiên mới', async t => {
  const { calls } = mockApi(t, () => ({ status: 201, data: session }));
  const fields = { ...credentials, name: user.name, role: 'guest' };
  assert.deepEqual(await register({ ...fields, repeat: fields.password }), user);
  assert.equal(calls[0].url, '/api/auth/register');
  assert.deepEqual(calls[0].body, fields);
});

test('401 sai mật khẩu giữ biểu mẫu, phiên hết hạn xoá token và báo chuyển đăng nhập đúng một lần', async t => {
  const { browser, storage } = mockApi(t, ({ url, body }) => {
    if (url === '/api/auth/login') return body.password === credentials.password
      ? { data: session } : { status: 401, message: 'Email hoặc mật khẩu không đúng.' };
    return { status: 401, message: 'Phiên không hợp lệ hoặc đã hết hạn.' };
  });
  let redirects = 0;
  browser.addEventListener('banstay:unauthorized', () => redirects++);
  await assert.rejects(login({ ...credentials, password: 'sai' }), /Email hoặc mật khẩu không đúng/);
  assert.equal(redirects, 0);
  await login(credentials);
  await Promise.all([currentUser(), search({})].map(promise =>
    assert.rejects(promise, { status: 401, message: 'Phiên không hợp lệ hoặc đã hết hạn.' })));
  assert.equal(redirects, 1);
  assert.equal(storage.size, 0);
  assert.equal(await currentUser(), null);
});

test('409 khi xác nhận vượt phòng chuyển nguyên văn thông báo cho giao diện', async t => {
  const message = 'Không còn đủ phòng trong thời gian này.';
  const { calls } = mockApi(t, () => ({ status: 409, message }));
  await assert.rejects(updateRequestStatus(9, 'accepted'), { status: 409, message });
  assert.equal(calls[0].url, '/api/bookings/9/status');
  assert.equal(calls[0].method, 'PATCH');
  assert.deepEqual(calls[0].body, { status: 'accepted' });
});

test('Gửi đúng các trường đặt phòng, giữ lỗi 400 và 403 từ máy chủ', async t => {
  const { calls } = mockApi(t, ({ method }) => method === 'POST'
    ? { status: 400, message: 'Số phòng hoặc số khách vượt sức chứa.' }
    : { status: 403, message: 'Bạn không có quyền thực hiện thao tác này.' });
  await assert.rejects(createRequest({ roomId: '2', ...dates, guests: 5, guest: user, status: 'accepted' }),
    { status: 400, message: 'Số phòng hoặc số khách vượt sức chứa.' });
  assert.deepEqual(calls[0].body, { roomTypeId: 2, ...dates, guests: 5, rooms: 1 });
  await assert.rejects(cancelRequest(5), { status: 403, message: 'Bạn không có quyền thực hiện thao tác này.' });
  assert.deepEqual(calls[1].body, { status: 'cancelled' });
});

test('Tìm theo đúng bộ lọc, chọn loại phòng trả về và kiểm tra lại theo ngày', async t => {
  const { calls } = mockApi(t, ({ url }) => {
    if (url.endsWith(home.slug)) return { data: home };
    if (url.includes('/availability')) return { data: [] };
    return { data: [home], pagination };
  });
  const params = { ...dates, area: home.areaId, instantBook: 'true', guests: '4', minPrice: '0', maxPrice: '500000', sort: 'price_asc' };
  const { data: [result] } = await search(params);
  assert.deepEqual(Object.fromEntries(new URL(calls[0].url, 'http://localhost').searchParams), params);
  assert.equal(result.roomId, '2');
  assert.equal(result.instantBook, true);
  const detail = await getHomestay(home.slug);
  assert.equal(detail.instantBook, true);
  assert.equal(detail.rooms[0].maxGuests, 4);
  assert.equal((await roomsForDates(detail, dates))[0].available, 0);
  assert.equal(calls.at(-1).url, `/api/homestays/${home.slug}/availability?checkIn=${dates.checkIn}&checkOut=${dates.checkOut}`);
});

test('Chỉ dùng liên hệ của chi tiết accepted, kể cả khi danh mục có liên hệ', async t => {
  const contact = { email: 'nha1@example.test', hotline: '0000000001' };
  const statuses = ['accepted', 'pending', 'cancelled', 'rejected'];
  const requests = statuses.map((status, index) => ({
    id: index + 1, homestayId: 1, roomTypeId: 2, rooms: 1, status, price: 450000, area: 'Đồng Văn', image: null,
    ...dates, contact, history: [{ toStatus: status, changedAt: '2026-12-01 08:00:00' }],
  }));
  const { calls } = mockApi(t, ({ url }) => url === '/api/bookings'
    ? { data: requests } : { data: [{ ...home, ...contact }], pagination });
  const items = await listMyRequests();
  assert.deepEqual(calls.map(c => c.url), ['/api/bookings']);
  assert.equal(items[0].image, '/images/places/anh-cao-nguyen-da-dong-van.webp');
  assert.equal(items[0].ownerEmail, contact.email);
  assert.equal(items[0].hotline, contact.hotline);
  assert.equal(items[0].total, 900000);
  assert.deepEqual(items[0].history, [{ status: 'accepted', at: '2026-12-01T08:00:00Z' }]);
  assert.ok(items.slice(1).every(item => !item.hotline && !item.ownerEmail && !item.contact));
  assert.equal((await search()).data[0].hotline, undefined);
});

test('Mở hội thoại theo ID nhà, lấy tin và gửi nội dung không tự gán người gửi', async t => {
  const thread = { id: 8, guestId: user.id, ownerName: 'Chủ 1', homestayId: home.id, homestayName: home.name };
  const msg = { id: 12, senderId: user.id, content: 'Xin chào', createdAt: '2026-12-12 01:00:00' };
  const { calls } = mockApi(t, ({ url, method }) => {
    if (url.endsWith(home.slug)) return { data: home };
    if (url.startsWith('/api/homestays')) return { data: [home], pagination };
    const item = url.endsWith('messages') ? msg : { ...thread, lastMessage: msg };
    return { data: method === 'POST' ? item : [item] };
  });
  const opened = await openConversation(home.slug);
  assert.deepEqual(calls[1].body, { homestayId: 1 });
  const [chat] = await listConversations(undefined, user);
  assert.equal(chat.other, thread.ownerName);
  assert.equal(chat.messages[0].text, msg.content);
  // Danh sách hội thoại chỉ cần một lần gọi, không tải tin và homestay riêng.
  assert.deepEqual(calls.slice(2).map(c => c.url), ['/api/conversations']);
  assert.deepEqual(await sendMessage(opened.id, ' Xin chào '), chat.messages[0]);
  assert.equal(calls.at(-1).url, '/api/conversations/8/messages');
  assert.deepEqual(calls.at(-1).body, { content: msg.content });
});

test('C2 – Upload ảnh dùng multipart và gửi lý do tới đúng API theo vai trò', async t => {
  const { management } = await import('../src/lib/apiStore.js');
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, ...options });
    return Response.json({ data: { id: 1 } });
  });
  await management.upload(3, new File(['abc'], 'nha.png', { type: 'image/png' }));
  assert.equal(calls[0].url, '/api/owner/homestays/3/images');
  assert.equal(calls[0].headers['Content-Type'], undefined);
  assert.equal(calls[0].body.get('image').name, 'nha.png');
  await management.decide(11, 'rejected', 'Tạm đóng cửa');
  await management.moderate(3, 'rejected', 'Thiếu địa chỉ');
  assert.deepEqual(calls.slice(1).map(c => [c.method, c.url, JSON.parse(c.body)]), [
    ['PATCH', '/api/bookings/11/status', { status: 'rejected', reason: 'Tạm đóng cửa' }],
    ['PATCH', '/api/admin/homestays/3/status', { status: 'rejected', reason: 'Thiếu địa chỉ' }],
  ]);
});

test('Dashboard – SĐT và ghi chú, sửa yêu cầu, huỷ kèm lý do và kiểm duyệt đánh giá', async t => {
  const api = await import('../src/lib/apiStore.js');
  const { calls } = mockApi(t, () => ({ data: { ...dates, id: 42, roomTypeId: 2, rooms: 1, price: 150000, history: [] } }));
  const guest = { phone: '0912345678', note: 'Đến lúc 18h', name:'Khách' };
  const item = await createRequest({ roomId: '2', ...dates, guests: 2, guest });
  assert.equal(item.total,300000);
  assert.deepEqual(calls[0].body, { roomTypeId: 2, ...dates, guests: 2, rooms: 1, phone:guest.phone, note:guest.note });
  await api.editRequest(42,{ roomTypeId:'3', note:'', guestId:999 });
  await api.cancelRequest(42,'Đổi lịch trình');
  await api.createReview(42,{ rating:4,comment:'Đẹp' });
  await api.replyReview(8,'Cảm ơn');
  await api.moderateReview(8,true,'Spam');
  assert.deepEqual(calls.slice(1).map(c=>[c.url,c.method,c.body]),[
    ['/api/bookings/42','PATCH',{roomTypeId:3,note:''}],
    ['/api/bookings/42/status','PATCH',{status:'cancelled',reason:'Đổi lịch trình'}],
    ['/api/bookings/42/review','POST',{rating:4,comment:'Đẹp'}],
    ['/api/reviews/8/reply','PUT',{reply:'Cảm ơn'}],
    ['/api/admin/reviews/8','PATCH',{hidden:true,reason:'Spam'}],
  ]);
});

test('Dashboard – Giữ tổng chưa đọc, điểm trung bình và gửi đúng danh sách slug',async t=>{
  const api=await import('../src/lib/apiStore.js');
  const {calls}=mockApi(t,()=>({data:[],unread:18,summary:{count:2,average:4.5}}));
  assert.equal((await api.notifications(10)).unread,18);
  assert.deepEqual((await api.homeReviews(1)).summary,{count:2,average:4.5});
  await api.mergeFavorites(['nha-co-chu-than']);
  await api.setFavorite(1,true);
  await api.setFavorite(1,false);
  await api.readNotification(2);
  await api.readAllNotifications();
  assert.deepEqual(calls[2].body,{slugs:['nha-co-chu-than']});
  assert.deepEqual(calls.map(c=>[c.method,c.url]),[
    ['GET','/api/me/notifications?limit=10'],['GET','/api/reviews/homestay/1'],
    ['POST','/api/me/favorites/merge'],['PUT','/api/me/favorites/1'],['DELETE','/api/me/favorites/1'],
    ['PATCH','/api/me/notifications/2/read'],['POST','/api/me/notifications/read-all'],
  ]);
});

test('API – Tạo yêu cầu trả ngay trạng thái đã chấp nhận, lịch sử và liên hệ', async t => {
  const contact = { email: 'nha1@example.test', hotline: '0000000001' };
  const changedAt = '2026-12-01 08:00:00';
  mockApi(t, () => ({ status: 201, data: {
    ...dates, id: 42, roomTypeId: 2, rooms: 1, status: 'accepted', contact,
    history: [{ toStatus: 'pending', changedAt }, { toStatus: 'accepted', changedAt, reason: 'Tự động xác nhận' }],
  } }));
  const request = await createRequest({ ...dates, roomId: '2', guests: 2 });
  assert.equal(request.status, 'accepted');
  assert.deepEqual(request.history.map(h => h.status), ['pending', 'accepted']);
  assert.equal(request.history[1].reason, 'Tự động xác nhận');
  assert.equal(request.ownerEmail, contact.email);
  assert.equal(request.hotline, contact.hotline);
});

test('Nhật ký hệ thống trả cả tổng số; xuất đủ mọi trang', async t => {
  const { calls } = mockApi(t, ({ url }) => ({
    data: [{ id: url.includes('page=2') ? 2 : 1 }], total: 201, page: 1, limit: 200,
  }));
  assert.equal((await management.audit({ q: 'an', page: 1, limit: 8 })).total, 201);
  assert.equal(calls[0].url, '/api/admin/audit?q=an&page=1&limit=8');
  assert.deepEqual((await management.auditAll({ q: 'an' })).map(r => r.id), [1, 2]);
});
