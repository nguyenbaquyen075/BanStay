import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutUrl, guestErrors, matchRooms, quote, searchError, shiftDate, todayVN } from '../src/lib/booking.js';
import { accounts, demoPassword } from '../src/lib/demoFixture.js';
import { cancelRequest, createRequest, currentUser, listConversations, listMyRequests, listRooms,
  login, logout, management, notifications, openConversation, register, search, sendMessage, statuses } from '../src/lib/demoStore.js';
import staticApi from '../src/api/staticApi.js';
import homes from '../../backend/src/data/homestays.json' with { type: 'json' };

const checkIn = shiftDate(todayVN(), 3);
const stay = { checkIn, checkOut: shiftDate(checkIn, 2), guests: 2 };
const guest = { name: 'Khách mẫu', phone: '+84 900 000 000', email: 'mau@example.org' };
const signIn = id => login({ email: id + '@banstay.example', password: demoPassword });

function storage(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const data = new Map();
  const mock = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: mock });
  return mock;
}

async function selection() {
  const [room] = await listRooms();
  return { ...stay, slug: room.slug, roomId: room.id, guest };
}

test('Danh mục tĩnh, phòng mẫu và đường dẫn gửi yêu cầu cùng sử dụng slug', async t => {
  storage(t);
  const rooms = await listRooms();
  assert.ok(rooms.length >= 20);
  assert.equal(accounts.filter(a => a.role === 'owner').length, 5);
  assert.equal(accounts.filter(a => a.role === 'admin').length, 1);
  for (const home of homes) {
    const list = await listRooms(home.slug);
    assert.ok(list.length >= 2);
    const { data: { data } } = await staticApi({ url: '/homestays/' + home.slug });
    assert.equal(data.slug, home.slug);
    assert.equal(data.hotline, undefined);
    assert.equal(data.email, undefined);
    assert.equal(data.phone, undefined);
    for (const room of list) {
      assert.ok(room.quantity > 0 && room.price > 0 && room.maxGuests >= stay.guests && room.amenities.length);
      assert.equal(quote(room, stay).total, room.price * 2);
      const url = new URL(checkoutUrl(home.slug, { ...stay, roomId: room.id }), 'https://demo.local');
      assert.equal(url.pathname, '/dat-cho');
      assert.deepEqual(Object.fromEntries(url.searchParams), { slug: home.slug, ...stay, guests: '2', roomId: room.id });
    }
  }
  const result = await staticApi({ url: '/homestays', params: { area: homes[0].areaId, guests: 4, sort: 'price_asc' } });
  assert.ok(result.data.data.length);
  assert.ok(result.data.data.every(h => h.areaId === homes[0].areaId && !h.hotline));
  await assert.rejects(staticApi({ url: '/homestays/khong-co' }), e => e.response.status === 404);
});

test('Khoảng giá và sức chứa phải khớp cùng một loại phòng', async t => {
  storage(t);
  const rooms = await listRooms(homes[0].slug);
  const [double, family] = rooms;
  assert.deepEqual(matchRooms(homes, rooms, { guests: 4, maxPrice: double.price }), []);
  const [result] = matchRooms(homes, rooms, { guests: 4, minPrice: family.price, maxPrice: family.price });
  assert.equal(result.roomId, family.id);
  assert.equal(result.price, family.price);
  assert.equal(matchRooms(homes, rooms, { guests: 11 }).length, 0);
  const group = { guests: 6, rooms: 'auto', minPrice: double.price * 3, maxPrice: double.price * 3 };
  const [choice] = matchRooms(homes, rooms, group);
  assert.equal(choice.roomId, double.id);
  assert.equal(choice.roomCount, 3);
  assert.equal(choice.price, double.price * 3);
  assert.deepEqual(matchRooms(homes, [{ ...double, available: 2 }], group), []);
  assert.ok(searchError({ minPrice: '500', maxPrice: '400' }));
  assert.ok(searchError({ maxPrice: '-10' }));
  assert.ok(searchError({ guests: 0 }));
  assert.ok(searchError({ guests: '1.5' }));
  assert.ok(searchError({ minPrice: 1, maxPrice: 0 }));
  assert.deepEqual(matchRooms(homes, rooms, { maxPrice: 0 }), []);
  assert.equal(searchError({}), undefined);
});

test('Lọc theo từng đêm, chỉ trừ phòng đã chấp nhận và trả lại phòng khi huỷ', async t => {
  storage(t);
  await signIn('khach1');
  const accepted = (await listMyRequests()).find(r => r.status === 'accepted');
  const { slug, roomId, checkIn, checkOut } = accepted;
  const room = (await listRooms(slug)).find(r => r.id === roomId);
  assert.equal(room.quantity, 1);
  const params = { guests: room.maxGuests, minPrice: room.price, maxPrice: room.price, checkIn, checkOut };
  const available = async dates => {
    const { data } = await staticApi({ url: '/homestays', params: { ...params, ...dates } });
    return data.data.some(h => h.slug === slug);
  };
  assert.equal(await available(), false);
  assert.equal(await available({ checkIn: shiftDate(checkIn, -1), checkOut: shiftDate(checkIn, 1) }), false);
  assert.equal(await available({ checkIn: shiftDate(checkIn, -1), checkOut: checkIn }), true);
  assert.equal(await available({ checkIn: checkOut, checkOut: shiftDate(checkOut, 1) }), true);
  await signIn('khach2');
  const details = { ...params, slug, roomId, guest };
  await assert.rejects(createRequest(details), /đã hết/);
  await signIn('khach1');
  await cancelRequest(accepted.id);
  assert.equal(await available(), true);
  const request = await createRequest(details);
  assert.equal(request.status, 'pending');
  assert.equal(await available(), true);
});

