import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addApiOrigin } from '../vite.config.js';

const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
const directives = Object.fromEntries(headers.match(/Content-Security-Policy: (.*)/)[1].split('; ')
  .map(part => [part.split(' ')[0], part.split(' ').slice(1)]));

test('Netlify _headers có đủ header bảo mật và CSP không nới lỏng script', () => {
  for (const line of ['X-Content-Type-Options: nosniff', 'X-Frame-Options: DENY',
    'Referrer-Policy: strict-origin-when-cross-origin', 'Strict-Transport-Security: max-age=', 'Permissions-Policy: '])
    assert.ok(headers.includes(line), line);
  assert.deepEqual(directives['script-src'], ["'self'"]);
  assert.deepEqual(directives['frame-ancestors'], ["'none'"]);
  assert.ok(!headers.includes('unsafe-eval'));
});

test('CSP cho phép các máy chủ bản đồ đang dùng trong mã', () => {
  for (const host of ['https://tile.openstreetmap.org', 'https://server.arcgisonline.com', 'https://maps.vietmap.vn'])
    assert.ok(directives['img-src'].includes(host), host);
  assert.ok(directives['connect-src'].includes('https://maps.vietmap.vn'));
  assert.ok(directives['worker-src'].includes('blob:'));
});

test('VITE_API_URL tuyệt đối được thêm vào img-src và connect-src', () => {
  const result = addApiOrigin(headers, 'https://api.banstay.vn/api');
  assert.match(result, /img-src 'self' https:\/\/api\.banstay\.vn /);
  assert.match(result, /connect-src 'self' https:\/\/api\.banstay\.vn /);
  for (const url of [undefined, '', '/api']) assert.equal(addApiOrigin(headers, url), headers);
});
