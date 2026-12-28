import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { config } from './config/index.js';

export function openDatabase(path = config.dbPath) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  // Tìm kiếm không phân biệt dấu và hoa thường, cùng quy tắc với giao diện.
  db.function('fold', { deterministic: true }, fold);
  return db;
}

export const fold = (value) =>
  String(value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');

export function initialize(db) {
  db.exec(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  // Kiểm tra theo cột nên chạy lại an toàn.
  transaction(db, () => {
    const has = (name) => db.prepare("SELECT 1 FROM pragma_table_info('booking_requests') WHERE name=?").get(name);
    // v6: thêm cột và điền giá hiện tại cho yêu cầu cũ.
    if (!has('price'))
      db.exec(`ALTER TABLE booking_requests ADD COLUMN price INTEGER CHECK(price>=0);
        UPDATE booking_requests SET price=(SELECT price FROM room_types WHERE id=room_type_id);`);
    // v9: yêu cầu cũ nhận tỷ lệ mặc định 10%.
    if (!has('commission_rate'))
      db.exec('ALTER TABLE booking_requests ADD COLUMN commission_rate INTEGER NOT NULL DEFAULT 10 CHECK(commission_rate BETWEEN 0 AND 50)');
  });
}

// Các thao tác bên trong phải đồng bộ, không nhường kết nối cho request khác.
export function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function statistics(db) {
  const counts = {};
  for (const { name } of db
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all()) {
    counts[name] = db.prepare(`SELECT count(*) AS n FROM "${name.replaceAll('"', '""')}"`).get().n;
  }
  const groups = (query) =>
    Object.fromEntries(
      db
        .prepare(query)
        .all()
        .map(({ label, n }) => [label, n]),
    );
  return {
    counts,
    users: groups('SELECT role label,count(*) n FROM users GROUP BY role'),
    homestays: groups('SELECT status label,count(*) n FROM homestays GROUP BY status'),
    bookings: groups('SELECT status label,count(*) n FROM booking_requests GROUP BY status'),
    prices: groups(`SELECT CASE WHEN price<300000 THEN '<300k' WHEN price<=700000 THEN '300–700k'
      ELSE '>700k' END label,count(*) n FROM room_types GROUP BY label`),
    amenities: groups('SELECT category label,count(*) n FROM amenities GROUP BY category'),
  };
}
