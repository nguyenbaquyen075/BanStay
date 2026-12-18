import express from 'express';
import { randomUUID } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { config } from '../config/index.js';
import { check, fail } from '../validate.js';

export const rawImage = express.raw({
  type: 'multipart/form-data',
  limit: config.uploadMax + 16384,
  inflate: false,
});

function format(b) {
  if (
    b.length >= 45 &&
    b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
    b.readUInt32BE(8) === 13 &&
    b.toString('latin1', 12, 16) === 'IHDR' &&
    b.readUInt32BE(16) &&
    b.readUInt32BE(20) &&
    b.includes(Buffer.from('IDAT')) &&
    b.subarray(-8).toString('hex') === '49454e44ae426082'
  )
    return 'png';
  if (
    b.length >= 32 &&
    b.readUInt16BE(0) === 0xffd8 &&
    b[2] === 255 &&
    b.includes(Buffer.from([255, 218])) &&
    b.readUInt16BE(b.length - 2) === 0xffd9
  )
    return 'jpeg';
  if (
    b.length >= 26 &&
    b.toString('latin1', 0, 4) === 'RIFF' &&
    b.readUInt32LE(4) === b.length - 8 &&
    b.toString('latin1', 8, 12) === 'WEBP' &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(b.toString('latin1', 12, 16))
  )
    return 'webp';
}

export async function parseImage(req) {
  check(Buffer.isBuffer(req.body), 'Cần tải ảnh dạng multipart/form-data.');
  let form;
  try {
    form = await new Response(req.body, {
      headers: { 'content-type': req.get('Content-Type') },
    }).formData();
  } catch {
    fail(400, 'Không đọc được dữ liệu tải lên.');
  }
  const file = form.get('image');
  check(file instanceof File && [...form.keys()].length === 1, 'Chỉ gửi một tệp trong trường image.');
  check(file.size > 0 && file.size <= config.uploadMax, 'Kích thước ảnh không hợp lệ.');
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = format(bytes);
  const ext = extname(file.name).slice(1).toLowerCase();
  check(
    kind && file.type === 'image/' + kind && (ext === kind || (ext === 'jpg' && kind === 'jpeg')),
    'Chỉ chấp nhận ảnh JPG, PNG hoặc WebP có nội dung và phần mở rộng phù hợp.',
  );
  return { bytes, filename: randomUUID() + '.' + ext };
}
export function saveImage(dir, { bytes, filename }) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, filename), bytes, { flag: 'wx' });
  return '/uploads/' + filename;
}
export function removeImage(dir, path) {
  if (/^\/uploads\/[a-f0-9-]+\.(jpg|jpeg|png|webp)$/.test(path))
    rmSync(join(dir, path.slice(9)), { force: true });
}
