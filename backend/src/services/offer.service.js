
import offers from '../data/offers.json' with { type: 'json' };
import destinations from '../data/destinations.json' with { type: 'json' };
import homestays from '../data/homestays.json' with { type: 'json' };
import { findBySlug, tours } from './experience.service.js';

const types = new Map(Object.entries({ homestay: 'Ưu đãi homestay', combo: 'Combo du lịch',
  voucher: 'Voucher giảm giá', 'dac-biet': 'Ưu đãi đặc biệt', 'theo-mua': 'Ưu đãi theo mùa' }));
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' });
const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim();
const newest = (left, right) => right.createdAt.localeCompare(left.createdAt);
const sorts = new Map([['newest', newest], ['discount', (left, right) => right.discountPercent - left.discountPercent],
  ['price-asc', (left, right) => left.price - right.price]]);

function invalid() {
  throw Object.assign(new Error('Tham số tìm kiếm không hợp lệ.'), { status: 400 });
}

function positive(value, fallback) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(+value) || +value < 1) invalid();
  return Number(value);
}

export function listOffers({ q = '', type = '', sort = 'newest', page, limit }, now = new Date()) {
  if (typeof q !== 'string' || (type !== '' && !types.has(type)) || !sorts.has(sort)) invalid();
  const today = calendar.format(now);
  const available = offers.filter(item => item.validTo >= today);
  const keyword = normalize(q);
  const matches = available.filter(item => (!type || item.type === type) &&
    normalize([item.title, types.get(item.type), item.homestaySlug, item.tourSlug, ...item.includes].join(' ')).includes(keyword))
    .sort((left, right) => sorts.get(sort)(left, right) || newest(left, right));
  const size = Math.min(50, positive(limit, 8));
  const totalPages = Math.ceil(matches.length / size);
  const current = Math.min(positive(page, 1), totalPages || 1);
  return { data: matches.slice((current - 1) * size, current * size), meta: {
    page: current, limit: size, total: matches.length, totalPages, hasDemo: available.some(item => item.demo),
  } };
}

export function getOffer(slug) {
  const offer = findBySlug(offers, slug);
  if (!offer) return undefined;
  const home = findBySlug(homestays, offer.homestaySlug);
  const itinerary = (offer.itinerary ?? []).map(day => ({
    ...day,
    destinations: (day.destinationSlugs ?? []).map(key => findBySlug(destinations, key))
      .filter(Boolean).map(({ slug, name, summary, image, credit, creditUrl }) =>
        ({ slug, name, summary, image: credit ? image : null, credit, creditUrl })),
  }));
  const related = listOffers({ limit: '4' }).data.filter(item => item.slug !== slug).slice(0, 3);
  return { ...offer, homestay: home ?? null, itinerary, related, hotline: offer.hotline || home?.phone || home?.hotline || null,
    tour: findBySlug(tours, offer.tourSlug) ?? null };
}
