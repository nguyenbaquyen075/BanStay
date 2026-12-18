// fitBounds của khung nhỏ thường ở zoom GL 7–8 (ô 512px).
function overviewZoom(layer) {
  const kind = `${layer.id} ${layer['source-layer'] || ''}`.toLowerCase();
  if (/poi|neighbou?rhood|suburb|hamlet|minor|service|residential|path|footway/.test(kind)) return;
  if (/village|commune|ward/.test(kind)) return 8;
  if (/place|city|town|district|county|municipal|capital/.test(kind)) return 7;
  if (/road|highway|transportation|street|motorway|trunk|primary/.test(kind)) {
    return /secondary|tertiary|street/.test(kind) ? 9 : 7;
  }
}

export function satelliteStyle(street, tileUrl, overview = false) {
  const lines = [];
  const labels = [];
  for (const layer of street.layers) {
    const text = layer.type === 'symbol' && layer.layout?.['text-field'];
    const zoom = overview && text ? overviewZoom(layer) : undefined;
    if (layer.layout?.visibility === 'none' && zoom === undefined) continue;
    if (text) {
      labels.push({
        ...layer,
        ...(zoom !== undefined && {
          minzoom: Math.min(layer.minzoom ?? 0, zoom),
          layout: { ...layer.layout, visibility: 'visible' },
        }),
        paint: {
          ...layer.paint,
          ...(zoom !== undefined && { 'text-opacity': 1 }),
          'text-color': '#fff',
          'text-halo-color': '#10231b',
          'text-halo-width': 1.6,
          'text-halo-blur': 0.4,
        },
      });
    } else if (layer.type === 'line' && !/building|landuse|contour/i.test(layer['source-layer'])) {
      lines.push({ ...layer, paint: { 'line-opacity': 0.65, ...layer.paint } });
    }
  }
  // Nếu nhà cung cấp thay đổi cấu trúc style, chuyển sang Esri có nhãn.
  if (!labels.length) throw new Error('Thiếu lớp nhãn VietMap');
  return {
    ...street,
    sources: {
      ...street.sources,
      'banstay-satellite': { type: 'raster', tiles: [tileUrl], tileSize: 256, maxzoom: 19 },
    },
    layers: [
      { id: 'banstay-satellite', type: 'raster', source: 'banstay-satellite' },
      ...lines,
      ...labels,
    ],
  };
}

export function mapAddress(point) {
  for (const value of [point.address, point.location]) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return [point.locality, point.area, point.area === 'Hà Giang' ? null : 'Hà Giang']
    .filter(Boolean).join(', ');
}

const overlaps = a => b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

// Tách các nhà sát nhau khi xem bán kính. Đường nối vẫn trỏ đúng tọa độ gốc.
export function spreadHomes(pins, width, height, placeKey) {
  const occupied = pins.filter(pin => pin.point.destination);
  const center = occupied.find(p => p.point.slug === placeKey && placeKey);
  // Chừa chỗ cho tên điểm du lịch ngay dưới ghim.
  const free = (x, y) => !(center && Math.abs(x - center.x) < 92 && y > center.y && y < center.y + 70)
    && !occupied.some(p => Math.hypot(x - p.x, y - p.y) < 42);
  return pins.map(pin => {
    const { x, y } = pin;
    if (pin.point.destination || x < 0 || x > width || y < 0 || y > height) return pin;
    if (!free(x, y)) {
      for (const radius of [48, 88]) {
        for (let i = 0; i < 8; i++) {
          const angle = i * Math.PI / 4;
          const dx = Math.round(radius * Math.cos(angle));
          const dy = Math.round(radius * Math.sin(angle));
          const px = x + dx, py = y + dy;
          if (px < 22 || px > width - 22 || py < 48 || py > height - 44 || !free(px, py)) continue;
          const moved = { ...pin, x: px, y: py, dx, dy };
          occupied.push(moved);
          return moved;
        }
      }
    }
    occupied.push(pin);
    return pin;
  });
}

function mapObstacles(pins, width, height, selected) {
  const obstacles = pins.map(({ x, y }) => ({ left: x - 20, right: x + 20, top: y - 44, bottom: y }));
  // Chừa chỗ cho bộ chuyển lớp, nút zoom, ghi công và thẻ thông tin.
  obstacles.push({ left: 0, right: 156, top: 0, bottom: 56 },
    { left: width - 52, right: width, top: 0, bottom: 132 },
    { left: 0, right: width, top: height - 44, bottom: height });
  if (pins.some(pin => pin.point.destination)) obstacles.push({ left: 0, right: 156, top: 56, bottom: 102 });
  if (selected) obstacles.push({ left: 0, right: 332, top: height - 220, bottom: height });
  return obstacles;
}

