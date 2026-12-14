import { Link } from 'react-router-dom';
export default function NotFound() {
  return (
    <main className="detail panel">
      <h1>Không tìm thấy trang</h1>
      <Link className="green" to="/">
        Về trang chủ
      </Link>
    </main>
  );
}
