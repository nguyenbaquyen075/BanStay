import { Link, NavLink, useLocation } from 'react-router-dom';
import Icon from './Icon';
export default function Header({ open }) {
  const { pathname } = useLocation();
  const isHomestay = /^\/homestay\/?$/.test(pathname) || pathname.startsWith('/homestays/');
  const isTour = pathname.startsWith('/tour/');
  return (
    <header className="top">
      <div className="top-inner">
        <Link className="brand" to="/">
          <svg
            aria-hidden="true"
            viewBox="0 0 65 40"
            width="64"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
          >
            <path d="m2 35 15-18 3 4L34 4l12 17 5-5 12 19c-17-5-43-4-61 0Z" />
            <path d="m19 27 15-19 5 9-4-2m3 12 10-7 6 7" />
          </svg>
          <span>
            HaGiang Stay<small>Đặt homestay Hà Giang</small>
          </span>
        </Link>
        <nav aria-label="Điều hướng chính">
          <NavLink end to="/">Trang chủ</NavLink>
          <Link to="/homestay" className={isHomestay ? 'active' : undefined}
            aria-current={isHomestay ? (pathname.startsWith('/homestays/') ? 'location' : 'page') : undefined}>Homestay</Link>
          <NavLink to="/diem-den">Điểm đến</NavLink>
          <NavLink to="/trai-nghiem" className={({ isActive }) => isActive || isTour ? 'active' : undefined}
            aria-current={isTour ? 'location' : 'page'}>Trải nghiệm</NavLink>
          <NavLink to="/uu-dai">Ưu đãi</NavLink>
        </nav>
        <div className="actions">
          <Link className="bk-link" to="/don-cua-toi" aria-label="Đơn của tôi" title="Đơn của tôi">
            <Icon name="document" /><span>Đơn của tôi</span>
          </Link>
          {[
            ['heart', 'Yêu thích'],
            ['headset', 'Hỗ trợ 24/7'],
            ['user', 'Đăng nhập'],
          ].map(([icon, n]) => (
            <button
              aria-label={n}
              key={n}
              className={icon === 'user' ? 'green' : ''}
              onClick={() => open(n)}
            >
              <Icon name={icon} />
              <span>{n}</span>
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
