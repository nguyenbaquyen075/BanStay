export function notFound(req, res) {
  res.status(404).json({ message: 'Không tìm thấy đường dẫn.' });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.public) return res.status(err.status).json({ message: err.message });
  if (err.type === 'entity.too.large')
    return res.status(400).json({ message: 'Dữ liệu vượt kích thước cho phép.' });
  if (err.type === 'entity.parse.failed' || err instanceof URIError || err.status === 415)
    return res.status(400).json({ message: 'Định dạng yêu cầu không hợp lệ.' });
  if (err.code === 'ERR_SQLITE_ERROR') {
    if (err.errcode === 2067) return res.status(409).json({ message: 'Dữ liệu đã tồn tại.' });
    if (err.errcode === 787)
      return res.status(409).json({ message: 'Không thể xóa vì còn dữ liệu liên quan.' });
    if (err.errcode === 1811 || err.errcode === 5)
      return res.status(409).json({ message: 'Thao tác xung đột với dữ liệu đặt phòng hiện tại.' });
  }
  if (err.status === 400) return res.status(400).json({ message: err.message });
  if (err.status === 404) return notFound(req, res);
  console.error('Lỗi máy chủ', err.code || err.name);
  res.status(500).json({ message: 'Lỗi máy chủ.' });
}
