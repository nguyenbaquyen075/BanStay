import { randomBytes } from 'node:crypto';

// Cùng khóa cho ứng dụng kiểm thử và các worker dùng chung cơ sở dữ liệu.
process.env.SESSION_SECRET = randomBytes(32).toString('hex');
process.env.UPLOAD_MAX_MB = '5';
// scrypt nhẹ cho kiểm thử; hash cũ (N=2^14) vẫn được coi là hiện hành.
process.env.SCRYPT_LOG_N = '14';
// Ca kiểm thử đặt lại mật khẩu cần link trả về; mặc định của ứng dụng là tắt.
process.env.DEMO_RESET_LINK = '1';
