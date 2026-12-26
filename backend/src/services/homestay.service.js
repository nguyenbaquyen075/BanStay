import areas from '../data/areas.json' with { type: 'json' };
import { check, dates, integer } from '../validate.js';
import { peak } from '../availability.js';

export const areaNames = new Map(areas.map(({ id, name }) => [id, name]));
// Công khai = đã duyệt và chủ nhà không bị khoá.
export const publicHome = `h.status='approved' AND NOT EXISTS(SELECT 1 FROM users o WHERE o.id=h.owner_id AND o.locked=1)`;
// Nhà tạm ngừng không vào tìm kiếm; trang chi tiết vẫn mở được.
const notPaused = `coalesce(json_extract(h.details,'$.paused'),0)=0`;
export function findAreas(db) {
  const rows = db
    .prepare(`SELECT area_id,count(*) AS n FROM homestays h WHERE ${publicHome} AND ${notPaused}
      AND EXISTS(SELECT 1 FROM room_types r WHERE r.homestay_id=h.id) GROUP BY area_id`)
    .all();
  return areas.map((area) => ({ ...area, count: rows.find((row) => row.area_id === area.id)?.n ?? 0 }));
}

const sorts = new Map([
  ['price_asc', (a, b) => a.price - b.price],
  ['price_desc', (a, b) => b.price - a.price],
  ['rating', (a, b) => (b.rating ?? 0) - (a.rating ?? 0)],
]);
function number(value, fallback, min = 1) {
  if (value === undefined) return fallback;
  check(/^\d+$/.test(value), 'Tham số phải là số nguyên.');
  return integer(Number(value), Number.MAX_SAFE_INTEGER, min);
}
const split = (value) =>
  (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

export function findAll(db, user, query = {}) {
  const {
    area,
    minRating,
    instantBook,
    guests,
    rooms,
    checkIn,
    checkOut,
    minPrice,
    maxPrice,
    amenities,
    sort,
    page,
    limit,
  } = query;
  const filters = {
    areas: split(area),
    guests: number(guests, 1),
    rooms: rooms === 'auto' ? 'auto' : number(rooms, 1),
    min: number(minPrice, 0, 0),
    max: number(maxPrice, Number.MAX_SAFE_INTEGER, 0),
    checkIn,
    checkOut,
  };
  check(instantBook === undefined || ['true', 'false'].includes(instantBook), 'Bộ lọc instantBook không hợp lệ.');
  check(filters.max >= filters.min, 'Khoảng giá không hợp lệ.');
  if (checkIn !== undefined || checkOut !== undefined) dates(checkIn, checkOut);
  check(minRating === undefined || /^\d+(\.\d+)?$/.test(minRating), 'Điểm đánh giá không hợp lệ.');
  const rating = Number(minRating ?? 0);
  check(Number.isFinite(rating) && rating >= 0 && rating <= 10, 'Điểm đánh giá không hợp lệ.');
  check(sort === undefined || sorts.has(sort), 'Thứ tự sắp xếp không hợp lệ.');
  const wanted = split(amenities).map((name) => name.toLowerCase());
  const current = number(page, 1);
  const size = Math.min(number(limit, 50), 50);
  const result = listings(db, user, { filters }).filter(
    (home) =>
      !home.paused &&
      (instantBook === undefined || home.instantBook === (instantBook === 'true')) &&
      (home.rating ?? 0) >= rating &&
      wanted.every((name) => home.amenities.some((a) => a.toLowerCase() === name)),
  );
  if (sort) result.sort(sorts.get(sort));
  const start = (current - 1) * size;
  return {
    data: result.slice(start, start + size),
    pagination: { page: current, limit: size, total: result.length },
  };
}

// Dùng chung phép chiếu dữ liệu cho tìm kiếm, chi tiết và trang quản lý.
export function listings(db, user, { filters, slug, ownerId, id, ids, status, manage = false } = {}) {
  const where = [];
  const values = [];
  function add(clause, ...args) {
    where.push(clause);
    values.push(...args);
  }
  if (!manage) add(publicHome);
  if (status) add('h.status=?', status);
  if (slug) add('h.slug=?', slug);
  if (ownerId) add('h.owner_id=?', ownerId);
  if (id) add('h.id=?', id);
  if (ids) add('h.id IN (SELECT value FROM json_each(?))', JSON.stringify(ids));
  if (filters?.areas.length)
    add('h.area_id IN (SELECT value FROM json_each(?))', JSON.stringify(filters.areas));
  const homes = db
    .prepare(
      `SELECT h.*, ${manage ? `(SELECT reason FROM moderation_log WHERE homestay_id=h.id
      ORDER BY id DESC LIMIT 1) AS reason,(SELECT name FROM users WHERE id=h.owner_id) AS owner_name,` : ''} EXISTS(SELECT 1 FROM booking_requests b
    JOIN room_types r ON r.id=b.room_type_id WHERE b.guest_id=? AND b.status='accepted'
    AND r.homestay_id=h.id) AS allowed,
    (SELECT round(avg(v.rating),1) FROM reviews v JOIN booking_requests b ON b.id=v.booking_id
      JOIN room_types r ON r.id=b.room_type_id WHERE r.homestay_id=h.id AND b.status='accepted' AND v.hidden=0) AS rating,
    (SELECT count(*) FROM reviews v JOIN booking_requests b ON b.id=v.booking_id
      JOIN room_types r ON r.id=b.room_type_id WHERE r.homestay_id=h.id AND b.status='accepted' AND v.hidden=0) AS review_count
    FROM homestays h
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY h.id`,
    )
    .all(user?.id ?? null, ...values);
  if (!homes.length) return [];
  const keys = JSON.stringify(homes.map((h) => h.id));
  const inHomes = 'IN (SELECT value FROM json_each(?))';
  const byHome = (sql, ...params) =>
    Map.groupBy(db.prepare(sql).all(...params), (row) => row.homestayId);
  const availability = filters?.checkIn ? `quantity-${peak('r.id', '$from', '$to')}` : 'quantity';
  const rooms = byHome(
    `SELECT id,homestay_id homestayId,name,capacity,price,quantity,${availability} AS available
    FROM room_types r WHERE homestay_id ${inHomes}
    AND price BETWEEN ? AND ? ORDER BY price,id`,
    ...(filters?.checkIn ? [{ $from: filters.checkIn, $to: filters.checkOut }] : []),
    keys,
    filters?.rooms === 'auto' ? 0 : filters?.min ?? 0,
    filters?.max ?? 1e9,
  );
  const amenities = byHome(
    `SELECT homestay_id homestayId,a.id,a.name FROM homestay_amenities ha
    JOIN amenities a ON a.id=ha.amenity_id WHERE homestay_id ${inHomes} ORDER BY ha.rowid`,
    keys,
  );
  const images = byHome(
    `SELECT id,homestay_id homestayId,path FROM images WHERE homestay_id ${inHomes} ORDER BY id`,
    keys,
  );
  const result = [];
  for (const h of homes) {
    const types = rooms.get(h.id) || [];
    const auto = filters?.rooms === 'auto';
    const roomTypes = auto ? types.map(room => {
      const count = Math.ceil(filters.guests / room.capacity);
      return { ...room, count, nightlyTotal: count * room.price };
    }).filter(room => room.available >= room.count &&
      room.nightlyTotal >= filters.min && room.nightlyTotal <= filters.max)
      .sort((a, b) => a.nightlyTotal - b.nightlyTotal) : types.filter(
      (r) => !filters || (r.capacity * filters.rooms >= filters.guests && r.available >= filters.rooms),
    );
    if (filters && !roomTypes.length) continue;
    const photos = images.get(h.id) || [];
    const features = amenities.get(h.id) || [];
    const contact =
      user && (user.role === 'admin' || user.id === h.owner_id || h.allowed)
        ? { hotline: h.hotline, email: h.email }
        : {};
    const { distance, badge, checkIn, checkOut, lat, lng, coordsApprox, cancellation, rules, paused, instantBook, source, sourceName } =
      JSON.parse(h.details);
    result.push({
      distance, badge, checkIn, checkOut, lat, lng, coordsApprox, cancellation, rules: rules ?? null,
      paused: Boolean(paused),
      instantBook: Boolean(instantBook),
      source: source ?? null,
      sourceName: sourceName ?? (h.is_demo ? 'Dữ liệu giả lập' : null),
      id: h.id,
      slug: h.slug,
      name: h.name,
      ownerId: h.owner_id,
      status: h.status,
      ...(manage && { ownerName: h.owner_name }),
      ...(manage && h.status === 'rejected' && { reason: h.reason }),
      isDemo: h.is_demo,
      areaId: h.area_id,
      area: areaNames.get(h.area_id),
      address: h.address,
      description: h.description,
      rating: h.rating,
      reviewCount: h.review_count,
      ...(auto && { roomCount: roomTypes[0].count }),
      price: roomTypes[0]?.nightlyTotal ?? roomTypes[0]?.price ?? null,
      priceTo: roomTypes.at(-1)?.nightlyTotal ?? roomTypes.at(-1)?.price ?? null,
      priceUnit: 'đêm',
      maxGuests: Math.max(0, ...roomTypes.map((r) => r.capacity)),
      roomTypes,
      amenities: features.map((a) => a.name),
      amenityIds: features.map((a) => a.id),
      images: photos,
      image: photos[0]?.path ?? null,
      gallery: photos.slice(1).map((photo) => photo.path),
      ...contact,
    });
  }
  return result;
}

export function roomAvailability(db, slug, checkIn, checkOut) {
  const home = db.prepare(`SELECT h.id FROM homestays h WHERE h.slug=? AND ${publicHome}`).get(slug);
  return home && db.prepare(`SELECT id,quantity-${peak('r.id', '$from', '$to')} available
    FROM room_types r WHERE homestay_id=$home ORDER BY price,id`).all({ $from: checkIn, $to: checkOut, $home: home.id });
}
