import { catalog, getHomestay, search } from '../lib/store.js';

export const homestayApi = {
  list: search,
  detail: getHomestay,
  areas: signal => catalog('/areas', undefined, signal).then(r => r.data),
};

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
