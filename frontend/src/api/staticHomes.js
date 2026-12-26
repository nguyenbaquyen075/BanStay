// Bản tĩnh đọc danh mục JSON, không cần controller dùng SQLite.
import { listRooms, publicHomes, roomsForDates, demoAreas as areas } from '../lib/demoStore.js';
import { matchRooms, searchError } from '../lib/booking.js';

const split = value => value?.split(',').filter(Boolean) || [];

export function getAreas(req, res) {
  // Nhà chưa có loại phòng (price null) không hiện trong tìm kiếm nên không đếm.
  const homes = publicHomes().filter(h => !h.paused && h.price != null);
  res.json({ data: areas.map(area => ({ ...area, count: homes.filter(h => h.areaId === area.id).length })) });
}

export function getHomestayBySlug(req, res) {
  const data = publicHomes().find(h => h.slug === req.params.slug);
  if (!data) return res.status(404).json({ message: 'Không tìm thấy homestay.' });
  res.json({ data });
}

export async function getHomestays({ query }, res) {
  const error = searchError(query);
  if (error) return res.status(400).json({ message: error });
  const selected = split(query.area);
  const amenities = split(query.amenities);
  const filtered = publicHomes().filter(h => (!selected.length || selected.includes(h.areaId)) &&
    !h.paused && (query.instantBook === undefined || String(h.instantBook) === query.instantBook) &&
    amenities.every(a => h.amenities.includes(a)));
  const rooms = await listRooms();
  const matches = matchRooms(filtered, query.checkIn ? await roomsForDates({ rooms }, query) : rooms, query);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 50));
  const page = Math.max(1, Number(query.page) || 1);
  res.json({ data: matches.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: matches.length } });
}
