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
  production: env.NODE_ENV === 'production',
  // 2^15 tốn 32MB mỗi lần băm (4 luồng libuv); production không cho hạ dưới mức này.
  scryptLogN: Math.max(number('SCRYPT_LOG_N', 15, 20), env.NODE_ENV === 'production' ? 15 : 1),
  // Chỉ bật khi đặt rõ trên máy dev. Production không bao giờ bật vì link cho phép chiếm tài khoản.
  demoResetLink: env.DEMO_RESET_LINK === '1' && env.NODE_ENV !== 'production',
  // Số lớp proxy tin cậy (vd 1) hoặc danh sách IP/subnet. Mặc định tắt để không tin X-Forwarded-For.
  trustProxy: /^\d+$/.test(env.TRUST_PROXY || '') ? Number(env.TRUST_PROXY) : env.TRUST_PROXY || false,
};