test('Từ chối ngày thiếu, quá khứ, ngày không tồn tại, trả trước hoặc đúng ngày nhận', async t => {
  storage(t);
  await signIn('khach1');
  const valid = await selection();
  for (const change of [{ checkIn: '' }, { checkOut: '' }, { checkIn: shiftDate(todayVN(), -1) },
    { checkOut: checkIn }, { checkOut: shiftDate(checkIn, -1) }, { checkIn: '2099-02-29' }, { checkOut: '2099-02-29' }]) {
    const invalid = { ...valid, ...change };
    assert.ok(searchError(invalid));
    await assert.rejects(createRequest(invalid), /ngày/i);
  }
  assert.equal(shiftDate('2028-02-28', 1), '2028-02-29');
});

test('Chặn sai phòng, vượt sức chứa và thông tin khách không hợp lệ', async t => {
  storage(t);
  await signIn('khach1');
  const valid = await selection();
  for (const guests of [0, 1.5, 3, -1]) await assert.rejects(createRequest({ ...valid, guests }), /khách/);
  await assert.rejects(createRequest({ ...valid, slug: homes[1].slug }), /loại phòng/);
  assert.deepEqual(guestErrors(guest), {});
  assert.deepEqual(Object.keys(guestErrors({ name: ' ', phone: '123', email: 'a@b' })), ['name', 'phone', 'email']);
  await assert.rejects(createRequest({ ...valid, guest: { ...guest, phone: '12' } }), /điện thoại/);
});

test('Khi tắt xác nhận tức thì, yêu cầu chờ xử lý, không nhận giá, trạng thái hoặc danh tính do khách tự gán', async t => {
  storage(t);
  const details = await selection();
  await assert.rejects(createRequest(details), /đăng nhập/);
  const user = await signIn('khach1');
  const created = await createRequest({ ...details, total: 1, guestId: 'khach2', status: 'accepted' });
  assert.equal(created.status, 'pending');
  assert.equal(created.guestId, user.id);
  assert.equal(created.total, (await listRooms())[0].price * 2);
  assert.equal(created.history.length, 1);
  assert.equal((await listMyRequests())[0].id, created.id);
  await logout();
  assert.equal(await currentUser(), null);
  await assert.rejects(listMyRequests(), /đăng nhập/);
  await signIn('khach2');
  const mine = await listMyRequests();
  assert.ok(mine.length && mine.every(r => r.guestId === 'khach2'));
  await assert.rejects(cancelRequest(created.id), /quyền/);
  await signIn('khach1');
  assert.equal((await listMyRequests())[0].status, 'pending');
});

test('Chỉ huỷ khi chờ hoặc đã chấp nhận, lưu thời điểm và ẩn liên hệ sau huỷ', async t => {
  storage(t);
  await signIn('khach1');
  const mine = await listMyRequests();
  assert.deepEqual(mine.map(r => r.status), Object.keys(statuses));
  for (const item of mine) {
    assert.equal(!!item.ownerEmail, item.status === 'accepted');
    if (['pending', 'accepted'].includes(item.status)) {
      const updated = await cancelRequest(item.id);
      assert.equal(updated.status, 'cancelled');
      assert.equal(updated.history.length, item.history.length + 1);
      assert.ok(Number.isFinite(Date.parse(updated.history.at(-1).at)));
    }
    await assert.rejects(cancelRequest(item.id), /Chỉ có thể/);
  }
  assert.ok((await listMyRequests()).every(r => !r.ownerEmail));
});

test('Hội thoại riêng theo khách và homestay, chỉ hai người tham gia được gửi và đọc', async t => {
  storage(t);
  await signIn('khach3');
  const thread = await openConversation(homes[0].slug);
  assert.equal((await openConversation(thread.slug)).id, thread.id);
  await assert.rejects(sendMessage(thread.id, '  '));
  await sendMessage(thread.id, 'Hỏi phòng');
  for (const id of ['khach2', 'chu2', 'admin']) {
    await signIn(id);
    assert.ok(!(await listConversations()).some(c => c.id === thread.id));
    await assert.rejects(sendMessage(thread.id, 'Tin khác'), /quyền/);
  }
  await signIn(thread.ownerId);
  await sendMessage(thread.id, 'Xin chào');
  await signIn('khach3');
  assert.deepEqual((await listConversations())[0].messages.map(m => m.text), ['Hỏi phòng', 'Xin chào']);
});

