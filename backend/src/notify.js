// Gọi bên trong transaction của thao tác gốc để thông báo và dữ liệu luôn khớp nhau.
export function notify(db, userId, type, title, link = null) {
  db.prepare('INSERT INTO notifications(user_id,type,title,link) VALUES(?,?,?,?)').run(
    userId,
    type,
    title,
    link,
  );
}
