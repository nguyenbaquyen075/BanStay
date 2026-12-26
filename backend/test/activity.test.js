import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { initialize } from '../src/db.js';
import { seed } from '../db/seed.js';

test('Bộ hoạt động nhiều tháng: đúng quy tắc nghiệp vụ và không có mốc ở tương lai', async () => {
  const db = new DatabaseSync(':memory:');
  initialize(db);
  await seed(db, { activity: true });
  const count = (sql) => db.prepare(`SELECT count(*) n FROM ${sql}`).get().n;
  const none = (sql, why) => assert.equal(count(sql), 0, why);

  assert.equal(count('users'), count('(SELECT DISTINCT name FROM users)'), 'Tên người dùng không trùng');
  assert.ok(count('booking_requests') > 400);
  for (const status of ['pending', 'accepted', 'rejected', 'cancelled'])
    assert.ok(count(`booking_requests WHERE status='${status}'`) >= 10, status);
  none('availability WHERE available<0', 'Không vượt số phòng');
  none("booking_requests WHERE status='pending' AND check_in<=date('now','+7 hours')", 'Yêu cầu chờ phải còn ở tương lai');
  none('booking_requests WHERE is_demo=0');
  none(`booking_requests b WHERE status<>(SELECT to_status FROM booking_status_history WHERE booking_id=b.id ORDER BY id DESC LIMIT 1)`);
  none('booking_status_history h JOIN booking_requests b ON b.id=h.booking_id WHERE h.changed_at<b.created_at');
  none(`reviews v JOIN booking_requests b ON b.id=v.booking_id WHERE b.status<>'accepted' OR date(v.created_at)<b.check_out OR v.is_demo=0`);
  none("booking_contacts WHERE phone NOT LIKE '00000%'", 'Không dùng số có thể là thật');
  for (const [table, column] of [['booking_requests', 'created_at'], ['booking_status_history', 'changed_at'], ['reviews', 'created_at'],
    ['messages', 'created_at'], ['notifications', 'created_at'], ['notifications', 'read_at'], ['user_creation', 'created_at']])
    none(`${table} WHERE ${column}>datetime('now')`, table);
  none('booking_requests b JOIN user_creation u ON u.user_id=b.guest_id WHERE u.created_at>b.created_at', 'Có tài khoản trước khi đặt');
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
  db.close();
});