test('Đăng ký và đăng nhập, không cho tự cấp quản trị hoặc đặt chỗ sai vai trò', async t => {
  storage(t);
  const fields = { name: guest.name, email: guest.email, password: demoPassword, role: 'owner' };
  await assert.rejects(register({ ...fields, role: 'admin' }));
  await assert.rejects(register({ ...fields, password: 'abc' }));
  const user = await register(fields);
  assert.ok(!accounts.some(account => account.email === fields.email));
  assert.equal(user.hash, undefined);
  await assert.rejects(register({ ...fields, email: guest.email.toUpperCase() }), /đã được/);
  await logout();
  await assert.rejects(login({ ...fields, password: 'sai' }));
  assert.deepEqual(await login(fields), user);
  assert.deepEqual(await currentUser(), user);
  await assert.rejects(createRequest(await selection()), /tài khoản khách/);
  await assert.rejects(listMyRequests(), /tài khoản khách/);
  await assert.rejects(openConversation(homes[0].slug), /tài khoản khách/);
});

test('Báo đúng trường sai và giữ dữ liệu riêng của khách mới sau khi đăng nhập lại', async t => {
  storage(t);
  const fields = { name: guest.name, email: guest.email, password: demoPassword, role: 'guest' };
  await assert.rejects(register({ ...fields, name: ' ' }), { field: 'name' });
  await assert.rejects(login({ ...fields, email: 'sai' }), { field: 'email' });
  await assert.rejects(login({ ...fields, password: '' }), { field: 'password' });
  assert.equal(await currentUser(), null);
  const user = await register(fields);
  assert.deepEqual(await listMyRequests(), []);
  assert.deepEqual(await listConversations(), []);
  const request = await createRequest(await selection());
  await logout();
  await assert.rejects(listConversations(), /đăng nhập/);
  await assert.rejects(cancelRequest(request.id), /đăng nhập/);
  await login(fields);
  const mine = await listMyRequests();
  assert.equal(mine.length, 1);
  assert.equal(mine[0].guestId, user.id);
  assert.equal(mine[0].id, request.id);
});

test('Không báo thành công nếu lưu thất bại, không ghi đè dữ liệu hỏng', async t => {
  const mock = storage(t);
  await signIn('khach1');
  const items = await listMyRequests();
  mock.setItem = () => { throw new Error(); };
  await assert.rejects(createRequest(await selection()), /Không lưu/);
  await assert.rejects(cancelRequest(items[0].id), /Không lưu/);
  assert.deepEqual(await listMyRequests(), items);
  mock.getItem = () => '{';
  await assert.rejects(currentUser(), /bị lỗi/);
});

test('Demo – Xác nhận tức thì theo cài đặt của đúng chủ, báo hai bên và mở liên hệ', async t => {
  storage(t);
  const details = await selection();
  const { slug } = details;
  const filtered = async () => (await search({ instantBook: true })).data;
  assert.equal((await filtered()).length, 3);
  await signIn('chu2');
  await assert.rejects(management.settings(slug, { instantBook: true }), /quyền/);
  await signIn('chu1');
  await assert.rejects(management.settings(slug, { instantBook: 'false' }), /true hoặc false/);
  const home = await management.settings(slug, { instantBook: true });
  assert.equal(home.status, 'approved');
  assert.ok((await filtered()).some(h => h.slug === slug && h.instantBook));
  await signIn('khach1');
  const request = await createRequest(details);
  assert.equal(request.status, 'accepted');
  assert.deepEqual(request.history.map(h => h.status), ['pending', 'accepted']);
  assert.equal(request.history[1].reason, 'Tự động xác nhận');
  assert.equal(request.ownerEmail, home.email);
  assert.equal((await listMyRequests())[0].ownerEmail, home.email);
  assert.match((await notifications()).data[0].title, /Đã chấp nhận/);
  await signIn('chu1');
  assert.equal((await notifications()).data[0].link, '/quan-ly/yeu-cau/' + request.id);
  await management.settings(slug, { instantBook: false });
  await signIn('khach2');
  const pending = await createRequest(details);
  assert.equal(pending.status, 'pending');
  assert.equal(pending.ownerEmail, undefined);
});

test('Demo – Xác nhận tức thì tính cả ngày bị chặn giữa kỳ, huỷ trả phòng ngay', async t => {
  storage(t);
  const details = await selection();
  const { slug, roomId } = details;
  await signIn('chu1');
  await management.settings(slug, { instantBook: true });
  await management.addBlock(roomId, {
    startDate: shiftDate(checkIn, 1), endDate: details.checkOut, rooms: 2, reason: 'bao_tri',
  });
  await signIn('khach1');
  await assert.rejects(createRequest({ ...details, rooms: 2 }), { status: 409 });
  const accepted = await createRequest(details);
  await signIn('khach2');
  await assert.rejects(createRequest(details), { status: 409 });
  await signIn('khach1');
  await cancelRequest(accepted.id);
  assert.equal((await listMyRequests())[0].ownerEmail, undefined);
  await signIn('khach2');
  assert.equal((await createRequest(details)).status, 'accepted');
});
