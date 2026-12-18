import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));
const env = process.env;
function number(key, fallback, max) {
  const value = Number(env[key] || fallback);
  if (!Number.isInteger(value) || value < 1 || value > max) throw Error(`Cấu hình ${key} không hợp lệ.`);
  return value;
}
if ((env.SESSION_SECRET || env.NODE_ENV === 'production') && (env.SESSION_SECRET || '').length < 32)
  throw Error('SESSION_SECRET cần ít nhất 32 ký tự.');
export const config = {
  port: number('PORT', 5001, 65535),
  clientUrl: env.CLIENT_URL || 'http://localhost:5173',
  dbPath: resolve(root, env.DB_PATH || 'data/banstay.sqlite'),
  uploadDir: resolve(root, 'uploads'),
  uploadMax: number('UPLOAD_MAX_MB', 5, 50) * 1024 * 1024,
  secret: env.SESSION_SECRET || randomBytes(32),
  // Chưa có email thật: bản dev trả link đặt lại mật khẩu cho giao diện, production thì tắt.
  demoResetLink: env.DEMO_RESET_LINK ? env.DEMO_RESET_LINK === '1' : env.NODE_ENV !== 'production',
};
