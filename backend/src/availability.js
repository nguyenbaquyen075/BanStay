// Số phòng đã chiếm theo từng khoảng [start_day,end_day) của một loại phòng, chỉ đọc các lượt giao với [from,to).
// Lọc trước window để dùng index booking_dates và block_room (view availability quét toàn bảng).
// Trong [from,to) kết quả bằng view; ngoài khoảng đó không đầy đủ nên nơi gọi phải lọc theo cùng kỳ.
// Tham số là biểu thức SQL (tên tham số hoặc cột ngoài). Trigger trong db/schema.sql viết cùng phép tính này.
export function spans(room, from, to) {
  const booked = `FROM booking_requests WHERE room_type_id=${room} AND status='accepted' AND check_in<${to} AND check_out>${from}`;
  const blocked = `FROM room_blocks WHERE room_type_id=${room} AND start_date<${to} AND end_date>${from}`;
  return `(SELECT day start_day,lead(day) OVER (ORDER BY day) end_day,sum(sum(delta)) OVER (ORDER BY day) occupied
    FROM (SELECT check_in day,rooms delta ${booked} UNION ALL SELECT check_out,-rooms ${booked}
      UNION ALL SELECT start_date,rooms ${blocked} UNION ALL SELECT end_date,-rooms ${blocked})
    GROUP BY day)`;
}
// Số phòng bị chiếm nhiều nhất trong kỳ [from,to), 0 nếu trống.
export const peak = (room, from, to) => `coalesce((SELECT max(occupied) FROM ${spans(room, from, to)}
  WHERE end_day>${from} AND start_day<${to}),0)`;
