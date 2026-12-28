import { backup, DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { config } from '../src/config/index.js';
import { initialize, openDatabase, statistics } from '../src/db.js';
import { seed } from '../db/seed.js';

const [op, file] = process.argv.slice(2);
const path = config.dbPath;
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const folder = join(dirname(path), 'backups');
const temp = path + '.sqlite-tmp-' + timestamp;

async function snapshot(db, prefix) {
  mkdirSync(folder, { recursive: true });
  const target = join(folder, `${prefix}-${timestamp}.sqlite`);
  await backup(db, target);
  console.log('Bản sao', target);
}

function validateBackup(source) {
  const expected = new DatabaseSync(':memory:');
  try {
    initialize(expected);
    const version = (db) => db.prepare('PRAGMA user_version').get().user_version;
    const objects = (db) => db.prepare(
      "SELECT type,name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name",
    ).all();
    // V1 chưa có các bảng C2. Chỉ nâng cấp bản sao đủ toàn bộ đối tượng của V1.
    const additions = new Set(['user_creation', 'record_user_creation', 'booking_reasons',
      'moderation_log', 'moderation_home', 'lock_log', 'message_reads']);
    const previous = version(source);
    const legacy = [1, 4, 5, 6, 7, 8].includes(previous);
    // Thêm từ v6 đến v9; bản sao cũ có thể chưa có.
    const added = new Set(['login_ip', 'login_at', 'rate_hits', 'rate_key', 'recent_views', 'settings', 'commission_payments']);
    const known = rows => rows.filter(row => !(legacy && added.has(row.name)));
    const required = known(objects(expected)).filter(row =>
      !(previous === 1 && additions.has(row.name)) && !([1, 4].includes(previous) && row.name === 'announcements'));
    if (
      source.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
      source.prepare('PRAGMA foreign_key_check').get() ||
      (!legacy && version(source) !== version(expected)) ||
      JSON.stringify(known(objects(source))) !== JSON.stringify(required)
    ) throw Error('Bản sao bị lỗi hoặc không đúng lược đồ BanStay.');
    if (legacy) initialize(source);
  } finally {
    expected.close();
  }
}

async function replace() {
  if (['-wal', '-shm', '-journal'].some((ext) => existsSync(path + ext)))
    throw Error('Dừng máy chủ và đóng SQLite trước khi thay DB.');
  if (op === 'restore') {
    if (!file || !file.endsWith('.sqlite') || resolve(file) === path)
      throw Error('Cần đường dẫn tới bản sao .sqlite khác DB hiện tại.');
    const source = new DatabaseSync(resolve(file), { readOnly: true });
    try {
      await backup(source, temp);
    } finally {
      source.close();
    }
  } else {
    const db = openDatabase(temp);
    try {
      initialize(db);
      await seed(db, { activity: true });
    } finally {
      db.close();
    }
  }
  const db = openDatabase(temp);
  try {
    if (op === 'restore') validateBackup(db);
    db.exec('DELETE FROM sessions');
  } finally {
    db.close();
  }
  if (existsSync(path)) {
    const old = openDatabase();
    try {
      await snapshot(old, 'before-' + op);
    } finally {
      old.close();
    }
  }
  renameSync(temp, path);
  console.log('Đã tạo', path);
}

async function main() {
  mkdirSync(dirname(path), { recursive: true });
  if (['restore', 'reset'].includes(op)) {
    try {
      await replace();
    } finally {
      rmSync(temp, { force: true });
    }
    return;
  }
  if (op !== 'init' && !existsSync(path)) throw Error('Chạy npm run db:init trước.');
  const db = openDatabase();
  try {
    if (op === 'init') initialize(db);
    else if (op === 'seed') await seed(db, { activity: true });
    else if (op === 'backup') await snapshot(db, 'banstay');
    else if (op === 'stats') {
      for (const [key, rows] of Object.entries(statistics(db))) {
        console.log(key);
        console.table(rows);
      }
    } else throw Error('Lệnh không hợp lệ.');
  } finally {
    db.close();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
