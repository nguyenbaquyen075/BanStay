import { catalog, getHomestay, search } from '../lib/store.js';

export const homestayApi = {
  list: search,
  detail: getHomestay,
  areas: signal => catalog('/areas', undefined, signal).then(r => r.data),
};

// Toàn bộ các trang cho bản đồ và gợi ý, cùng số khách mặc định với trang tìm kiếm.
export async function loadHomes(signal, filters = {}) {
  const params = { guests: 2, rooms: 'auto', ...filters, limit: 50 };
  const { data, pagination } = await homestayApi.list(params, signal);
  for (let page = 2; page <= Math.ceil(pagination.total / pagination.limit); page++) {
    const next = await homestayApi.list({ ...params, limit: pagination.limit, page }, signal);
    data.push(...next.data);
  }
  return data.map(home => ({
    ...home,
    selection: {
      roomId: home.roomId, guests: params.guests, rooms: home.roomCount ?? 1,
      ...(params.checkIn && { checkIn: params.checkIn, checkOut: params.checkOut }),
    },
  }));
}

export const formatNumber = (number) =>
  new Intl.NumberFormat('vi-VN').format(number);
export const formatPrice = (number) => `${formatNumber(number)} VNĐ`;

function catalogApi(path) {
  return {
    list: (params, signal) => catalog(path, params, signal),
    detail: (slug, signal) => catalog(path + '/' + encodeURIComponent(slug), undefined, signal)
      .then(response => response.data),
  };
}

export const destinationApi = catalogApi('/destinations');
export const experienceApi = catalogApi('/experiences');
export const tourApi = catalogApi('/tours');

export async function loadDestinations(signal, filters = {}) {
  const { data, meta } = await destinationApi.list({ ...filters, limit: 50 }, signal);
  // Cần đủ toạ độ cho bản đồ, kể cả những thẻ chưa mở bằng “Xem thêm”.
  for (let page = 2; page <= meta.totalPages; page++) {
    const next = await destinationApi.list({ ...filters, limit: 50, page }, signal);
    data.push(...next.data);
  }
  return { data, meta };
}
