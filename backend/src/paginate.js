import { id, integer } from './validate.js';

export function paging(query) {
  return {
    page: integer(query.page ? id(query.page) : 1, 10000),
    limit: integer(query.limit ? id(query.limit) : 50, 200),
  };
}
// sql đã gồm WHERE; order là chuỗi cố định trong mã, không lấy từ người dùng.
export function paginate(db, query, sql, args, order) {
  const { page, limit } = paging(query);
  const { total } = db.prepare(`SELECT count(*) total FROM (${sql})`).get(...args);
  const data = db.prepare(`${sql} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...args, limit, (page - 1) * limit);
  return { data, total, page, limit };
}
// Gom điều kiện lọc tuỳ chọn thành mệnh đề WHERE.
export function filters(...base) {
  const where = [...base], args = [];
  return {
    args,
    add(clause, ...values) { where.push(clause); args.push(...values); },
    get sql() { return where.length ? ' WHERE ' + where.join(' AND ') : ''; },
  };
}
