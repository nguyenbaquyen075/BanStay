import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  return {
    plugins: [react()],
    server: {
      port: 5173,
      // Dự án nằm trong Desktop đồng bộ iCloud: iCloud liên tục "chạm" file khiến Vite tự khởi động lại.
      // Theo dõi bằng polling (so thời gian sửa thật) để bỏ qua các lần chạm đó.
      watch: { usePolling: true, interval: 400 },
      proxy: {
        '/api': env.VITE_PROXY_TARGET || 'http://localhost:5001',
      },
    },
  };
});
