// Bản demo tĩnh: chạy chính controller của backend ngay trong trình duyệt,
// để trang không cần máy chủ API. Chỉ được nạp khi build với VITE_STATIC_API=1.
import { AxiosError } from 'axios';
import * as homestay from '../../../backend/src/controllers/homestay.controller.js';
import * as destination from '../../../backend/src/controllers/destination.controller.js';
import { experienceController, tourController } from '../../../backend/src/controllers/experience.controller.js';
import * as offer from '../../../backend/src/controllers/offer.controller.js';

const routes = [
  ['/homestays', homestay.getHomestays],
  ['/homestays/:slug', homestay.getHomestayBySlug],
  ['/areas', homestay.getAreas],
  ['/destinations', destination.getDestinations],
  ['/destinations/:slug', destination.getDestinationBySlug],
  ['/experiences', experienceController.list],
  ['/experiences/:slug', experienceController.detail],
  ['/tours', tourController.list],
  ['/tours/:slug', tourController.detail],
  ['/offers', offer.list],
  ['/offers/:slug', offer.detail],
].map(([pattern, handler]) => [pattern.split('/').filter(Boolean), handler]);

function match(path) {
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  for (const [pattern, handler] of routes) {
    if (pattern.length !== parts.length) continue;
    const params = {};
    if (pattern.every((segment, index) => segment.startsWith(':')
      ? (params[segment.slice(1)] = parts[index], true) : segment === parts[index])) return { handler, params };
  }
  return null;
}

export default async function staticAdapter(config) {
  const url = new URL(config.url, 'http://demo.local');
  const query = Object.fromEntries(url.searchParams);
  for (const [key, value] of Object.entries(config.params || {})) {
    if (value !== undefined && value !== null && value !== '') query[key] = String(value);
  }
  const reply = { status: 200, data: null };
  const res = {
    status(code) { reply.status = code; return res; },
    json(body) { reply.data = body; return res; },
  };
  const route = match(url.pathname);
  try {
    if (!route) res.status(404).json({ message: 'Không tìm thấy: ' + url.pathname });
    else route.handler({ query, params: route.params, originalUrl: url.pathname }, res);
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message || 'Lỗi máy chủ' });
  }
  const response = { data: reply.data, status: reply.status, statusText: String(reply.status), headers: {}, config, request: {} };
  if (reply.status >= 400) {
    throw new AxiosError(reply.data?.message, reply.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST, config, null, response);
  }
  return response;
}