// Tọa độ màn hình tính bằng pixel CSS. Ưu tiên ghim được chọn, rồi ghim đang trỏ.
export function pinLabels(pins, zoom, width, height, selected, hovered, { showNames = false, placeKey } = {}) {
  const labels = new Map();
  const placed = [];
  const obstacles = mapObstacles(pins, width, height, selected);
  const priority = pin => pin.point.slug === selected ? 3 : pin.point.slug === hovered ? 2 : pin.point.slug === placeKey ? 1 : 0;
  for (const pin of [...pins].sort((a, b) => priority(b) - priority(a))) {
    const { point, x, y } = pin;
    const important = priority(pin);
    if ((!showNames && !important && zoom < 11) || x < 0 || x > width || y < 0 || y > height) continue;
    const half = showNames && !important && zoom < 11 ? 56 : 76;
    const center = Math.min(width - half - 4, Math.max(half + 4, x));
    const freeBottom = height - (selected && center - half < 332 ? 220 : 44);
    const tops = y + 28 > freeBottom ? [y - 76, y + 4] : [y + 4, y - 76];
    const options = tops
      .map(top => ({ left: center - half, right: center + half, top, bottom: top + 24 }))
      .filter(rect => rect.top >= 0 && rect.bottom <= height && !placed.some(overlaps(rect)));
    const clear = options.find(rect => !obstacles.some(overlaps(rect)));
    // Khi quá dày, vẫn giữ tên đang chọn trên thẻ thông tin.
    const rect = clear || (important && options[0]);
    if (!rect) continue;
    labels.set(point.slug, { offset: center - x, above: rect.top < y, maxWidth: 2 * half - 4, rect });
    placed.push(rect);
  }
  return labels;
}

// Mốc trên cung Hà Giang cho các ô tổng quan thiếu tên. Tọa độ theo các điểm
// đến, tâm thị trấn trong GuideRoute và tuyến ha-giang-loop.geojson (QL4C).
export const overviewPlaces = [
  { name: 'Đồng Văn', lng: 105.3627, lat: 23.2785 },
  { name: 'Mèo Vạc', lng: 105.4104, lat: 23.1633 },
  { name: 'Yên Minh', lng: 105.1382, lat: 23.117 },
  { name: 'Quản Bạ', lng: 104.997, lat: 23.067 },
  { name: 'Hà Giang', lng: 104.9836, lat: 22.8233 },
  // Chọn một đoạn còn chỗ đặt tên trên cùng tuyến đường.
  { name: 'Đường Hạnh Phúc', lng: 105.04664, lat: 23.1789, road: true },
  { name: 'Đường Hạnh Phúc', lng: 105.00609, lat: 22.84518, road: true },
  { name: 'Đường Hạnh Phúc', lng: 105.23781, lat: 23.24699, road: true },
  { name: 'Lũng Cú', lng: 105.316, lat: 23.364 },
  { name: 'Du Già', lng: 105.22, lat: 22.932 },
  { name: 'Sủng Là', lng: 105.2018, lat: 23.2268 },
  { name: 'Lùng Tám', lng: 105.058, lat: 23.028 },
  // Thôn trong khung nhìn khi phóng gần (Thông tư 21/2013/TT-BTNMT, tờ F-48-19-C).
  { name: 'Pó Sáng', lng: 105.23333, lat: 23.13944, minZoom: 11 },
  { name: 'Sủng Dìa', lng: 105.22833, lat: 23.11778, minZoom: 11 },
  { name: 'Khâu Pải', lng: 105.22278, lat: 23.10528, minZoom: 11 },
];

export function placeLabels(places, pins, labels, width, height, selected, zoom) {
  if (!places.length || zoom >= 13) return [];
  const occupied = mapObstacles(pins, width, height, selected);
  for (const { rect } of labels.values()) occupied.push(rect);
  const result = [];
  for (const { point, x, y, element } of places) {
    if (x < 0 || x > width || y < 0 || y > height) continue;
    if (zoom < (point.minZoom ?? 0) || result.some(label => label.point.name === point.name)) continue;
    const shortRoad = point.road && width < 240;
    const size = point.road ? (shortRoad ? 86 : 116) : 68;
    // Thử từng hàng gần nhất, đặt chữ giữa hoặc cạnh các ghim trong hàng.
    let best;
    let distance = zoom >= 11 ? 48 : 76;
    for (let dy = -72; dy <= 72; dy += 4) {
      if (Math.abs(dy) >= distance) continue;
      const top = y + dy - 10;
      if (top < 0 || top + 20 > height) continue;
      const row = occupied.filter(r => r.top < top + 20 && r.bottom > top);
      const starts = [x - size / 2, ...row.flatMap(r => [r.left - size, r.right])];
      for (const start of starts) {
        const left = Math.max(2, Math.min(width - size - 2, start));
        const d = Math.hypot(left + size / 2 - x, dy);
        if (d >= distance || row.some(r => r.left < left + size && r.right > left)) continue;
        best = { left, right: left + size, top, bottom: top + 20 };
        distance = d;
      }
    }
    if (!best) continue;
    occupied.push(best);
    const name = shortRoad ? point.name.replace('Đường ', 'Đ. ') : point.name;
    result.push({ point, name, element, rect: best, style: {
      left: element ? best.left - x : best.left,
      top: element ? best.top - y : best.top,
      width: size,
    } });
  }
  return result;
}
