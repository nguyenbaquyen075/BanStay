import { readFileSync } from 'node:fs';

const places = JSON.parse(readFileSync(new URL('../data/destinations.json', import.meta.url), 'utf8'));
const areas = [];
for (const place of places) {
  const area = areas.find(({ id }) => id === place.areaId);
  if (area) area.count++;
  else areas.push({ id: place.areaId, name: place.area, count: 1 });
}
areas.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'));

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim();
}

// Haversine term relative to Km 0. The central angle increases with this value.
function distanceOrder({ lat, lng }) {
  const rad = Math.PI / 180;
  return Math.sin((lat - 22.827) * rad / 2) ** 2 +
    Math.cos(lat * rad) * Math.cos(22.827 * rad) * Math.sin((lng - 104.984) * rad / 2) ** 2;
}

const sorts = new Map([
  ['featured', (a, b) => a.featured - b.featured],
  ['nearest', (a, b) => distanceOrder(a) - distanceOrder(b)],
  ['name', (a, b) => a.name.localeCompare(b.name, 'vi')],
]);

function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}

function positiveInteger(value, fallback) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1)
    invalid('Trang và số điểm đến mỗi trang phải là số nguyên dương.');
  return Number(value);
}

export function findAll({ q = '', area = '', type = '', category = '', sort = 'featured', page, limit } = {}) {
  if ([q, area, type, category, sort].some(value => typeof value !== 'string') || !sorts.has(sort))
    invalid('Tham số tìm kiếm không hợp lệ.');
  const requestedPage = positiveInteger(page, 1);
  const size = Math.min(50, positiveInteger(limit, 8));
  const selectedAreas = area.split(',').map(value => value.trim()).filter(Boolean);
  const selectedTypes = type.split(',').map(value => value.trim()).filter(Boolean);
  const keyword = normalize(q);
  const matches = places.filter(place =>
    (!selectedAreas.length || selectedAreas.includes(place.areaId)) &&
    (!selectedTypes.length || place.types.some(value => selectedTypes.includes(value))) &&
    (!category || place.category === category) &&
    normalize([place.name, place.area, place.summary].join(' ')).includes(keyword)
  ).sort(sorts.get(sort));
  const totalPages = Math.ceil(matches.length / size);
  const current = Math.min(requestedPage, totalPages || 1);
  return {
    data: matches.slice((current - 1) * size, current * size),
    meta: { total: matches.length, page: current, limit: size, totalPages, areas },
  };
}

export function findBySlug(slug) {
  return places.find(place => place.slug === slug);
}
