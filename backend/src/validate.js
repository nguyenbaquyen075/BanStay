export function fail(status, message) {
  throw Object.assign(new Error(message), { status, public: true });
}
export function check(condition, message = 'Dữ liệu không hợp lệ.') {
  if (!condition) fail(400, message);
}
export function fields(body, allowed, required = []) {
  check(
    body &&
      typeof body === 'object' &&
      !Array.isArray(body) &&
      Object.keys(body).length &&
      Object.keys(body).every((key) => allowed.includes(key)) &&
      required.every((key) => Object.hasOwn(body, key)),
    'Thiếu trường bắt buộc hoặc có trường không được phép.',
  );
  return body;
}
export function string(value, max = 100) {
  check(
    typeof value === 'string' && value.trim().length && value.length <= max && !value.includes('\0'),
    `Văn bản phải có từ 1 đến ${max} ký tự.`,
  );
  return value.trim();
}
// Các phiên bản cũ chỉ gửi status. Nếu có lý do thì phải hợp lệ.
export function statusChange(body) {
  const { status, reason } = fields(body, ['status', 'reason'], ['status']);
  check(
    reason === undefined || ['rejected', 'cancelled', 'hidden'].includes(status),
    'Chỉ nhập lý do khi từ chối, huỷ hoặc ẩn.',
  );
  return { status, reason: reason === undefined ? null : string(reason, 500) };
}
export function email(value) {
  const result = string(value, 254).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result), 'Email không hợp lệ.');
  return result;
}
export function integer(value, max = Number.MAX_SAFE_INTEGER, min = 1) {
  check(
    Number.isSafeInteger(value) && value >= min && value <= max,
    `Cần số nguyên từ ${min} đến ${max}.`,
  );
  return value;
}
export function id(value) {
  check(typeof value === 'string' && /^\d+$/.test(value), 'Mã số không hợp lệ.');
  return integer(Number(value));
}
export function date(value, message = 'Ngày phải hợp lệ theo định dạng YYYY-MM-DD.') {
  check(
    typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    message,
  );
  return value;
}
export function dates(start, end) {
  for (const value of [start, end]) date(value, 'Cần đủ hai ngày hợp lệ theo định dạng YYYY-MM-DD.');
  check(end > start, 'Ngày trả phòng phải sau ngày nhận phòng.');
}
export function found(value) {
  if (!value) fail(404, 'Không tìm thấy dữ liệu.');
  return value;
}
export function permit(condition) {
  if (!condition) fail(403, 'Bạn không có quyền thực hiện thao tác này.');
}
