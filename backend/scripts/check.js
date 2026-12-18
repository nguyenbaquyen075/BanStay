import { execFileSync } from 'node:child_process';
import { globSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../src/app.js';
import { initialize } from '../src/db.js';

// ESM chạy trực tiếp. Kiểm tra cả các điểm vào không được import bởi ứng dụng.
const files = globSync('{db,scripts,src,test}/**/*.js');
for (const file of files) execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
const db = new DatabaseSync(':memory:');
try {
  initialize(db);
  createApp(db, { logging: false });
  console.log(`Đã kiểm tra ${files.length} tệp JavaScript, khởi tạo lược đồ và nạp ứng dụng.`);
} finally {
  db.close();
}
