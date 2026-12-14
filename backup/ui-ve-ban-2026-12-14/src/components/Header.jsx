import { Link, NavLink, useLocation } from 'react-router-dom';
import Icon from './Icon.jsx';

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Về Bản – trang chủ">
      <svg viewBox="0 0 72 34" aria-hidden="true">
        <path d="M3 27 19 12l8 8L41 4l22 21" fill="none" stroke="#5f6580" strokeWidth="4.2" strokeLinejoin="miter" />
        <path d="M17 31.5C33 25 52 25 70 30.5 52 28.2 33 28.6 17 31.5Z" fill="#ef5c8b" stroke="#ef5c8b" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
      <span>Về Bản</span>
    </Link>
  );
}

export default function Header() {
  const { pathname } = useLocation();
  const close = (event) => { event.currentTarget.closest('details').open = false; };
  return (
    <header className={`header ${pathname === '/' ? 'header--hero' : ''}`}>
      <div className="header__inner">
        <Logo />
        <nav className="nav" aria-label="Điều hướng chính">
          <NavLink to="/" end>Tìm chỗ ở</NavLink>
          <NavLink to="/yeu-cau">Yêu cầu của tôi</NavLink>
          <NavLink to="/tin-nhan">Tin nhắn</NavLink>
        </nav>
        <div className="header__actions">
          <Link className="host-link" to="/chu-nha">Bạn có homestay?</Link>
          <details className="profile" key={pathname}>
            <summary aria-label="Tài khoản">
              <img className="avatar" src="/images/design/avatar.jpg" alt="" width="43" height="43" />
              <Icon name="chevron" />
            </summary>
            <div className="profile__menu">
              <Link to="/yeu-cau" onClick={close}>Yêu cầu của tôi</Link>
              <Link to="/tin-nhan" onClick={close}>Tin nhắn</Link>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
