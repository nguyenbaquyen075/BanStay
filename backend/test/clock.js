// Cố định "hôm nay" là 2026-12-01 (đồng hồ vẫn chạy) để ngày trong ca kiểm thử luôn hợp lệ:
// không ở quá khứ và không quá 365 ngày.
const RealDate = Date;
const shift = RealDate.parse('2026-12-01T03:00:00Z') - RealDate.now();
globalThis.Date = class extends RealDate {
  constructor(...args) {
    super(...(args.length ? args : [RealDate.now() + shift]));
  }
  static now() {
    return RealDate.now() + shift;
  }
};
