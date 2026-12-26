import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { management, listMessages } from '../src/lib/apiStore.js';
import { demoPassword } from '../src/lib/demoFixture.js';

const dir = await mkdtemp(join(tmpdir(), 'banstay-paging-'));
let window, root;
after(async () => {
  root?.unmount();
  window?.close();
  await rm(dir, { recursive: true, force: true });
});

test('API – Màn tổng hợp và xuất CSV đi hết các trang, bảng chỉ xin một trang', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    const query = new URL(url, 'http://localhost').searchParams;
    calls.push(url);
    const page = Number(query.get('page') || 1);
    return Response.json({ data: [{ id: page, content: 'x', createdAt: '2026-12-01 00:00:00' }], total: 450, page, limit: 200 });
  });
  assert.deepEqual((await management.bookings(true, undefined, { status: 'pending' })).map(r => r.id), [1, 2, 3]);
  assert.deepEqual(calls, ['/api/admin/bookings?status=pending&limit=200', '/api/admin/bookings?status=pending&limit=200&page=2',
    '/api/admin/bookings?status=pending&limit=200&page=3']);
  assert.equal((await management.bookingPage(false, { limit: 8 })).total, 450);
  assert.equal((await listMessages(5, undefined, { page: 2 })).total, 450);
  assert.deepEqual(calls.slice(3), ['/api/bookings?limit=8', '/api/conversations/5/messages?page=2']);
});

test('Quản lý – Hơn một trang: tổng, số theo trạng thái, chuyển trang, xuất đủ và mở yêu cầu ngoài trang', async t => {
  window = new JSDOM('<div id="root"></div>', { url: 'https://banstay.test' }).window;
  globalThis.window = window;
  for (const key of ['document', 'localStorage', 'sessionStorage', 'FormData', 'Event', 'HTMLElement', 'Node'])
    Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
  window.scrollTo = () => {};
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  const outfile = join(dir, 'app.mjs');
  await build({
    stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
      import { createRoot } from 'react-dom/client';
      import { MemoryRouter } from 'react-router-dom';
      import App from './src/App.jsx';
      export * as store from './src/lib/store.js';
      export function render(path) {
        const root = createRoot(document.getElementById('root'));
        root.render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
        return root;
      }` },
    bundle: true, outfile, format: 'esm', jsx: 'automatic', loader: { '.css': 'empty' },
    define: { 'import.meta.env': '{"VITE_STATIC_API":"1"}', 'process.env.NODE_ENV': '"production"' },
  });
  const app = await import(outfile);
  const login = name => app.store.login({ email: name + '@banstay.example', password: demoPassword });
  const el = selector => document.querySelector(selector);
  const waitFor = async query => {
    for (let i = 0; i < 200; i++) {
      if (query()) return query();
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.fail(document.body.textContent.slice(-500));
  };
  const rows = () => document.querySelectorAll('table.req tbody tr');

  await login('chu1');
  const db = JSON.parse(localStorage.getItem('banstay.demo.v2'));
  const base = db.requests.find(r => r.id === 'BS-0001');
  for (let i = 10; i < 40; i++)
    db.requests.push({ ...base, id: 'BS-00' + i, status: 'pending', history: [{ status: 'pending', at: new Date(Date.now() - i * 3600000).toISOString() }] });
  localStorage.setItem('banstay.demo.v2', JSON.stringify(db));
  const all = await app.store.management.bookings(false);
  const first = await app.store.management.bookingPage(false, { limit: 8 });
  assert.equal(first.total, all.length);
  assert.equal(first.data.length, 8);
  assert.equal(first.counts.pending, all.filter(r => r.status === 'pending').length);

  root = app.render('/quan-ly/yeu-cau');
  await waitFor(() => rows().length === 8);
  assert.match(el('.pagination').textContent, new RegExp(`trong ${all.length} kết quả`));
  assert.equal(el('.tabs button span').textContent, String(all.length));
  assert.equal(el('.navlink[href="/quan-ly/yeu-cau"] .counter').textContent, String(first.counts.pending));
  const code = rows()[0].querySelector('.code').textContent;
  el('[aria-label="Trang sau"]').click();
  await waitFor(() => rows()[0]?.querySelector('.code').textContent !== code);

  let file;
  t.mock.method(URL, 'createObjectURL', blob => { file = blob; return 'blob:banstay-test'; });
  t.mock.method(window.HTMLAnchorElement.prototype, 'click', () => {});
  [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Xuất CSV').click();
  await waitFor(() => file);
  assert.equal((await file.text()).split('\r\n').length, all.length + 1);

  root.unmount();
  root = app.render('/quan-ly/yeu-cau/BS-0039');
  await waitFor(() => el('.side-panel h2')?.textContent === 'Yêu cầu #BS-0039');

  // Trang vượt quá số dòng tự lùi về trang cuối.
  root.unmount();
  root = app.render('/quan-ly/yeu-cau?page=99');
  await waitFor(() => rows().length === ((all.length - 1) % 8) + 1);

  root.unmount();
  await login('admin');
  const users = await app.store.management.userPage({ limit: 8 });
  root = app.render('/quan-tri/nguoi-dung');
  await waitFor(() => document.querySelectorAll('table.users tbody tr').length === 8);
  assert.match(el('.pagination').textContent, new RegExp(`trong ${users.total} kết quả`));
  const violations = await app.store.management.violations({ limit: 8 });
  assert.deepEqual(Object.keys(violations).sort(), ['counts', 'data', 'limit', 'page', 'total']);
});
