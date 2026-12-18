import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { clearVisits, compareKey, comparison, recentlyViewed, recordVisit, toggleComparison } from '../src/lib/stayLists.js';

const { window } = new JSDOM('', { url: 'https://banstay.test' });
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: window.localStorage });

test('D3 – So sánh tối đa ba homestay, bỏ chọn rồi thay bằng nhà khác', () => {
  const list = ['nha-a', 'nha-b', 'nha-c'].reduce(toggleComparison, []);
  assert.throws(() => toggleComparison(list, 'nha-d'), /tối đa 3/);
  assert.deepEqual(toggleComparison(toggleComparison(list, 'nha-b'), 'nha-d'), ['nha-a', 'nha-c', 'nha-d']);
  localStorage.setItem(compareKey, JSON.stringify([...list, 'nha-d']));
  assert.deepEqual(comparison(), list);
  localStorage.setItem(compareKey, '{');
  assert.deepEqual(comparison(), []);
});

test('D3 – Đã xem giữ 12 nhà mới nhất, không trùng và xoá riêng từng tài khoản', () => {
  recordVisit(null, 'vang-lai');
  recordVisit(2, 'khach-hai');
  for (let i = 1; i <= 14; i++) recordVisit(1, 'nha-' + i);
  recordVisit(1, 'nha-5');
  assert.equal(recentlyViewed(1).length, 12);
  assert.deepEqual(recentlyViewed(1).slice(0, 3), ['nha-5', 'nha-14', 'nha-13']);
  assert.equal(recentlyViewed(1).at(-1), 'nha-3');
  assert.equal(new Set(recentlyViewed(1)).size, 12);
  clearVisits(1);
  assert.deepEqual(recentlyViewed(1), []);
  assert.deepEqual(recentlyViewed(2), ['khach-hai']);
  assert.deepEqual(recentlyViewed(undefined), ['vang-lai']);
});
