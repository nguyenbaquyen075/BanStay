import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingRules, guestErrors, quote, shiftDate } from '../src/lib/booking.js';
import { createOrder, readOrders, cancelOrder, cancelled } from '../src/lib/orders.js';
import staticApi from '../src/api/staticApi.js';
import homes from '../../backend/src/data/homestays.json' with { type: 'json' };
import offers from '../../backend/src/data/offers.json' with { type: 'json' };

const dates = { checkIn: '2027-01-01', checkOut: '2027-01-03', guests: 3 };

test('Tính giá thấp nhất theo đêm hoặc theo người mỗi đêm', () => {
  for (const home of homes) {
    const rules = bookingRules(home, 'stay', dates.checkIn);
    const cost = quote(home, rules, dates);
    assert.equal(cost.total, home.price * 2 * (home.priceUnit === 'người' ? 3 : 1));
    for (const change of [{ checkIn: '2026-12-31' }, { checkOut: dates.checkIn }, { checkOut: '2027-02-29' },
      { guests: 0 }, { guests: 1.5 }, { guests: home.maxGuests + 1 }]) {
      assert.ok(quote(home, rules, { ...dates, ...change }).error);
    }
  }
  assert.equal(shiftDate('2028-02-28', 1), '2028-02-29');
});

test('Đọc ưu đãi qua controller tĩnh, kiểm tra giá gốc, giá giảm và thời hạn', async () => {
  for (const offer of offers) {
    const { data: { data: item } } = await staticApi({ url: '/offers/' + offer.slug });
    const rules = bookingRules(item, 'offer', '2026-12-16');
    const selection = { guests: 3, checkIn: rules.first, checkOut: shiftDate(rules.first, 2) };
    const cost = quote(item, rules, selection);
    const units = offer.homestaySlug ? 2 : 3;
    assert.equal(cost.total, item.price * units);
    assert.equal(cost.total + cost.discount, item.originalPrice * units);
    assert.ok(quote(item, rules, { ...selection, checkIn: shiftDate(rules.first, -1) }).error);
    assert.ok(quote(item, rules, { ...selection, checkIn: shiftDate(rules.last, 1) }).error);
    assert.ok(quote(item, rules, { ...selection, guests: rules.minGuests - 1 }).error);
  }
});

test('Kiểm tra thông tin khách và đồng ý điều khoản', () => {
  const guest = { name: 'Khách', phone: '+84 912 345 678', email: '', agree: true };
  assert.deepEqual(guestErrors(guest), {});
  assert.deepEqual(Object.keys(guestErrors({ name: ' ', phone: '123', email: 'a@b', agree: false })),
    ['name', 'phone', 'email', 'agree']);
});

test('Bỏ qua dữ liệu hỏng, lưu mới nhất trước, huỷ và xử lý lỗi ghi', () => {
  let value = '{';
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => value, setItem: (_, data) => { value = data; },
  } });
  assert.deepEqual(readOrders(), []);
  value = '[null,{},123]';
  const home = homes[0];
  const details = { ...dates, type: 'stay', title: home.name, image: home.image, price: home.price,
    hotline: home.hotline, payment: 'Thanh toán tại homestay', ...quote(home, bookingRules(home, 'stay', dates.checkIn), dates) };
  const a = createOrder(details);
  const b = createOrder(details);
  assert.match(a, /^HGS-\d{6}-[A-Z0-9]{4}$/);
  assert.deepEqual(readOrders().map(o => o.code), [b, a]);
  assert.ok(cancelOrder(a));
  assert.equal(readOrders()[1].status, cancelled);
  localStorage.setItem = () => { throw new Error(); };
  assert.equal(createOrder(details), null);
  assert.equal(cancelOrder(b), false);
  delete globalThis.localStorage;
});
