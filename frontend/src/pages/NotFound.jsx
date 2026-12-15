import { Link } from 'react-router-dom';
import Icon from '../components/Icon';

export default function NotFound() {
  return (
    <main className="not-found">
      <div className="not-found-copy">
        <p className="not-found-code">404</p>
        <h1>Lạc đường giữa cao nguyên đá</h1>
        <p>Trang bạn tìm không có hoặc đã được chuyển đi. Thử quay lại một trong các lối dưới đây.</p>
        <div className="not-found-links">
          <Link className="green" to="/"><Icon name="home" size={18} />Về trang chủ</Link>
          <Link to="/homestay"><Icon name="bed" size={18} />Tìm homestay</Link>
          <Link to="/diem-den"><Icon name="pin" size={18} />Xem điểm đến</Link>
        </div>
      </div>
    </main>
  );
}
