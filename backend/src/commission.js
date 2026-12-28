// Hoa hồng tính trên giá phòng khách đã đặt, theo tỷ lệ chốt lúc đặt. Kỳ lưu trú thuộc tháng khách trả phòng.
export const commissionRate = (db) =>
  Number(db.prepare("SELECT value FROM settings WHERE key='commission'").get()?.value ?? 10);

const value = 'coalesce(b.price,r.price)*b.rooms*CAST(julianday(b.check_out)-julianday(b.check_in) AS INTEGER)';
export const commissionStays = `SELECT b.id,h.id homestayId,h.name homestayName,o.name ownerName,g.name guestName,
  r.name roomName,b.rooms,b.check_in checkIn,b.check_out checkOut,substr(b.check_out,1,7) month,
  ${value} total,b.commission_rate rate,CAST(round(${value}*b.commission_rate/100.0) AS INTEGER) commission
  FROM booking_requests b JOIN room_types r ON r.id=b.room_type_id JOIN homestays h ON h.id=r.homestay_id
  JOIN users o ON o.id=h.owner_id JOIN users g ON g.id=b.guest_id WHERE b.status='accepted'`;
