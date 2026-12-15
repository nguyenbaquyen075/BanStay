import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  // Bản demo tĩnh (VITE_STATIC_API=1): dữ liệu được xử lý ngay trong trình duyệt.
  ...(import.meta.env.VITE_STATIC_API === '1' && {
    adapter: (config) => import('./staticApi.js').then((module) => module.default(config)),
  }),
});

function checkHome(home) {
  if (!home?.areaId || !Array.isArray(home.gallery)) {
    throw new Error('Dữ liệu homestay cần được cập nhật.');
  }
  return home;
}

export const homestayApi = {
  list: (params, signal) =>
    api.get('/homestays', { params, signal }).then(({ data }) => {
      data.data.forEach(checkHome);
      return data;
    }),
  detail: (slug, signal) =>
    api
      .get(`/homestays/${encodeURIComponent(slug)}`, { signal })
      .then((r) => checkHome(r.data.data)),
  areas: (signal) => api.get('/areas', { signal }).then((r) => r.data.data),
};

export const formatNumber = (number) =>
  new Intl.NumberFormat('vi-VN').format(number);
export const formatPrice = (number) => `${formatNumber(number)} VNĐ`;

function catalogApi(path) {
  return {
    list: (params, signal) => api.get(path, { params, signal }).then(response => response.data),
    detail: (slug, signal) => api.get(path + '/' + encodeURIComponent(slug), { signal })
      .then(response => response.data.data),
  };
}

export const destinationApi = catalogApi('/destinations');
export const experienceApi = catalogApi('/experiences');
export const tourApi = catalogApi('/tours');
export const offerApi = catalogApi('/offers');
