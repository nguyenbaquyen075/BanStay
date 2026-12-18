import { config } from './config/index.js';
import { createApp } from './app.js';
import { openDatabase, initialize } from './db.js';
const db = openDatabase();
initialize(db);
const app = createApp(db);

const server = app.listen(config.port, (err) => {
  if (err) return; // lỗi được xử lý ở server.on('error') bên dưới
  console.log(`🚀 Server chạy tại http://localhost:${config.port}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`❌ Cổng ${config.port} đang bị chiếm. Đổi PORT trong backend/.env rồi chạy lại.`);
  } else {
    console.error('❌ Không khởi động được server:', err);
  }
  process.exit(1);
});
