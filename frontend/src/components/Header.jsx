import { AccountMenu, Bell, useAccount } from './AccountState';
import { useSession } from './Session';
import { useEffect, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Icon from './Icon';

export function Brand() {
  return (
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
        HaGiang Stay<small>Bản demo – dữ liệu giả lập</small>
      </span>
    </Link>
  );
}

export default function Header({ open }) {
  const { pathname, search, hash } = useLocation();
  const { user } = useSession();
  const {unread}=useAccount();
  const header = useRef(null);

  useEffect(() => {
    const element = header.current;
    const root = document.documentElement;
    const syncHeight = () => root.style.setProperty('--header-h', element.offsetHeight + 'px');
    const observer = new ResizeObserver(syncHeight);
    observer.observe(element);
    syncHeight();
    return () => {
      observer.disconnect();
      root.style.removeProperty('--header-h');
    };
  }, []);

  const isHomestay = /^\/homestay\/?$/.test(pathname) || pathname.startsWith('/homestays/');
  const isExperience = /^\/trai-nghiem\/?$/.test(pathname) || pathname.startsWith('/trai-nghiem/') || pathname.startsWith('/tour/');
  return (
    <header ref={header} className="top">
      <div className="top-inner">
        <Brand />
        <nav aria-label="Điều hướng chính">
          <NavLink end to="/">Trang chủ</NavLink>
          <Link to="/homestay" className={isHomestay ? 'active' : undefined}
            aria-current={isHomestay ? (pathname.startsWith('/homestays/') ? 'location' : 'page') : undefined}>Homestay</Link>
          <NavLink to="/diem-den">Điểm đến</NavLink>
          <Link to="/trai-nghiem" className={isExperience ? 'active' : undefined}
            aria-current={isExperience ? (/^\/trai-nghiem\/?$/.test(pathname) ? 'page' : 'location') : undefined}>Trải nghiệm</Link>
        </nav>
        <div className="actions">
          {(!user || user.role === 'guest') && <Link className="bk-link" to="/yeu-cau" aria-label="Yêu cầu của tôi" title="Yêu cầu của tôi">
            <Icon name="document" /><span>Yêu cầu của tôi</span>
          </Link>}
          {user?.role !== 'admin' && <Link className="bk-link" to="/tin-nhan" aria-label="Tin nhắn" title="Tin nhắn">
            <Icon name="chat" /><span>Tin nhắn</span>{unread.data>0&&<sup>{unread.data}</sup>}
          </Link>}
          {user ? <><span className="dash public-bell"><Bell/></span><AccountMenu/></> : <>
            <button title="Yêu thích" aria-label="Yêu thích" onClick={() => open('Yêu thích')}><Icon name="heart" /></button>
            <Link className="top-login bk-link" aria-label="Đăng nhập" to="/dang-nhap"
              state={pathname === '/' ? null : { from: pathname + search + hash }}>
              <Icon name="user" /><span>Đăng nhập</span>
            </Link>
          </>}
        </div>
      </div>

    </header>
  );
}
