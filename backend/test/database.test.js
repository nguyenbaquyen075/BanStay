import './env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { root } from '../src/config/index.js';

test('TC27 – Khởi tạo, seed, sao lưu, reset và khôi phục DB', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'banstay-cli-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'test.sqlite');
  const folder = join(dir, 'backups');
  const run = (action, args = [], expected = 0) => {
    const result = spawnSync(process.execPath, ['scripts/db.js', action, ...args], {
      cwd: root,
      env: { ...process.env, DB_PATH: path },
      encoding: 'utf8',
    });
    assert.equal(result.status, expected, result.error?.message || result.stderr);
    return result.stdout;
  };
  const read = (sql) => {
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      return db.prepare(sql).get();
    } finally {
      db.close();
    }
  };

  run('init');
  run('init');
  assert.equal(read('SELECT count(*) n FROM users').n, 0);
  assert.equal(read('SELECT count(*) n FROM amenities').n, 9);
  run('seed');
  run('seed', [], 1);
  assert.match(run('stats'), /booking_status_history/);
  const before = read('SELECT * FROM users WHERE id=1');
  const db = new DatabaseSync(path);
  db.exec(`UPDATE users SET name='Bản đã sửa' WHERE id=1;
           INSERT INTO sessions VALUES('test',1,9999999999999)`);
  db.close();
  run('backup');
  const file = readdirSync(folder).find((name) => /^banstay-.*\.sqlite$/.test(name));
  assert.ok(file);
  run('reset');
  assert.deepEqual(read('SELECT * FROM users WHERE id=1'), before);
  run('restore', [join(folder, file)]);
  assert.equal(read('SELECT name FROM users WHERE id=1').name, 'Bản đã sửa');
  assert.equal(read('SELECT count(*) n FROM sessions').n, 0);
  assert.equal(read('PRAGMA integrity_check').integrity_check, 'ok');
  assert.equal(read('PRAGMA foreign_key_check'), undefined);
  for (const action of ['reset', 'restore']) {
    assert.ok(readdirSync(folder).some((name) => name.startsWith('before-' + action)));
  }
  const legacy = new DatabaseSync(join(folder, file));
  legacy.exec('DROP TABLE commission_payments; ALTER TABLE booking_requests DROP COLUMN commission_rate; PRAGMA user_version=8;');
  run('restore', [join(folder, file)]);
  assert.equal(read('SELECT count(*) n FROM booking_requests WHERE commission_rate<>10').n, 0);
  legacy.exec('DROP TABLE settings; PRAGMA user_version=7;');
  run('restore', [join(folder, file)]);
  assert.equal(read('SELECT count(*) n FROM settings').n, 0);
  legacy.exec('DROP TABLE recent_views; PRAGMA user_version=6;');
  run('restore', [join(folder, file)]);
  assert.equal(read('SELECT count(*) n FROM recent_views').n, 0);
  legacy.exec(`DROP INDEX login_ip; DROP INDEX login_at; DROP TABLE rate_hits;
    ALTER TABLE booking_requests DROP COLUMN price; PRAGMA user_version=5;`);
  run('restore', [join(folder, file)]);
  assert.equal(read('SELECT count(*) n FROM booking_requests WHERE price IS NULL').n, 0);
  legacy.exec('DROP TABLE announcements; PRAGMA user_version=4;');
  run('restore', [join(folder, file)]);
  assert.equal(read('PRAGMA user_version').user_version, 9);
  assert.equal(read('SELECT count(*) n FROM announcements').n, 0);
  legacy.exec(`DROP TRIGGER record_user_creation;
    DROP TABLE user_creation; DROP TABLE moderation_log; DROP TABLE booking_reasons;
    DROP TABLE lock_log; DROP TABLE message_reads; PRAGMA user_version=1;`);
  legacy.close();
  run('restore', [join(folder, file)]);
  assert.equal(read('PRAGMA user_version').user_version, 9);
  assert.equal(read('SELECT count(*) n FROM announcements').n, 0);
  assert.equal(read('SELECT count(*) n FROM user_creation').n, 0);
  assert.equal(read('SELECT name FROM users WHERE id=1').name, 'Bản đã sửa');
  const bad = join(dir, 'bad.sqlite');
  writeFileSync(bad, 'Tệp không phải SQLite');
  run('restore', [bad], 1);
  const partial = join(dir, 'partial.sqlite');
  const other = new DatabaseSync(partial);
  other.exec('PRAGMA user_version=1; CREATE TABLE booking_requests(id INTEGER); CREATE TABLE sessions(id INTEGER)');
  other.close();
  run('restore', [partial], 1);
  assert.equal(read('SELECT name FROM users WHERE id=1').name, 'Bản đã sửa');
});
