import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const target = env.VITE_PROXY_TARGET || 'http://localhost:5001';
  return {
    // Xác định cả khi thiếu biến để loại hẳn mã demo khỏi bản dùng API.
    define: { 'import.meta.env.VITE_STATIC_API': JSON.stringify(env.VITE_STATIC_API || '0') },
    plugins: [react(), {
      // Loại liên hệ riêng trước khi Vite đưa danh mục JSON vào gói tĩnh.
      name: 'public-homestays',
      enforce: 'pre',
      transform(source, id) {
        if (!id.endsWith('/backend/src/data/homestays.json')) return;
        return JSON.stringify(JSON.parse(source).map(({ hotline, email, phone, ...home }) => home));
      },
    }],
    server: {
      port: 5173,
      // Dự án nằm trong Desktop đồng bộ iCloud: iCloud liên tục "chạm" file khiến Vite tự khởi động lại.
      // Theo dõi bằng polling (so thời gian sửa thật) để bỏ qua các lần chạm đó.
      watch: { usePolling: true, interval: 400 },
      proxy: {
        '/api': target,
        '/uploads': target,
      },
    },
  };
});
