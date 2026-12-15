import { readFileSync } from 'node:fs';

function readCatalog(file) {
  return JSON.parse(readFileSync(new URL('../data/' + file, import.meta.url), 'utf8'));
}

export const experiences = readCatalog('experiences.json');
export const tours = readCatalog('tours.json');

const categoryNames = {
  'thien-nhien': 'Khám phá thiên nhiên',
  'van-hoa': 'Văn hóa bản địa',
  'am-thuc': 'Ẩm thực địa phương',
  trekking: 'Trekking – Đi bộ',
  'check-in': 'Check-in',
};

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim();
}

function invalid() {
  throw Object.assign(new Error('Tham số tìm kiếm không hợp lệ.'), { status: 400 });
}

function positiveInteger(value, fallback) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(+value) || +value < 1) invalid();
  return Number(value);
}

export function findAll(items, { q = '', category = '', featured, page, limit }) {
  if (typeof q !== 'string' || typeof category !== 'string' || ![undefined, 'true', 'false'].includes(featured)) invalid();
  const size = Math.min(50, positiveInteger(limit, 8));
  const requested = positiveInteger(page, 1);
  const keyword = normalize(q);
  const matches = items.filter(item => {
    const searchable = [item.name, item.area, item.summary, categoryNames[item.category],
      ...(item.description || []), ...(item.itinerary || []), ...(item.destinations || []).map(d => d.name)];
    return (!category || item.category === category) &&
      (featured === undefined || item.featured === (featured === 'true')) &&
      normalize(searchable.join(' ')).includes(keyword);
  });
  const totalPages = Math.ceil(matches.length / size);
  const current = Math.min(requested, totalPages || 1);
  return {
    data: matches.slice((current - 1) * size, current * size),
    meta: { total: matches.length, page: current, limit: size, totalPages },
  };
}

export function findBySlug(items, slug) {
  return items.find(item => item.slug === slug);
}
