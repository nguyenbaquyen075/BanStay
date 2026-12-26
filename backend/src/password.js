import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { config } from './config/index.js';

const derive = promisify(scrypt);
// N mặc định của Node, dùng cho hash cũ dạng scrypt:salt:hash (không ghi N).
const LEGACY_N = 2 ** 14;
const CURRENT_N = 2 ** config.scryptLogN;
// scrypt cần 128*N*r byte (r=8); chừa gấp đôi vì mặc định của Node chỉ 32MB.
const key = (password, salt, N) => derive(password, salt, 64, { N, maxmem: 256 * N * 8 });
export async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = await key(password, salt, CURRENT_N);
  return `scrypt:${salt}:${hash.toString('hex')}:${CURRENT_N}`;
}
export async function matchesPassword(password, stored) {
  const [, salt, hash, N = LEGACY_N] = stored.split(':');
  return timingSafeEqual(await key(password, salt, Number(N)), Buffer.from(hash, 'hex'));
}
// Khác tham số hiện hành theo cả hai chiều: hash 2^17 cũ cũng được hạ xuống để đỡ tốn bộ nhớ.
export const outdated = (stored) => Number(stored.split(':')[3] ?? LEGACY_N) !== CURRENT_N;
