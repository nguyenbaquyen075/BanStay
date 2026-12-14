import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

export const homestayApi = {
  list: (params, signal) => api.get('/homestays', { params, signal }).then((r) => r.data),
  detail: (slug, signal) => api.get(`/homestays/${encodeURIComponent(slug)}`, { signal }).then((r) => r.data.data),
  stops: (guests, signal) => api.get('/stops', { params: { guests }, signal }).then((r) => r.data.data),
};

export const formatNumber = (number) => new Intl.NumberFormat('vi-VN').format(number);
export const formatPrice = (number) => `${formatNumber(number)}đ`;
