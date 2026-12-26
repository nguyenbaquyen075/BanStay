import test from 'node:test';
import assert from 'node:assert/strict';
import { mapAddress, overviewPlaces, pinLabels, placeLabels, satelliteStyle, spreadHomes } from '../src/components/mapLabels.js';
import homes from '../../backend/src/data/homestays.json' with { type: 'json' };
import destinations from '../../backend/src/data/destinations.json' with { type: 'json' };

test('Ảnh nằm dưới đường và nhãn, giữ bộ lọc và mức zoom của VietMap', () => {
  const road = { id: 'road', type: 'line', 'source-layer': 'transportation', minzoom: 8 };
  const label = {
    id: 'river', type: 'symbol', 'source-layer': 'waterway', minzoom: 11,
    filter: ['has', 'name'], layout: { 'text-field': ['get', 'name'] },
    paint: { 'text-color': 'blue' },
  };
  const street = {
    sources: { vm: { type: 'vector' } }, glyphs: 'fonts', sprite: 'icons',
    layers: [{ id: 'land', type: 'fill' }, road, label],
  };
  const hybrid = satelliteStyle(street, 'imagery');
  assert.deepEqual(hybrid.layers.map(layer => layer.type), ['raster', 'line', 'symbol']);
  assert.deepEqual(hybrid.sources[hybrid.layers[0].source].tiles, ['imagery']);
  assert.equal(hybrid.sources.vm, street.sources.vm);
  assert.equal(hybrid.glyphs, street.glyphs);
  assert.equal(hybrid.sprite, street.sprite);
  const text = hybrid.layers.at(-1);
  assert.equal(text.minzoom, label.minzoom);
  assert.equal(text.filter, label.filter);
  assert.equal(text.layout, label.layout);
  assert.equal(text.paint['text-color'], '#fff');
  assert.ok(text.paint['text-halo-width'] > 0);
  assert.equal(label.paint['text-color'], 'blue');
  assert.equal(street.layers[0].type, 'fill');
  assert.throws(() => satelliteStyle({ layers: [road] }, 'imagery'), /Thiếu lớp nhãn/);
});

test('Ưu tiên địa chỉ trong dữ liệu và giữ địa phương khi chỉ có khu vực', () => {
  for (const home of homes) assert.equal(mapAddress(home), home.address);
  assert.equal(mapAddress({ address: ' ', location: 'Lũng Cú' }), 'Lũng Cú');
  assert.equal(mapAddress(destinations.find(p => p.slug === 'dinh-thu-ho-vuong')), 'Sà Phìn, Đồng Văn, Hà Giang');
  assert.equal(mapAddress(destinations.find(p => p.slug === 'deo-ma-pi-leng')), 'Mèo Vạc, Hà Giang');
});

test('Ưu tiên nhãn đang chọn và đang trỏ, giới hạn số nhãn trùng vị trí', () => {
  const pins = ['a', 'b', 'c'].map(slug => ({ point: { slug }, x: 230, y: 200 }));
  assert.equal(pinLabels(pins, 9, 500, 500).size, 0);
  const focused = pinLabels(pins, 9, 500, 500, 'c', 'a');
  assert.deepEqual([...focused.keys()], ['c', 'a']);
  assert.notEqual(focused.get('a').above, focused.get('c').above);
  assert.equal(pinLabels(pins, 13, 500, 500).size, 2);
  assert.equal(pinLabels(pins, 13, 500, 360, 'b').get('b').above, true);
});

