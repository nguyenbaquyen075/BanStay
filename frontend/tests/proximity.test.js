import test from 'node:test';
import assert from 'node:assert/strict';
import { distanceKm, homesAround, radiusRing, RADIUS_KM } from '../src/lib/proximity.js';
import homes from '../../backend/src/data/homestays.json' with { type: 'json' };
import destinations from '../../backend/src/data/destinations.json' with { type: 'json' };

test('Haversine tính theo km, đối xứng và tính đến vĩ độ', () => {
  const a = { lat: 60, lng: 0 }, b = { lat: 60, lng: 1 };
  assert.equal(distanceKm(a, a), 0);
  assert.equal(distanceKm(a, b), distanceKm(b, a));
  assert.ok(Math.abs(distanceKm(a, b) - 55.597) < 0.001);
  const place = destinations[0];
  const ring = radiusRing(place);
  assert.deepEqual(ring.at(-1), ring[0]);
  for (const [lng, lat] of ring) assert.ok(Math.abs(distanceKm(place, { lng, lat }) - 5) < 1e-8);
});

test('Lọc theo khoảng cách chưa làm tròn, bao gồm mốc 5 km, bỏ tọa độ thiếu', () => {
  const place = { lat: 0, lng: 0 };
  const at = km => ({ lat: km / 6371 * 180 / Math.PI, lng: 0 });
  const within = at(4.99), edge = at(RADIUS_KM), outside = at(5.01);
  const { matches, suggestions } = homesAround(place, [outside, { lat: null, lng: 0 }, edge, within]);
  assert.deepEqual(matches.map(m => m.home), [within, edge]);
  assert.deepEqual(suggestions, []);
});

test('Dữ liệu Hà Giang – chọn Phố cổ Đồng Văn, giữ cờ vị trí gần đúng và bộ lọc khác', () => {
  const place = destinations.find(p => p.name === 'Phố cổ Đồng Văn');
  const { matches } = homesAround(place, homes);
  assert.deepEqual(matches.map(m => m.home.name), ['Nhà cổ Homestay Chú Thân', 'Bụi Homestay Đồng Văn']);
  assert.equal(matches[0].home.coordsApprox, true);
  assert.deepEqual(homesAround(place, [matches[1].home]).matches, [matches[1]]);
});

test('Không có nhà trong vòng tròn chỉ gợi ý tối đa ba nhà gần nhất có tọa độ', () => {
  const place = destinations.find(p => p.name === 'Ruộng bậc thang Hoàng Su Phì');
  const { matches, suggestions } = homesAround(place, homes);
  assert.deepEqual(matches, []);
  assert.equal(suggestions.length, 3);
  const nearest = homes.map(h => distanceKm(place, h)).sort((a, b) => a - b).slice(0, 3);
  assert.deepEqual(suggestions.map(m => m.km), nearest);
  assert.ok(nearest[0] > 5);
  assert.equal(homesAround(place, [homes[0], {}]).suggestions.length, 1);
});
