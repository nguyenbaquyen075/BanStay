// Quy tắc ngày lưu trú, dùng chung với frontend nên không import thư viện của Node.
export const MAX_NIGHTS = 30;
export const MAX_ADVANCE_DAYS = 365;

// "Hôm nay" theo giờ Việt Nam, không theo UTC của máy chủ.
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
export const todayVN = () => calendar.format(new Date());

// Nhận hai ngày YYYY-MM-DD đã hợp lệ, trả thông báo lỗi nếu vượt giới hạn.
export function stayLimitError(checkIn, checkOut, today = todayVN()) {
  const days = (from, to) => (Date.parse(to) - Date.parse(from)) / 86400000;
  if (days(today, checkIn) > MAX_ADVANCE_DAYS)
    return `Ngày nhận phòng không được quá ${MAX_ADVANCE_DAYS} ngày kể từ hôm nay.`;
  if (days(checkIn, checkOut) > MAX_NIGHTS) return `Mỗi yêu cầu chỉ đặt tối đa ${MAX_NIGHTS} đêm.`;
}