test('Vệ tinh homestay hiện địa danh và đường chính ở zoom GL 7–8, giữ POI và style gốc', () => {
  const symbol = (id, source, minzoom) => ({
    id, type: 'symbol', 'source-layer': source, minzoom,
    layout: { 'text-field': ['get', 'name'], 'text-font': ['Regular'] },
    filter: ['has', 'name'], paint: { 'text-opacity': 0 },
  });
  const town = symbol('place-town', 'place', 12);
  const district = symbol('district-label', 'admin', 10);
  district.layout.visibility = 'none';
  const village = symbol('place-village', 'place', 13);
  const road = symbol('road-primary', 'transportation_name', 11);
  const poi = symbol('poi', 'poi', 15);
  const street = { layers: [town, district, village, road, poi, { id: 'road', type: 'line' }] };
  const hybrid = satelliteStyle(street, 'imagery', true);
  assert.deepEqual(hybrid.layers.slice(0, 2).map(l => l.type), ['raster', 'line']);
  for (const original of [town, district, village, road]) {
    const layer = hybrid.layers.find(l => l.id === original.id);
    assert.ok(layer && layer.minzoom <= (original === village ? 8 : 7), original.id);
    assert.notEqual(layer.layout.visibility, 'none');
    assert.equal(layer.paint['text-opacity'], 1);
    assert.equal(layer.paint['text-color'], '#fff');
    assert.equal(layer.paint['text-halo-color'], '#10231b');
    assert.equal(layer.filter, original.filter);
    assert.equal(layer.layout['text-field'], original.layout['text-field']);
  }
  assert.equal(hybrid.layers.find(l => l.id === 'poi').minzoom, 15);
  assert.equal(town.minzoom, 12);
  assert.equal(district.layout.visibility, 'none');
  const destination = satelliteStyle(street, 'imagery');
  assert.equal(destination.layers.find(l => l.id === town.id).minzoom, 12);
  assert.ok(!destination.layers.some(l => l.id === district.id));
});

test('Khung homestay hiện tên ngay ở zoom thấp, ưu tiên ghim đã chọn khi trùng tọa độ', () => {
  const pins = ['a', 'b', 'c'].map(slug => ({ point: { slug }, x: 150, y: 190 }));
  const labels = pinLabels(pins, 9, 300, 440, null, null, { showNames: true });
  assert.equal(labels.size, 2);
  assert.equal(labels.get('a').above, false);
  assert.equal(labels.get('b').above, true);
  assert.ok(pinLabels(pins, 9, 300, 440, 'c', 'a', { showNames: true }).has('c'));
});

test('Thiếu nhãn tm vẫn đọc được địa danh và tên đường giữa các cụm ghim Hà Giang', () => {
  for (const [width, height] of [[210, 390], [300, 440], [380, 480]]) {
    // Xấp xỉ khung fitBounds tại vĩ độ 23° với khoảng đệm của VietMapView.
    const scale = Math.min((width - 96) / 0.4524, (height - 152) * 0.92 / 0.5745);
    const project = point => ({
      point, x: width / 2 - 16 + (point.lng - 105.1902) * scale,
      y: height / 2 + 24 - (point.lat - 23.07775) * scale / 0.92,
    });
    const pins = homes.filter(h => h.lat != null).map(project);
    const labels = pinLabels(pins, 9, width, height, null, null, { showNames: true });
    assert.ok(labels.size > 0);
    const places = placeLabels(overviewPlaces.map(project), pins, labels, width, height, null, 9);
    // Quản Bạ không bắt buộc: ghim homestay ở đó che gần hết chỗ đặt nhãn.
    for (const name of ['Đồng Văn', 'Mèo Vạc', 'Yên Minh', 'Hà Giang', 'Đường Hạnh Phúc']) {
      assert.equal(places.filter(p => p.point.name === name).length, 1, name);
    }
    const rects = [...labels.values(), ...places].map(l => l.rect);
    for (const [i, a] of rects.entries()) {
      assert.ok(a.left >= 0 && a.right <= width && a.top >= 0 && a.bottom <= height);
      for (const b of rects.slice(i + 1)) {
        assert.ok(a.left >= b.right || a.right <= b.left || a.top >= b.bottom || a.bottom <= b.top);
      }
    }
  }
});

test('Tách các nhà sát ghim du lịch nhưng giữ được điểm neo ban đầu', () => {
  const pins = [{ destination: {} }, {}, {}, {}].map(point => ({ point, x: 110, y: 180 }));
  const result = spreadHomes(pins, 220, 390);
  assert.equal(result[0], pins[0]);
  for (const [i, pin] of result.entries()) {
    assert.equal(pin.x - (pin.dx || 0), pins[i].x);
    assert.equal(pin.y - (pin.dy || 0), pins[i].y);
    for (const other of result.slice(i + 1)) assert.ok(Math.hypot(pin.x - other.x, pin.y - other.y) >= 42);
  }
});
