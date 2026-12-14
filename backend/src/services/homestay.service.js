import { readFileSync } from 'node:fs';

const homestays = JSON.parse(
  readFileSync(new URL('../data/homestays.json', import.meta.url), 'utf-8'),
);
const areas = JSON.parse(
  readFileSync(new URL('../data/areas.json', import.meta.url), 'utf-8'),
);
const sorts = new Map([
  ['price_asc', (a, b) => a.price - b.price],
  ['price_desc', (a, b) => b.price - a.price],
  ['rating', (a, b) => b.rating - a.rating],
]);

function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}

function integer(value, name, minimum = 1) {
  if (value === undefined) return undefined;
  if (
    typeof value !== 'string' ||
    !/^\d+$/.test(value) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < minimum
  ) {
    invalid(`${name} phải là số nguyên từ ${minimum} trở lên.`);
  }
  return Number(value);
}

function validateDate(value, name) {
  if (value === undefined) return;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    invalid(`${name} phải có định dạng YYYY-MM-DD.`);
  }
  const date = new Date(value);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    invalid(`${name} phải là ngày hợp lệ.`);
  }
}

export function findAll({
  area,
  minRating,
  guests,
  checkIn,
  checkOut,
  minPrice,
  maxPrice,
  amenities,
  sort,
  page,
  limit,
} = {}) {
  const capacity = integer(guests, 'Số khách') ?? 1;
  const min = integer(minPrice, 'Giá tối thiểu', 0) ?? 0;
  const max = integer(maxPrice, 'Giá tối đa', 0) ?? Infinity;
  if (max < min) invalid('Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu.');
  validateDate(checkIn, 'Ngày nhận phòng');
  validateDate(checkOut, 'Ngày trả phòng');
  if (checkIn && checkOut && checkOut <= checkIn)
    invalid('Ngày trả phòng phải sau ngày nhận phòng.');
  if (amenities !== undefined && typeof amenities !== 'string') {
    invalid('Các tiện nghi phải được phân cách bằng dấu phẩy.');
  }
  if (area !== undefined && typeof area !== 'string')
    invalid('Khu vực không hợp lệ.');
  const selectedAreas = area?.split(',').filter(Boolean) ?? [];
  const rating = Number(minRating ?? 0);
  if (!Number.isFinite(rating) || rating < 0 || rating > 10)
    invalid('Điểm đánh giá không hợp lệ.');
  if (sort !== undefined && !sorts.has(sort))
    invalid('Thứ tự sắp xếp không hợp lệ.');

  const requestedAmenities =
    amenities
      ?.split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean) ?? [];
  const result = homestays.filter(
    (home) =>
      (!selectedAreas.length || selectedAreas.includes(home.areaId)) &&
      (!rating || (home.rating ?? 0) >= rating) &&
      home.maxGuests >= capacity &&
      home.price >= min &&
      home.price <= max &&
      requestedAmenities.every((item) =>
        home.amenities.some((amenity) => amenity.toLowerCase() === item),
      ),
  );
  if (sort) result.sort(sorts.get(sort));

  const pageNum = integer(page, 'Số trang') ?? 1;
  const size = Math.min(integer(limit, 'Số nhà mỗi trang') ?? 50, 50);
  const start = (pageNum - 1) * size;
  return {
    data: result.slice(start, start + size),
    pagination: { page: pageNum, limit: size, total: result.length },
  };
}

export function findAreas() {
  return areas.map((area) => ({
    ...area,
    count: homestays.filter((home) => home.areaId === area.id).length,
  }));
}

export function findBySlug(slug) {
  return homestays.find((item) => item.slug === slug);
}
