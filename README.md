# 🏡 BanStay

[![CI](https://github.com/nguyenbaquyen075/BanStay/actions/workflows/ci.yml/badge.svg)](https://github.com/nguyenbaquyen075/BanStay/actions/workflows/ci.yml)

Website du lịch giới thiệu homestay khắp Việt Nam. Gồm hai dự án độc lập:

| Thư mục | Công nghệ | Cổng | Hướng dẫn |
|---|---|---|---|
| [`backend/`](backend/) | Node.js + Express 5 | 5001 | [backend/README.md](backend/README.md) |
| [`frontend/`](frontend/) | React 19 + Vite | 5173 | [frontend/README.md](frontend/README.md) |

Mỗi bên có `package.json`, `node_modules`, `.env` riêng, cài đặt và deploy tách biệt.

## Chạy nhanh (2 terminal)

```bash
# Terminal 1
cd backend && npm install && npm run dev

# Terminal 2
cd frontend && npm install && npm run dev
```

Mở http://localhost:5173.
