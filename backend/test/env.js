import { randomBytes } from 'node:crypto';

// Cùng khóa cho ứng dụng kiểm thử và các worker dùng chung cơ sở dữ liệu.
process.env.SESSION_SECRET = randomBytes(32).toString('hex');
process.env.UPLOAD_MAX_MB = '5';
