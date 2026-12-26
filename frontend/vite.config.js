import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// API khác origin với trang thì CSP phải cho phép origin đó (dữ liệu và ảnh tải lên).
export function addApiOrigin(headers, apiUrl) {
  if (!/^https?:\/\//.test(apiUrl || '')) return headers;
  return headers.replace(/(img-src|connect-src) 'self'/g, `$1 'self' ${new URL(apiUrl).origin}`);
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const target = env.VITE_PROXY_TARGET || 'http://localhost:5001';
  let headersFile;
  return {
    // Xác định cả khi thiếu biến để loại hẳn mã demo khỏi bản dùng API.
    define: { 'import.meta.env.VITE_STATIC_API': JSON.stringify(env.VITE_STATIC_API || '0') },
    plugins: [react(), {
      name: 'csp-api-origin',
      apply: 'build',
      configResolved(config) { headersFile = resolve(config.root, config.build.outDir, '_headers'); },
      closeBundle() {
        writeFileSync(headersFile, addApiOrigin(readFileSync(headersFile, 'utf8'), env.VITE_API_URL));
      },
    }, {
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
