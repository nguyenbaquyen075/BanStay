import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { demoPassword } from '../src/lib/demoFixture.js';
import { displayDate, shiftDate, todayVN } from '../src/lib/booking.js';

const dir = await mkdtemp(join(tmpdir(), 'banstay-ui-'));
let app, root, window;
const el = selector => document.querySelector(selector);
const button = name => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === name);
const login = name => app.store.login({ email: name + '@banstay.example', password: demoPassword });
async function waitFor(query) {
  for (let i = 0; i < 500; i++) {
    const result = await query();
    if (result) return result;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.fail(document.body.textContent.slice(-500));
}
async function show(path, selector) {
  root?.unmount();
  root = app.render(path);
  return waitFor(() => el(selector));
}
before(async () => {
  // Chạy chính App và router, không cần máy chủ Vite hay đọc .env.
  window = new JSDOM('<div id="root"></div>', { url: 'https://banstay.test' }).window;
  globalThis.window = window;
  for (const key of ['document', 'localStorage', 'sessionStorage', 'FormData', 'Event', 'HTMLElement', 'Node'])
    Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
  window.scrollTo = () => {};
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  const outfile = join(dir, 'app.mjs');
  await build({
    stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
      import { createRoot } from 'react-dom/client';
      import { MemoryRouter, useLocation } from 'react-router-dom';
      import App from './src/App.jsx';
      export * as store from './src/lib/store.js';
      export { homestayApi } from './src/api/client.js';
      export { seasonOf } from './src/lib/season.js';
      import { createElement } from 'react';
      import useResource from './src/api/useResource.js';
      export function probe() {
        const seen = { renders: [] };
        function Probe({ load }) {
          const resource = useResource(load);
          seen.renders.push(seen.last = resource);
          return null;
        }
        const root = createRoot(document.createElement('div'));
        return Object.assign(seen, { show: load => root.render(createElement(Probe, { load })), unmount: () => root.unmount() });
      }
      function Location() {
        const { pathname, search, hash } = useLocation();
        return <output id="location">{pathname + search + hash}</output>;
      }
      export function render(path) {
        const root = createRoot(document.getElementById('root'));
        root.render(<MemoryRouter initialEntries={[path]}><App /><Location /></MemoryRouter>);
        return root;
      }` },
    bundle: true, outfile, format: 'esm', jsx: 'automatic', loader: { '.css': 'empty' },
    define: { 'import.meta.env': '{"VITE_STATIC_API":"1"}', 'process.env.NODE_ENV': '"production"' },
  });
  app = await import(outfile);
});
beforeEach(() => {
  root?.unmount();
  root = null;
  localStorage.clear();
});
after(async () => {
  root?.unmount();
  window.close();
  await rm(dir, { recursive: true, force: true });
});

test('Trang đăng nhập, đăng ký và khôi phục có liên kết về trang chủ và ẩn header site', async () => {
  for (const path of ['/dang-nhap', '/dang-ky', '/quen-mat-khau', '/dat-lai-mat-khau']) {
    await show(path, '.auth-page form');
    assert.equal(el('header.top'), null, path);
    assert.ok(el('main a.brand[href="/"]'), path);
    assert.equal(el('main a[href="/"]:not(.brand)')?.textContent, '← Về trang chủ', path);
  }
});

test('Đăng nhập demo – mỗi vai trò vào thẳng trang tổng quan của mình', async () => {
  for (const [label, id, role, target] of [
    ['Khách hàng', 'khach1', 'guest', '/tai-khoan'],
    ['Chủ homestay', 'chu1', 'owner', '/quan-ly'],
    ['Quản trị viên', 'admin', 'admin', '/quan-tri'],
  ]) {
    await show('/dang-nhap', '.auth-demo button:enabled');
    const card = [...document.querySelectorAll('.auth-demo button')].find(b => b.textContent.includes(label));
    assert.ok(card.textContent.includes(id + '@banstay.example'));
    const form = el('.auth-page form');
    card.click();
    await waitFor(() => el(`a[aria-current="page"][href="${target}"]`));
    assert.equal(el('#location').textContent, target);
    const user = await app.store.currentUser();
    assert.equal(user.id, id);
    assert.equal(user.role, role);
    assert.equal(form.elements.email.value, '');
    assert.equal(form.elements.password.value, '');
    await app.store.logout();
  }
});

test('Đăng nhập từ trang chủ vào tài khoản, vẫn xem được trang chủ sau đăng nhập', async () => {
  (await show('/', '.top-login')).click();
  await waitFor(() => el('.auth-page button.green:enabled'));
  const form = el('.auth-page form');
  form.elements.email.value = 'khach1@banstay.example';
  form.elements.password.value = demoPassword;
  form.requestSubmit();
  const brand = await waitFor(() => el('.dash-brand'));
  assert.equal(el('#location').textContent, '/tai-khoan');
  brand.click();
  await waitFor(() => el('header.top .public-bell'));
  assert.equal(el('#location').textContent, '/');
});

test('Bấm Đăng nhập trên thanh đầu trang ở trang công khai vẫn vào tổng quan', async () => {
  (await show('/homestay', '.top-login')).click();
  const card = await waitFor(() => el('.auth-demo button:enabled'));
  card.click();
  await waitFor(() => el('.dashboard'));
  assert.equal(el('#location').textContent, '/tai-khoan');
});

test('Để trống ô đăng nhập thì báo đúng ô cần nhập', async () => {
  await show('/dang-nhap', '.auth-page button.green:enabled');
  el('.auth-page button.green').click();
  await waitFor(() => el('#auth-error'));
  assert.equal(el('#auth-error').textContent, 'Vui lòng nhập email.');
  assert.equal(document.activeElement.name, 'email');
  assert.equal(el('input[name=email]').getAttribute('aria-invalid'), 'true');
});

test('Đăng ký chủ homestay từ trang đặt chỗ sẽ vào trang quản lý', async () => {
  (await show('/dat-cho', '.auth-page a[href="/dang-ky"]')).click();
  const input = await waitFor(() => el('input[name=role][value=owner]'));
  input.click();
  const form = input.form;
  form.elements.name.value = 'Chủ nhà mới';
  form.elements.email.value = 'new-owner@example.test';
  form.elements.password.value = form.elements.repeat.value = demoPassword;
  form.requestSubmit();
  await waitFor(() => el('.dashboard'));
  assert.equal(el('#location').textContent, '/quan-ly');
});

test('Đăng nhập giữ đường dẫn hợp lệ và bỏ qua trang của vai trò khác', async () => {
  const messages = '/tai-khoan/tin-nhan?homestay=nha-co-chu-than#chat';
  for (const [from, account, target] of [
    [messages, 'khach1', messages],
    ['/quan-tri/nguoi-dung?trang=2', 'khach1', '/tai-khoan'],
    ['/dat-cho?slug=nha-co-chu-than', 'chu1', '/quan-ly'],
    ['/tai-khoan/yeu-thich', 'admin', '/quan-tri'],
  ]) {
    await show(from, 'main a[href="/dang-nhap"], .auth-demo button:enabled');
    el('main a[href="/dang-nhap"]')?.click();
    await waitFor(() => el('.auth-demo button:enabled'));
    const card = [...document.querySelectorAll('.auth-demo button')].find(b => b.textContent.includes(account + '@'));
    card.click();
    await waitFor(() => el('#location')?.textContent === target && el('.dashboard'));
    await app.store.logout();
  }
});

test('C2 – Chặn cả đường dẫn con khi đăng nhập sai vai trò', async () => {
  await show('/quan-ly/yeu-cau?status=pending', '.auth-demo button:enabled');
  assert.equal(el('#location').textContent, '/dang-nhap');
  [...document.querySelectorAll('.auth-demo button')].find(b => b.textContent.includes('chu1@')).click();
  await waitFor(() => el('#location').textContent === '/quan-ly/yeu-cau?status=pending' && el('.dashboard'));
  // Chủ động đăng xuất vẫn về trang chủ, không bị chuyển sang trang đăng nhập.
  (await waitFor(() => button('Đăng xuất'))).click();
  await waitFor(() => el('header.top'));
  assert.equal(el('#location').textContent, '/');
  for (const [account, path] of [['khach1', '/quan-ly'], ['chu1', '/quan-tri/nguoi-dung'], ['admin', '/quan-ly/lich']]) {
    await login(account);
    await show(path, 'main [role=alert]');
    assert.match(el('h1').textContent, /403/);
    assert.equal(el('.mg'), null);
  }
});

test('C2 – Chủ xem tồn phòng, xác nhận nhận khách, lịch và lịch sử cập nhật', async () => {
  await login('chu1');
  const api = app.store.management;
  const r = await api.booking(false, 'BS-0001');
  await show('/quan-ly/yeu-cau/' + r.id, '.mg-timeline');
  (await waitFor(() => button('Chấp nhận'))).click();
  assert.match(el('main').textContent, /3\/3 phòng trống/);
  assert.equal((await api.booking(false, r.id)).status, 'pending');
  (await waitFor(() => button('Xác nhận chấp nhận'))).click();
  await waitFor(() => el('.mg-timeline')?.textContent.includes('Đã chấp nhận'));
  assert.equal((await api.availability(r.roomTypeId, r.checkIn, r.checkOut)).available, 2);
  assert.ok(el('.mg-toast'));
});

test('C2 – Từ chối yêu cầu cần lý do và ghi lại người thao tác', async () => {
  await login('chu1');
  await show('/quan-ly/yeu-cau/BS-0001', '.mg-timeline');
  (await waitFor(() => button('Từ chối'))).click();
  (await waitFor(() => button('Xác nhận từ chối'))).click();
  await waitFor(() => el('textarea[aria-invalid=true]'));
  el('textarea').value = 'Tạm ngừng đón khách';
  button('Xác nhận từ chối').click();
  await waitFor(() => el('.mg-timeline')?.textContent.includes('Tạm ngừng đón khách'));
  assert.match(el('.mg-timeline').textContent, /Chủ Mai/);
  assert.equal((await app.store.management.booking(false, 'BS-0001')).status, 'rejected');
});

test('C2 – Phòng cuối được nhận trong lúc xác nhận, 409 hiển thị trong hộp thoại', async () => {
  await login('chu1');
  const api = app.store.management;
  const r = await api.booking(false, 'BS-0001');
  await show('/quan-ly/yeu-cau/' + r.id, '.mg-timeline');
  (await waitFor(() => button('Chấp nhận'))).click();
  const confirm = await waitFor(() => button('Xác nhận chấp nhận'));
  // Một phiên khác nhận đủ cả ba phòng sau lần kiểm tra tồn phòng.
  await login('khach2');
  const other = await app.store.createRequest({ ...r, rooms: 3, guest: { name: 'Thử', phone: '0900000000' } });
  await assert.rejects(app.store.createRequest({ ...r, phone: '0900000000' }), /ngày giao nhau/);
  await login('chu1');
  await api.decide(other.id, 'accepted');
  confirm.click();
  const error = await waitFor(() => el('dialog [role=alert]'));
  assert.equal(error.textContent, 'Đã đủ phòng cho khoảng ngày này');
  assert.equal((await api.booking(false, r.id)).status, 'pending');
});

test('C2 – Duyệt làm nhà xuất hiện trong tìm kiếm, ẩn lại và lưu nhật ký', async () => {
  await login('chu1');
  const api = app.store.management;
  const h = (await api.homes(false))[0];
  const visible = async () => (await app.store.search({})).data.some(item => item.slug === h.slug);
  await api.saveHome(h.id, { ...h, name: 'Nhà đã sửa' });
  assert.equal(await visible(), false);
  await login('admin');
  await show('/quan-tri/homestay/' + h.id, '.mg-panel');
  button('Duyệt').click();
  (await waitFor(() => button('Xác nhận duyệt'))).click();
  await waitFor(() => button('Ẩn'));
  assert.equal(await visible(), true);
  button('Ẩn').click();
  (await waitFor(() => el("dialog textarea[name=reason]"))).value = "Tạm ẩn để kiểm tra";
  (await waitFor(() => button('Xác nhận ẩn'))).click();
  await waitFor(() => button('Hiện lại'));
  assert.equal(await visible(), false);
  assert.deepEqual((await api.log()).map(x => x.status), ['hidden', 'approved']);
  await show('/quan-tri/yeu-cau/BS-0001', '.mg-timeline');
  assert.equal(button('Chấp nhận'), undefined);
  assert.equal(button('Từ chối'), undefined);
});

test('C2 – Tạo nhà và nhập loại phòng, báo lỗi dưới từng trường, xoá có xác nhận', async () => {
  await login('chu1');
  await show('/quan-ly/homestay/tao', 'input[name=name]');
  button('Tạo homestay').click();
  await waitFor(() => el('#err-name'));
  assert.equal(document.querySelectorAll('.mg-field [aria-invalid=true]').length, 6);
  const fields = { name: 'Nhà ven suối', areaId: 'du-gia', address: 'Du Già', description: 'Nhà sàn',
    hotline: '0900000000', email: 'nhasan@example.test' };
  for (const [key, value] of Object.entries(fields)) el('[name=' + key + ']').value = value;
  button('Tạo homestay').click();
  (await waitFor(() => button('Xác nhận'))).click();
  (await waitFor(() => button('+ Thêm loại phòng'))).click();
  (await waitFor(() => button('Lưu và gửi duyệt'))).click();
  await waitFor(() => el('#err-quantity'));
  assert.equal(document.querySelectorAll('dialog [aria-invalid=true]').length, 4);
  for (const [key, value] of Object.entries({ name: 'Nhà gỗ', capacity: 2, quantity: 5, price: 300000 }))
    el('dialog [name=' + key + ']').value = value;
  button('Lưu và gửi duyệt').click();
  await waitFor(() => el('tbody')?.textContent.includes('Nhà gỗ'));
  button('Xoá').click();
  (await waitFor(() => button('Xác nhận xoá'))).click();
  await waitFor(() => el('.mg-empty'));
  const h = (await app.store.management.homes(false)).find(item => item.name === fields.name);
  assert.equal(h.status, 'pending');
  assert.equal(h.roomTypes.length, 0);
});

test('C2 – Quản trị lọc người dùng, chuyển trang, khoá, mở khoá và không tự khoá', async () => {
  await login('admin');
  await show('/quan-tri/nguoi-dung', 'tbody');
  el('[aria-label="Trang sau"]').click();
  await waitFor(() => document.querySelectorAll('tbody tr').length === 1);
  const select = el('[aria-label="Vai trò"]');
  select.value = 'admin';
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await waitFor(() => el('tbody')?.textContent.includes('Tài khoản của bạn'));
  assert.equal(button('Khoá'), undefined);
  await assert.rejects(app.store.management.lock('admin', true), /tự khoá/);
  await show('/quan-tri/nguoi-dung/chu1', '.mg-facts');
  button('Khoá').click();
  (await waitFor(() => button('Xác nhận khoá'))).click();
  await waitFor(() => button('Mở khoá'));
  await assert.rejects(login('chu1'), /bị khoá/);
  button('Mở khoá').click();
  (await waitFor(() => button('Xác nhận mở khoá'))).click();
  await waitFor(() => el('.mg-timeline')?.children.length === 2);
  await login('chu1');
});

test('Tổng quan và menu chủ nhà cùng cập nhật khi tin nhắn được đọc ở nơi khác', async t => {
  await login('chu1');
  const before = await app.store.management.unread();
  const thread = (await app.store.listConversations()).find(row => row.unread);
  t.mock.timers.enable({ apis: ['setInterval'] });
  const badge = () => el('.navlink[href="/quan-ly/tin-nhan"] .counter')?.textContent || '0';
  const metric = () => el('.metric[href="/quan-ly/tin-nhan"] .value')?.textContent;
  await show('/quan-ly/tong-quan', '.tasks');
  await waitFor(() => badge() === String(before) && metric() === badge());
  await app.store.markRead(thread.id, thread.messages.at(-1).id);
  t.mock.timers.tick(30000);
  await waitFor(() => badge() === String(before - thread.unread));
  assert.equal(metric(), badge());
  assert.equal(el('.task[href="/quan-ly/tin-nhan"] b').textContent, badge());
});

test('C2 – Tin chưa đọc trên điện thoại chỉ giảm khi mở cuộc trò chuyện', async () => {
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  await login('chu1');
  const before = await app.store.management.unread();
  await show('/tin-nhan', '.inbox nav a');
  assert.equal(el('.chat-pane'), null);
  assert.equal(await app.store.management.unread(), before);
  el('.inbox nav a').click();
  await waitFor(() => el('.chat-pane'));
  assert.match(el('.bubbletime time').textContent, /\d{2}\/\d{2}\/\d{4}/);
  // Chat đánh dấu đã đọc trong effect sau khi khung hội thoại xuất hiện.
  await waitFor(async () => (await app.store.management.unread()) === before - 1);
  assert.equal(await app.store.management.unread(), before - 1);
});

test('Dashboard – Gộp yêu thích cũ, bỏ thích và tách biệt tài khoản',async()=>{
  const slug='nha-co-chu-than';
  localStorage.setItem('hagiang-favorites',JSON.stringify({[slug]:'Nhà cổ'}));
  await login('khach1');
  await show('/tai-khoan/yeu-thich','.favorite');
  assert.equal(localStorage.getItem('hagiang-favorites'),null);
  assert.equal((await app.store.favorites())[0].slug,slug);
  el('.favorite .love').click();
  await waitFor(()=>el('main .mg-empty'));
  assert.deepEqual(await app.store.favorites(),[]);
  await app.store.setFavorite(slug,true);
  await login('khach2');
  assert.deepEqual(await app.store.favorites(),[]);
});

test('Dashboard – Sửa yêu cầu qua đường dẫn cũ, huỷ kèm lý do và thông báo cho chủ nhà',async()=>{
  await login('khach1');
  await show('/yeu-cau','main .mg-timeline');
  const row=await waitFor(()=>button('#BS-0001'));
  row.click();
  (await waitFor(()=>button('Sửa yêu cầu'))).click();
  (await waitFor(()=>el('dialog input[name=phone]'))).value='0912345678';
  el('dialog textarea').value='Đến sớm';
  button('Lưu thay đổi').click();
  await waitFor(()=>el('.side-panel')?.textContent.includes('Đến sớm'));
  button('Huỷ yêu cầu').click();
  (await waitFor(()=>button('Xác nhận huỷ'))).click();
  await waitFor(()=>el('.mg-timeline')?.textContent.includes('Đổi lịch trình'));
  await login('chu1');
  const b=await app.store.management.booking(false,'BS-0001');
  assert.equal(b.status,'cancelled');
  assert.equal(b.guestPhone,'0912345678');
  assert.equal(b.note,'Đến sớm');
  assert.equal((await app.store.notifications()).unread,2);
  await app.store.readAllNotifications();
  assert.equal((await app.store.notifications()).unread,0);
});

test('Dashboard – Báo cáo tin của người khác, chặn gửi trùng và không cho quản trị xem chat',async()=>{
  await login('khach1');
  await show('/tin-nhan?c=chat-0','.chat-pane');
  el('.message:not(.mine) .report-link').click();
  (await waitFor(()=>button('Gửi báo cáo'))).click();
  await waitFor(()=>el('.mg-toast'));
  const [report]=await app.store.reports();
  assert.equal(report.targetType,'message');
  await assert.rejects(app.store.report(report),/đã báo cáo/);
  await login('admin');
  await show('/tin-nhan','main .mg-panel');
  assert.equal(el('.chat-pane'),null);
});

test('D3 – Chọn trên thẻ, giới hạn ba nhà, xem bảng sau khi tải lại và mở trang gửi yêu cầu', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  await show('/homestay', '.home-card .compare-choice');
  const choices = [...document.querySelectorAll('.home-card .compare-choice')];
  for (const choice of choices.slice(0, 3)) {
    choice.click();
    await waitFor(() => choice.getAttribute('aria-pressed') === 'true');
  }
  choices[3].click();
  await waitFor(() => el('.mg-toast')?.textContent.includes('tối đa 3'));
  assert.match(el('.compare-bar').textContent, /3\/3/);
  await show('/so-sanh', '.compare-scroll table');
  assert.equal(document.querySelectorAll('.compare-photo').length, 3);
  assert.match(el('table').textContent, /Sức chứa tối đa/);
  el('.compare-photo button').click();
  await waitFor(() => document.querySelectorAll('.compare-photo').length === 2);
  assert.match(el('td a.green').getAttribute('href'), /^\/dat-cho\?slug=/);
  el('td a.green').click();
  await waitFor(() => el('form input[name=email]'));
});

test('D3 – Mở chi tiết, xem lại trong tổng quan, xoá lịch sử và tách khách vãng lai', async () => {
  await show('/homestays/nha-co-chu-than', '.bk-lead .compare-choice');
  await show('/tai-khoan/da-xem', '.recent-home');
  await login('khach1');
  await show('/tai-khoan/da-xem', '.mg-empty');
  await show('/homestays/cuc-bac-homestay', '.bk-lead .compare-choice');
  const link = await show('/tai-khoan/tong-quan', '.recent-home');
  assert.equal(link.getAttribute('href'), '/homestays/cuc-bac-homestay');
  await show('/tai-khoan/da-xem', '.recent-home');
  button('Xoá lịch sử').click();
  await waitFor(() => el('.mg-empty'));
  assert.equal(button('Xoá lịch sử'), undefined);
  assert.ok(el('.mg-empty svg'));
  assert.ok(el('.mg-empty a.btn[href="/homestay"]'));
  await app.store.logout();
  assert.equal((await show('/tai-khoan/da-xem', '.recent-home')).getAttribute('href'), '/homestays/nha-co-chu-than');
});

test('D3 – Chủ xem lịch sử, nhắn đúng khách, thu gọn menu và tìm nhanh bằng bàn phím', async () => {
  await login('chu1');
  await show('/quan-ly/khach-hang', 'tbody tr');
  el('.side-toggle').click();
  await waitFor(() => el('.shell.collapsed'));
  button('Minh Anh').click();
  await waitFor(() => el('dialog a[href="/quan-ly/yeu-cau/BS-0001"]'));
  el('dialog .btn').click();
  await waitFor(() => el('.chathead')?.textContent.includes('Minh Anh'));
  const input = await show('/quan-ly/khach-hang', '.shell.collapsed');
  assert.equal(input.querySelector('.scenery'), null);
  const search = el('[role=combobox]');
  const type = value => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(search, value);
    search.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const press = key => search.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }));
  type('m');
  assert.equal(el('[role=listbox]'), null);
  type('Minh Anh');
  await waitFor(() => el('[role=listbox]')?.textContent.includes('Hội thoại'));
  press('ArrowUp');
  await waitFor(() => el('[role=option][aria-selected=true]')?.textContent.includes('Hội thoại'));
  press('Escape');
  await waitFor(() => !el('[role=listbox]'));
  type('BS-0001');
  await waitFor(() => el('[role=option]'));
  press('ArrowDown');
  await waitFor(() => search.getAttribute('aria-activedescendant') === 'quick-0');
  press('Enter');
  await waitFor(() => el('.mg-timeline'));
  assert.match(el('.side-panel').textContent, /BS-0001/);
});

test('D3 – Quản trị gửi thông báo, loại tài khoản khoá và lưu nhật ký demo', async () => {
  await login('admin');
  const api = app.store.management;
  await api.lock('khach2', true);
  await show('/quan-tri/thong-bao-he-thong', 'input[name=title]');
  el('input[name=title]').value = 'Lịch đón khách';
  el('select[name=audience]').value = 'guest';
  el('input[name=link]').value = '//example.org';
  button('Gửi thông báo').click();
  await waitFor(() => el('form [role=alert]'));
  el('input[name=link]').value = '/homestay';
  button('Gửi thông báo').click();
  await waitFor(() => el('tbody')?.textContent.includes('Lịch đón khách'));
  assert.equal((await api.announcements())[0].recipientCount, 2);
  assert.equal((await api.audit()).data[0].action, 'announcement.create');
  const found = await api.audit({ q: 'lich don khach', limit: 1 });
  assert.deepEqual([found.total, found.page, found.limit, found.data.length], [1, 1, 1, 1]);
  assert.equal((await api.audit({ action: 'announcement' })).total, 0);
  assert.equal((await api.auditAll({ q: 'khong co' })).length, 0);
  await login('khach1');
  assert.equal((await app.store.notifications()).data[0].type, 'system');
  await assert.rejects(api.announcements(), /quyền/);
});

test('D3 – Lọc khách theo homestay trước khi đếm, lấy số liên hệ và xuất CSV', async t => {
  await login('khach1');
  const slug = 'auberge-de-meo-vac';
  const room = (await app.store.listRooms(slug))[0];
  const checkIn = shiftDate(todayVN(), 200);
  const request = await app.store.createRequest({ slug, roomId: room.id, checkIn,
    checkOut: shiftDate(checkIn, 1), guests: 1, phone: '0912345678' });
  await login('chu1');
  await app.store.management.decide(request.id, 'accepted');
  await show('/quan-ly/khach-hang', 'tbody tr');
  const row = () => button('Minh Anh').closest('tr');
  assert.equal(row().cells[2].textContent, '2');
  assert.equal(row().cells[3].textContent, '1');
  const checkOut = shiftDate(checkIn, 1);
  assert.equal(row().cells[5].textContent,
    displayDate(checkIn).slice(0, checkIn.slice(0, 7) === checkOut.slice(0, 7) ? 2 : 10) + '–' + displayDate(checkOut));
  const select = el('select[aria-label=Homestay]');
  select.value = 'nha-co-chu-than';
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await waitFor(() => row().cells[2].textContent === '1');
  assert.equal(row().cells[1].textContent, '—');
  assert.equal(row().cells[3].textContent, '0');
  let file;
  t.mock.method(URL, 'createObjectURL', blob => { file = blob; return 'blob:banstay-test'; });
  t.mock.method(window.HTMLAnchorElement.prototype, 'click', () => {});
  button('Xuất CSV').click();
  const csv = await file.text();
  assert.match(csv, /Minh Anh/);
  assert.doesNotMatch(csv, /0912345678|Auberge/);
});

test('Xác nhận tức thì – Bật trong Chính sách, lọc, xem chi tiết và gửi yêu cầu', async () => {
  await login('chu1');
  const slug = 'nha-co-chu-than';
  const toggle = await show('/quan-ly/homestay/' + slug + '?tab=policy', '[role=switch][aria-label^="Xác nhận tức thì"]');
  assert.equal(toggle.checked, false);
  toggle.click();
  await waitFor(() => toggle.checked && !toggle.disabled);
  assert.equal((await app.store.management.home(slug)).status, 'approved');
  button('Thông tin').click();
  await waitFor(() => el('input[name=name]'));
  button('Chính sách').click();
  await waitFor(() => el('[role=switch][aria-label^="Xác nhận tức thì"]')?.checked);
  await login('khach1');
  await app.store.updateProfile({ phone: '0900000000' });
  await show('/homestay', '.home-card');
  el('.filters input[type=checkbox]').click();
  await waitFor(() => document.querySelectorAll('.home-card').length === 4);
  assert.equal(document.querySelectorAll('.home-card .instant-badge').length, 4);
  el('#stay-' + slug + ' .home-card__book').click();
  await waitFor(() => el('.bk-lead .instant-badge'));
  assert.match(el('#gui-yeu-cau').textContent, /Yêu cầu sẽ được xác nhận ngay nếu còn phòng/);
  (await waitFor(() => el('#gui-yeu-cau > button.green:enabled'))).click();
  await waitFor(() => button('Xem lại yêu cầu')?.disabled === false);
  button('Xem lại yêu cầu').click();
  (await waitFor(() => button('Gửi yêu cầu đặt chỗ'))).click();
  await waitFor(() => el('.mg-timeline')?.textContent.includes('Tự động xác nhận'));
  assert.match(el('main .notice.ok').textContent, /đã được xác nhận/);
  assert.match(el('.side-panel').textContent, /chu1@banstay.example/);
  assert.equal(button('Sửa yêu cầu'), undefined);
});

test('Banner homestay tính giá trên toàn bộ kết quả và đổi theo khu vực', async () => {
  await show('/homestay?sort=price_desc', '.home-card');
  const banner = el('.catalog-banner');
  assert.ok(el('.catalog-banner + .catalog-search + .catalog-areas'));
  assert.equal(banner.querySelector('h1').textContent, 'Homestay ở Hà Giang');
  assert.equal(banner.querySelector('p').textContent, '39 homestay · giá tham khảo từ 100.000đ/đêm · dữ liệu giả lập');
  assert.equal(banner.querySelector('img').alt, '');
  assert.ok(banner.querySelector('.photo-credit button'));
  button('Đồng Văn 3').click();
  await waitFor(() => el('.result-head h2')?.textContent === '3 homestay');
  assert.equal(banner.querySelector('h1').textContent, 'Homestay ở Đồng Văn');
  assert.equal(banner.querySelector('p').textContent, '3 homestay · giá tham khảo từ 100.000đ/đêm · dữ liệu giả lập');
});

test('Trang kết quả có banner riêng và dùng chung bộ lọc khu vực với thanh tìm và bản đồ', async () => {
  await show('/', '.stay-hero .stay-stats');
  assert.equal(el('.stay-hero .search .green').textContent.trim(), 'Tìm homestay');
  assert.equal(el('.catalog-banner, .catalog-areas'), null);

  await show('/homestay?gan=pho-co-dong-van&sort=price_desc&page=2', '.nearby-notice');
  assert.equal(el('.hero, .stay-hero, .stay-stats, .result-head mark'), null);
  assert.equal(el('.catalog-search .green').textContent.trim(), 'Tìm');
  assert.equal(el('.catalog-banner nav a').pathname, '/');
  assert.equal(el('.result-head h2').textContent, '3 homestay');
  const chips = [...document.querySelectorAll('.catalog-areas button')];
  assert.deepEqual(chips.map(chip => chip.textContent), [
    'Tất cả 39', 'TP Hà Giang 15', 'Quản Bạ 3', 'Yên Minh 2', 'Du Già 3', 'Đồng Văn 3', 'Lũng Cú 10', 'Mèo Vạc 3',
  ]);
  chips.at(-1).click();
  await waitFor(() => el('.nearby-notice')?.textContent.includes('Chưa có homestay'));
  assert.equal(el('.catalog-banner h1').textContent, 'Homestay ở Mèo Vạc');
  assert.equal(el('.catalog-banner p').textContent, '0 homestay · dữ liệu giả lập');
  assert.equal(el('#location').textContent, '/homestay?gan=pho-co-dong-van&sort=price_desc&area=meo-vac');
  assert.equal(chips.at(-1).getAttribute('aria-pressed'), 'true');
  assert.equal(el('.search select[name=destination]').value, 'meo-vac');
  assert.match(el('.filters input:checked').closest('label').textContent, /Mèo Vạc/);
  chips[0].click();
  await waitFor(() => chips[0].getAttribute('aria-pressed') === 'true');
  assert.equal(el('#location').textContent, '/homestay?gan=pho-co-dong-van&sort=price_desc');
  assert.equal(el('.filters input:checked'), null);
});

test('Tìm trên màn hình nhỏ giữ form khi giá sai, cập nhật tóm tắt và URL khi hợp lệ', async t => {
  const old = window.matchMedia;
  t.after(() => { window.matchMedia = old; });
  window.matchMedia = query => ({ ...old(query), matches: query === '(max-width: 1000px)' });
  await show('/homestay?area=dong-van&checkIn=2035-06-01&checkOut=2035-06-03', '.catalog-areas');
  const summary = el('.search-summary');
  assert.equal(summary.textContent, 'Đồng Văn · 2 khách · 01/06 – 03/06');
  assert.equal(el('.catalog-search form'), null);
  el('#ket-qua').scrollIntoView = () => {};
  summary.click();
  const form = await waitFor(() => el('.search-dialog[open] form'));
  form.elements.destination.value = 'du-gia';
  form.elements.guests.value = '3';
  form.elements.minPrice.value = '200000';
  form.elements.maxPrice.value = '100000';
  form.requestSubmit();
  await waitFor(() => el('.search-dialog[open] [role=alert]'));
  assert.match(el('.search-dialog [role=alert]').textContent, /Khoảng giá không hợp lệ/);
  form.elements.maxPrice.value = '500000';
  form.requestSubmit();
  await waitFor(() => !el('.search-dialog[open]'));
  assert.equal(summary.textContent, 'Du Già · 3 khách · 01/06 – 03/06');
  assert.equal(el('#location').textContent,
    '/homestay?area=du-gia&checkIn=2035-06-01&checkOut=2035-06-03&guests=3&minPrice=200000&maxPrice=500000');
  summary.click();
  const dialog = await waitFor(() => el('.search-dialog[open]'));
  assert.equal(dialog.querySelector('[name=maxPrice]').value, '500000');
  dialog.querySelector('[name=guests]').value = '4';
  dialog.dispatchEvent(new Event('cancel'));
  await waitFor(() => !dialog.open);
  assert.equal(summary.textContent, 'Du Già · 3 khách · 01/06 – 03/06');
});

test('Bộ lọc homestay mở mặc định, nhớ lựa chọn trên trang chủ và khôi phục khi mở lại', async () => {
  const trigger = await show('/homestay?instantBook=true', '.filter-trigger');
  const panel = document.getElementById(trigger.getAttribute('aria-controls'));
  assert.equal(trigger.getAttribute('aria-expanded'), 'true');
  assert.equal(panel.hidden, false);
  assert.equal(trigger.querySelector('span').textContent, '1');
  const header = panel.querySelector('header');
  assert.equal(header.textContent.trim(), 'Bộ lọc');
  assert.equal(header.querySelectorAll('button').length, 1);
  const close = header.querySelector('.filter-close[aria-label="Đóng bộ lọc"]');
  assert.equal(close.title, 'Đóng bộ lọc');
  close.click();
  await waitFor(() => panel.hidden);
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(document.activeElement, trigger);
  assert.equal(el('.filter-chip').textContent.trim(), 'Xác nhận tức thì');
  el('.filter-chip').click();
  await waitFor(() => !el('.filter-chips'));
  assert.equal(trigger.querySelector('span'), null);
  assert.equal(panel.querySelector('input').checked, false);
  const homeTrigger = await show('/', '.filter-trigger');
  assert.equal(homeTrigger.getAttribute('aria-expanded'), 'false');
  assert.ok(el('.workspace.filters-hidden'));
  homeTrigger.click();
  await waitFor(() => !el('#stay-filters').hidden);
  assert.equal((await show('/homestay', '.filter-trigger')).getAttribute('aria-expanded'), 'true');
});

test('Ngăn lọc khi màn hình nhỏ có một nút X, đóng bằng X hoặc Esc và giữ tùy chọn desktop', async t => {
  const old = window.matchMedia;
  t.after(() => { window.matchMedia = old; });
  window.matchMedia = query => ({ ...old(query), matches: query === '(max-width: 1000px)' });
  const trigger = await show('/homestay', '.filter-trigger');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  trigger.click();
  const dialog = await waitFor(() => el('dialog#stay-filters[open]'));
  assert.equal(trigger.getAttribute('aria-expanded'), 'true');
  assert.equal(dialog.querySelectorAll('header').length, 1);
  assert.equal(dialog.querySelector('header').textContent.trim(), 'Bộ lọc');
  assert.equal(dialog.querySelectorAll('header button').length, 1);
  dialog.querySelector('input').click();
  dialog.querySelector('button[aria-label="Đóng bộ lọc"]').click();
  await waitFor(() => !dialog.open);
  assert.equal(trigger.querySelector('span').textContent, '1');
  trigger.click();
  await waitFor(() => dialog.open);
  dialog.dispatchEvent(new Event('cancel'));
  await waitFor(() => !dialog.open);
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(localStorage.getItem('banstay.filters.open'), null);
});

test('Chip bỏ riêng từng điều kiện, giữ các lựa chọn còn lại và đưa kết quả về trang đầu', async () => {
  const search = new URLSearchParams({
    area: 'dong-van,meo-vac', amenities: 'Bữa sáng,Thuê xe máy', maxPrice: '200000',
    guests: '3', checkIn: '2035-06-01', checkOut: '2035-06-03', page: '2', sort: 'price_asc',
  });
  await show('/homestay?' + search, '.filter-chip[aria-label="Bỏ lọc Đồng Văn"]');
  const labels = () => [...document.querySelectorAll('.filter-chip')].map(b => b.textContent.trim());
  assert.deepEqual(labels(), ['Đồng Văn', 'Mèo Vạc', 'Bữa sáng', 'Thuê xe máy', 'Đến 200.000đ', '01/06/2035 – 03/06/2035', '3 khách']);
  assert.equal(el('.filter-trigger span').textContent, '7');
  search.delete('page');
  for (const [label, changes] of [
    ['Đồng Văn', { area: 'meo-vac' }], ['Bữa sáng', { amenities: 'Thuê xe máy' }],
    ['Đến 200.000đ', { maxPrice: null }], ['01/06/2035 – 03/06/2035', { checkIn: null, checkOut: null }],
    ['3 khách', { guests: null }],
  ]) {
    button(label).click();
    await waitFor(() => !labels().includes(label));
    for (const [key, value] of Object.entries(changes)) {
      if (value) search.set(key, value);
      else search.delete(key);
    }
    assert.equal(el('#location').textContent, '/homestay?' + search);
    assert.equal(el('.filter-trigger span').textContent, String(labels().length));
  }
  assert.deepEqual(labels(), ['Mèo Vạc', 'Thuê xe máy']);
  assert.equal(el('.search select[name=guests]').value, '2');
});

test('Trang chủ – Bỏ tất cả bộ lọc xoá cả khoảng giá và điểm du lịch khi cột đang ẩn', async () => {
  localStorage.setItem('banstay.filters.open', 'false');
  await show('/?area=dong-van&instantBook=true&minPrice=100000&maxPrice=300000&near=pho-co-dong-van', '.nearby-notice');
  assert.equal(el('.filter-trigger span').textContent, '4');
  assert.ok(button('100.000đ – 300.000đ'));
  button('Bỏ tất cả bộ lọc').click();
  await waitFor(() => !el('.filter-chips'));
  assert.equal(el('#location').textContent, '/');
  assert.equal(el('.filter-trigger span'), null);
  assert.equal(el('.nearby-notice'), null);
  assert.equal(el('.filters input:checked'), null);
  assert.equal(el('.search input[name=minPrice]').value, '');
  assert.equal(el('#stay-filters').hidden, true);
});

test('Danh sách demo – kết hợp điểm du lịch với khu vực, bỏ chọn để khôi phục sắp xếp', async () => {
  await show('/homestay?near=pho-co-dong-van&sort=price_desc', '.nearby-notice');
  assert.match(el('.nearby-notice').textContent, /3 homestay trong 5 km quanh Phố cổ Đồng Văn/);
  assert.match(el('.home-card__distance').textContent, /0,2 km.*khoảng cách ước tính/);
  assert.equal(el('.sort select').value, 'nearest');
  const area = [...document.querySelectorAll('.filters label')].find(label => label.textContent.includes('Mèo Vạc'));
  area.querySelector('input').click();
  await waitFor(() => el('.nearby-notice')?.textContent.includes('Chưa có homestay'));
  assert.match(el('.nearby-notice').textContent, /Gợi ý 2 homestay gần nhất/);
  assert.equal(document.querySelectorAll('.home-card__distance').length, 2);
  for (const node of document.querySelectorAll('.home-card__place')) assert.match(node.textContent, /Mèo Vạc/);
  el('#ket-qua').scrollIntoView = () => {};
  assert.equal(el('.nearby-notice button'), null);
  button('Trong 5 km quanh Phố cổ Đồng Văn').click();
  await waitFor(() => !el('.nearby-notice'));
  assert.equal(el('.filter-chip').textContent.trim(), 'Mèo Vạc');
  assert.equal(el('.sort select').value, 'price_desc');
  assert.equal(document.querySelectorAll('.home-card').length, 3);
  assert.equal(el('.home-card__distance'), null);
});

test('Liên kết gan chọn điểm đến hoặc trải nghiệm và bỏ riêng bộ lọc bán kính', async () => {
  for (const [slug, name] of [
    ['pho-co-dong-van', 'Phố cổ Đồng Văn'],
    ['kham-pha-cho-phien-dong-van', 'Khám phá chợ phiên Đồng Văn'],
  ]) {
    await show('/homestay?gan=' + slug + '&sort=price_desc', '.nearby-notice');
    assert.equal(el('.nearby-notice strong').textContent, '3 homestay trong 5 km quanh ' + name);
    assert.equal(el('.sort select').value, 'nearest');
    assert.equal(document.querySelectorAll('.home-card__distance').length, 3);
    el('#ket-qua').scrollIntoView = () => {};
    button('Trong 5 km quanh ' + name).click();
    await waitFor(() => el('#location').textContent === '/homestay?sort=price_desc');
    assert.equal(el('.sort select').value, 'price_desc');
    assert.equal(el('.nearby-notice'), null);
  }
  await show('/homestay?gan=khong-ton-tai', '.home-card');
  assert.equal(el('.filter-chip'), null);
  assert.equal(el('[role=alert]'), null);
});

test('Mỗi thẻ có liên kết chi tiết và homestay riêng, giữ đúng lọc khu vực và gợi ý theo mùa', async t => {
  const list = t.mock.method(app.homestayApi, 'list');
  for (const [path, selector] of [
    ['/', '.hl-place, .hl-postcard, .hl-season-stop'],
    ['/diem-den', '.dd-card'],
    ['/trai-nghiem', '.exp-section:first-of-type .exp-card'],
  ]) {
    list.mock.resetCalls();
    await show(path, path === '/' ? '.hl-postcard .nearby-link' : '.nearby-link');
    assert.equal(list.mock.callCount(), 1, path);
    const cards = [...document.querySelectorAll(selector)];
    assert.ok(cards.length);
    for (const card of cards) {
      const main = card.querySelector('a[href^="/diem-den/"], a[href^="/trai-nghiem/"]');
      const link = card.querySelector('.nearby-link');
      assert.equal(link.getAttribute('href'), '/homestay?gan=' + main.pathname.split('/').at(-1));
      assert.match(link.textContent, /homestay trong 5 km · từ [\d.]+\sđ|Homestay gần nhất cách [\d,]+ km/);
      const minis = [...card.querySelectorAll('.nearby-mini')];
      assert.equal(minis.length, card.matches('.hl-place.is-lead') ? 3 : 2, main.pathname);
      assert.equal(card.querySelector('.nearby-more').href, link.href);
      assert.equal(new Set(minis.map(a => a.href)).size, minis.length);
      for (const mini of minis) {
        assert.match(mini.pathname, /^\/homestays\/[a-z0-9-]+$/);
        assert.equal(mini.querySelector('img[loading="lazy"]').alt, mini.querySelector('b').textContent);
        assert.match(mini.querySelector('small').textContent, /\d+,\d km · từ [\d.]+\sđ/);
      }
      assert.equal(card.querySelector('a a'), null);
    }
    if (path === '/') {
      const area = el('.hl-area:has(a[href="/homestay?area=dong-van"])');
      assert.equal(area.querySelectorAll('.hl-area-faces a img[alt][loading="lazy"]').length, 2);
      assert.match(area.querySelector('.hl-area-price').textContent, /100\.000/);
      assert.equal(el('.hl-area a a'), null);
      el('.hl-bars .is-hoa').click();
      await waitFor(() => el('.hl-season-card.is-hoa .season-stay'));
      const springStay = el('.season-stay').pathname;
      el('.hl-bars .is-lua').click();
      await waitFor(() => el('.hl-season-card.is-lua .hl-season-stays'));
      const stays = [...document.querySelectorAll('.hl-season-stays a')];
      assert.deepEqual(stays.map(a => a.pathname), ['/homestays/lang-tay-homestay', '/homestays/ban-tha-homestay', '/homestays/ha-thanh-homestay']);
      assert.notEqual(stays[0].pathname, springStay);
      for (const stay of stays) {
        assert.match(stay.textContent, /km · Từ [\d.]+đ/);
        assert.equal(stay.querySelector('img[loading="lazy"]').alt, stay.querySelector('b').textContent);
        assert.ok(stay.querySelector('.season-stay-action > :is(.stay-score, small)'));
        assert.ok(stay.querySelector('.nearby-amenity'));
        assert.match(stay.textContent, /Xem phòng/);
      }
      assert.equal(el('.hl-season-card a a'), null);
      assert.equal(list.mock.callCount(), 1);
      el('.hl-area a[href="/homestay?area=dong-van"]').click();
      await waitFor(() => el('.filter-chip')?.textContent.trim() === 'Đồng Văn' && el('.home-card'));
      for (const node of document.querySelectorAll('.home-card__place')) assert.match(node.textContent, /Đồng Văn/);
    }
  }
});

test('Chi tiết dẫn tới đúng danh sách, phân biệt gợi ý ngoài 5 km', async () => {
  const link = await show('/diem-den/cot-co-lung-cu', '.nearby-all');
  assert.equal(link.textContent, 'Xem tất cả 10 homestay trong 5 km');
  assert.ok(el('.place-nearby .instant-badge'));
  assert.match(el('.place-nearby small').textContent, /km đường chim bay/);
  assert.ok(el('.nearby-price strong'));
  assert.equal(el('.place-nearby a a'), null);
  link.click();
  await waitFor(() => el('.nearby-notice'));
  assert.equal(el('#location').textContent, '/homestay?gan=cot-co-lung-cu');
  const fallback = await show('/trai-nghiem/mua-vang-hoang-su-phi', '.nearby-all');
  assert.match(el('.place-nearby p').textContent, /Chưa có homestay trong 5 km/);
  assert.equal(document.querySelectorAll('.place-nearby a[href^="/homestays/"]').length, 3);
  assert.equal(fallback.getAttribute('href'), '/homestay?gan=mua-vang-hoang-su-phi');
});

test('Mini Cột cờ Lũng Cú dẫn thẳng đến đúng nhà và báo số nhà khác trong bán kính', async () => {
  const card = await show('/diem-den', '[data-place="cot-co-lung-cu"]:has(.nearby-mini)');
  const minis = [...card.querySelectorAll('.nearby-mini')];
  assert.deepEqual(minis.map(a => a.pathname), ['/homestays/long-co-tran', '/homestays/lolo-eco-house']);
  assert.ok(minis[0].querySelector('[aria-label="Xác nhận tức thì"]'));
  assert.equal(minis[1].querySelector('.instant-bolt'), null);
  assert.equal(card.querySelector('.nearby-more').textContent, '+8 homestay khác →');
  minis[1].click();
  await waitFor(() => el('#location').textContent === '/homestays/lolo-eco-house');
});

test('Chi tiết dùng chung một lần tải cho gợi ý đầu trang và cột bên', async t => {
  const list = t.mock.method(app.homestayApi, 'list');
  for (const path of ['/diem-den/cot-co-lung-cu', '/trai-nghiem/mua-vang-hoang-su-phi']) {
    list.mock.resetCalls();
    await show(path, '.place-story aside .nearby-mini');
    assert.equal(list.mock.callCount(), 1);
    assert.ok(el('.journal-cover .journal-intro'));
    assert.ok(el('.journal-cover + .place-nearby + .place-story'));
    assert.equal(el('.place-detail a a'), null);
    assert.equal(document.querySelectorAll('.place-story .nearby-mini').length, 2);
    assert.equal(el('.place-story .nearby-mini').href, el('.place-nearby a').href);
    assert.ok(el('.place-nearby .nearby-amenity'));
  }
});

test('Thẻ theo mùa hiển thị đánh giá sẵn có và không gắn nhãn tức thì khi tạm dừng', async t => {
  const list = app.homestayApi.list;
  t.mock.method(app.homestayApi, 'list', async (...args) => {
    const result = await list(...args);
    return { ...result, data: result.data.map(home => home.slug === 'lang-tay-homestay'
      ? { ...home, rating: 4.8, reviewCount: 17, instantBook: true, paused: true } : home) };
  });
  await show('/', '.season-stay');
  el('.hl-bars .is-lua').click();
  const card = await waitFor(() => el('.hl-season-card.is-lua .season-stay'));
  assert.equal(card.querySelector('.stay-score').textContent, '4.8 (17)');
  assert.ok(card.querySelector('.stay-score svg'));
  assert.equal(card.querySelector('.instant-badge'), null);
});

test('Homestay có rating null hiện “Chưa có đánh giá” và không có sao hay điểm mặc định', async t => {
  const list = app.homestayApi.list;
  t.mock.method(app.homestayApi, 'list', async (...args) => {
    const result = await list(...args);
    return { ...result, data: result.data.map(home => ({ ...home, rating: null, reviewCount: 0 })) };
  });
  for (const [path, selector] of [['/', '.season-stay-action'], ['/diem-den/cot-co-lung-cu', '.nearby-price']]) {
    const row = await show(path, selector);
    assert.equal(row.querySelector('small')?.textContent, 'Chưa có đánh giá');
    assert.doesNotMatch(row.textContent, /4,5/);
    assert.equal(row.querySelector('svg'), null);
  }
});

test('Hết phiên ở trang công khai thì ở lại trang, trang cần đăng nhập mới chuyển hướng', async () => {
  for (const [path, selector, target] of [
    ['/homestay', '.home-card', '/homestay'],
    ['/yeu-cau', '.dash h1', '/dang-nhap'],
  ]) {
    await login('khach1');
    await show(path, selector);
    window.dispatchEvent(new window.Event('banstay:unauthorized'));
    await waitFor(() => el('a[aria-label="Đăng nhập"]') || el('.auth-page'));
    // Nút đăng nhập hiện trước khi bộ định tuyến chuyển trang xong.
    await waitFor(() => el('#location').textContent.startsWith(target));
  }
});

test('useResource giữ dữ liệu khi tải lại và xoá khi đổi loader', async () => {
  const view = app.probe();
  let n = 0;
  const load = async () => ++n;
  view.show(load);
  await waitFor(() => view.last?.data === 1);
  view.renders.length = 0;
  view.last.retry();
  await waitFor(() => view.last.data === 2);
  assert.ok(view.renders.every(r => !r.loading && r.data >= 1));
  view.show(() => new Promise(() => {}));
  await waitFor(() => view.last.loading);
  assert.equal(view.last.data, undefined);
  view.unmount();
});

test('Số khách ngoài 1–10 trên URL vẫn hiện đúng trong ô chọn', async () => {
  await show('/homestay?guests=12', 'select[name=guests]');
  assert.equal(el('select[name=guests]').value, '12');
});

test('C2 – Yêu cầu chờ đã qua ngày nhận phòng: khoá Chấp nhận, vẫn Từ chối được', async () => {
  await login('chu1');
  await show('/quan-ly', '.dashboard');
  const db = JSON.parse(localStorage.getItem('banstay.demo.v4'));
  db.requests.find(r => r.id === 'BS-0001').checkIn = shiftDate(todayVN(), -1);
  localStorage.setItem('banstay.demo.v4', JSON.stringify(db));
  await show('/quan-ly/yeu-cau/BS-0001', '.mg-timeline');
  assert.equal((await waitFor(() => button('Chấp nhận'))).disabled, true);
  assert.equal(button('Từ chối').disabled, false);
  assert.match(el('main').textContent, /Đã qua ngày nhận phòng/);
});

test('Tin nhắn – tải lại định kỳ không mở lại hội thoại và bỏ qua khi tab ẩn', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  await login('khach2');
  await show('/tai-khoan/tin-nhan?homestay=nha-co-chu-than', '.conversation');
  const read = () => JSON.parse(localStorage.getItem('banstay.demo.v4'));
  const db = read();
  db.conversations = [];
  localStorage.setItem('banstay.demo.v4', JSON.stringify(db));
  const pause = () => new Promise(resolve => setTimeout(resolve, 50));
  Object.defineProperty(document, 'hidden', { configurable: true, value: true });
  t.mock.timers.tick(30000);
  await pause();
  assert.ok(el('.conversation'));
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  t.mock.timers.tick(30000);
  await waitFor(() => !el('.conversation'));
  assert.equal(read().conversations.length, 0);
  delete document.hidden;
  root.unmount();
  root = null;
});

test('tranh trang đăng nhập đổi theo mùa', () => {
  const months = Array.from({ length: 12 }, (_, i) => app.seasonOf(i + 1, null)).join(' ');
  assert.equal(months, 'xuan xuan xuan ha ha ha ha ha thu thu dong dong');
  assert.equal(app.seasonOf(12, 'ha'), 'ha');
  assert.equal(app.seasonOf(12, 'khong-co'), 'dong');
  assert.equal(app.seasonOf(12, null, 'thu'), 'thu');
  assert.equal(app.seasonOf(12, 'ha', 'thu'), 'ha');
  assert.equal(app.seasonOf(12, null, 'auto'), 'dong');
});

test('mọi tài khoản đổi màu theo mùa, tranh đầu trang chỉ ở Tổng quan', async () => {
  for (const [id, base] of [['khach1', '/tai-khoan'], ['chu1', '/quan-ly'], ['admin', '/quan-tri']]) {
    await login(id);
    await show(base + '?mua=thu', 'main .metrics');
    assert.equal(el('.dashboard').dataset.season, 'thu', id);
    assert.equal(document.querySelectorAll('.season-banner').length, 1, id);
    assert.equal(el('.season-banner h1').textContent, 'Tổng quan', id);
    assert.match(el('.season-banner').textContent, /Mùa thu/);
    assert.equal(document.querySelectorAll('.arts .metric img').length, 4, id);
    assert.ok(el('.arts img[src="/images/account/thu/nha.webp"]'), id);
    assert.ok(el('.side .season-foot[aria-hidden=true] .season-drift'), id);
    await show(base + '/yeu-cau?mua=thu', '.mg-timeline');
    assert.equal(el('.dashboard').dataset.season, 'thu', id);
    assert.equal(el('.season-banner'), null, id);
  }
});

test('quản trị viên chọn giao diện mùa, trang chủ, mọi tài khoản và trang đăng nhập đổi theo', async () => {
  await login('khach1');
  await assert.rejects(app.store.management.saveSiteSettings({ season: 'thu' }));
  await login('admin');
  await assert.rejects(app.store.management.saveSiteSettings({ season: 'mua-mua' }), /không hợp lệ/);
  const auto = app.seasonOf(new Date().getMonth() + 1);
  const chosen = auto === 'thu' ? 'xuan' : 'thu';
  await show('/quan-tri/cai-dat', '.season-picks');
  assert.equal(el('input[name=season]:checked').value, 'auto');
  assert.ok(button('Áp dụng').disabled);
  el(`input[name=season][value=${chosen}]`).click();
  await waitFor(() => !button('Áp dụng').disabled);
  assert.equal(el('.dashboard').dataset.season, auto, 'chưa bấm Áp dụng thì chưa đổi');
  button('Áp dụng').click();
  await waitFor(() => el('.dashboard').dataset.season === chosen);
  assert.equal((await app.store.management.auditAll({ action: 'settings.update' })).length, 1);
  for (const [id, base] of [['khach1', '/tai-khoan'], ['chu1', '/quan-ly']]) {
    await login(id);
    await show(base, 'main .metrics');
    await waitFor(() => el('.dashboard').dataset.season === chosen);
  }
  await app.store.logout();
  await show('/dang-nhap', '.auth-page form');
  await waitFor(() => el('.auth-page').dataset.season === chosen);
  const root = document.documentElement;
  assert.equal(root.dataset.season, undefined, 'trang đăng nhập tự đặt mùa');
  await show('/', '.stay-home');
  await waitFor(() => root.dataset.season === chosen);
});

test('quản trị viên xem hoa hồng theo phòng khách đặt, đổi tỷ lệ và ghi nhận đã thu', async () => {
  await login('admin');
  const key = 'banstay.demo.v4', db = JSON.parse(localStorage.getItem(key));
  const month = shiftDate(todayVN().slice(0, 7) + '-01', -1).slice(0, 7);
  const stay = db.requests.find(r => r.status === 'accepted');
  Object.assign(stay, { checkIn: month + '-10', checkOut: month + '-12', price: 500000, rooms: 1 });
  db.requests = [stay];
  localStorage.setItem(key, JSON.stringify(db));
  await show('/quan-tri/hoa-hong', 'main .bar-chart');
  assert.ok(el('.side a[href="/quan-tri/hoa-hong"].current'));
  assert.match(el('.metrics').textContent, /Còn phải thu100\.000 ₫/);
  document.querySelectorAll('.bar-column')[4].click();
  await waitFor(() => button('Ghi nhận thu'));
  assert.match(el('#khach-dat').textContent, /1\.000\.000 ₫.*100\.000 ₫10%/);
  button('Ghi nhận thu').click();
  (await waitFor(() => button('Đã thu'))).click();
  await waitFor(() => button('Bỏ ghi nhận') && !el('.action-dialog'));
  assert.match(el('.metrics').textContent, /Còn phải thu0 ₫/);
  await assert.rejects(app.store.management.setCommissionRate(51), /0 đến 50/);
  await app.store.management.setCommissionRate(20);
  const data = await app.store.management.commissions(month);
  assert.deepEqual([data.rate, data.stays[0].commission], [20, 100000], 'yêu cầu cũ giữ tỷ lệ cũ');
  await assert.rejects(app.store.management.markCommission(stay.slug, todayVN().slice(0, 7), true), /đã kết thúc/);
  await login('chu1');
  await assert.rejects(app.store.management.commissions(month));
});

test('quản trị viên thêm homestay cho đối tác mới, sửa thay chủ nhà mà không phải duyệt lại', async () => {
  await login('admin');
  await show('/quan-tri/kiem-duyet/tao', 'select[name=ownerId]');
  const type = (name, value) => {
    const field = el(`form [name=${name}]`), proto = Object.getPrototypeOf(field);
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(field, value);
    field.dispatchEvent(new window.Event(field.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  };
  button('Tạo homestay').click();
  await waitFor(() => el('#err-ownerId'));
  type('ownerId', 'new');
  await waitFor(() => el('[name=ownerEmail]'));
  const area = el('[name=areaId]').options[1].value;
  for (const [name, value] of Object.entries({ ownerName: 'Đối tác thử', ownerEmail: 'doitac@banstay.example', name: 'Nhà mới',
    areaId: area, address: 'Thôn thử', description: 'Nhà thử nghiệm', hotline: '0000000001', email: 'nha@banstay.example' })) type(name, value);
  button('Tạo homestay').click();
  (await waitFor(() => button('Xác nhận'))).click();
  const link = await waitFor(() => el('.action-dialog [name=link]'));
  const token = new URL(link.value).searchParams.get('token');
  button('Tiếp tục thêm phòng').click();
  await waitFor(() => /\/kiem-duyet\/\w+\/sua\?tab=rooms$/.test(el('#location').textContent) && button('+ Thêm loại phòng'));
  const key = el('#location').textContent.match(/kiem-duyet\/(\w+)/)[1];
  const { management } = app.store;
  await management.moderate(key, 'approved');
  await management.saveRoom(key, undefined, { name: 'Phòng đôi', capacity: 2, price: 400000, quantity: 2 });
  assert.equal((await management.home(key)).status, 'approved');
  await assert.rejects(app.store.login({ email: 'doitac@banstay.example', password: demoPassword }));
  await app.store.resetPassword(token, 'Doitac2026');
  await app.store.login({ email: 'doitac@banstay.example', password: 'Doitac2026' });
  assert.deepEqual((await management.homes(false)).map(h => h.id), [key]);
  assert.equal((await management.saveHome(key, { ...(await management.home(key)), name: 'Chủ sửa' })).status, 'pending');
  await login('chu1');
  await assert.rejects(management.home(key), /không có quyền/);
  await assert.rejects(management.createPartnerHome({ ownerId: 'chu1' }));
});

test('dữ liệu bản phát hành chỉ có thông tin giả lập, các dòng khớp nhau và mở được ở cả ba vai trò', async () => {
  const snapshot = JSON.parse(await readFile(new URL('../src/lib/demoSnapshot.json', import.meta.url), 'utf8'));
  const { users, properties, rooms, requests, conversations, reviews } = snapshot;
  assert.ok(users.every(u => /^(admin|chu\d+|khach\d+)@banstay\.example$/.test(u.email) && !u.hash));
  assert.ok(requests.every(r => !r.guest.phone || /^00000\d{5}$/.test(r.guest.phone)));
  assert.ok(properties.every(h => /^000000\d+$/.test(h.hotline) && h.email.endsWith('@example.test')));
  assert.doesNotMatch(JSON.stringify(snapshot), /password|token|"ip"/i);
  const ids = new Set(users.map(u => u.id)), slugs = new Set(properties.map(h => h.slug)), types = new Map(rooms.map(r => [r.id, r]));
  assert.ok(requests.every(r => ids.has(r.guestId) && ids.has(r.ownerId) && types.get(r.roomId)?.slug === r.slug && slugs.has(r.slug)));
  assert.ok(conversations.every(c => slugs.has(c.slug) && c.messages.every(m => [c.guestId, c.ownerId].includes(m.senderId))));
  assert.ok(reviews.every(v => v.isDemo && requests.some(r => r.id === v.bookingId && r.status === 'accepted')));

  localStorage.setItem('banstay.demo.v4', JSON.stringify(snapshot));
  await login('admin');
  const { management } = app.store;
  const { months } = await management.commissions('2026-11');
  const expected = requests.filter(r => r.status === 'accepted' && r.checkOut.startsWith('2026-11'))
    .reduce((n, r) => n + Math.round(r.total * r.commissionRate / 100), 0);
  assert.equal(months.find(m => m.month === '2026-11').amount, expected);
  assert.equal((await management.violations({})).data.every(r => r.target), true);
  for (const [id, path] of [['admin', '/quan-tri'], ['chu1', '/quan-ly'], ['khach1', '/tai-khoan']]) {
    await login(id);
    await show(path, 'main .metrics');
  }
});
