import { createContext, useContext, useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { currentUser, isStatic } from '../lib/store';

const Session = createContext(null);
export const useSession = () => useContext(Session);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState('');
  useEffect(() => {
    // Chỉ xoá phiên; trang cần đăng nhập do Protected xử lý, trang công khai giữ nguyên.
    const expired = () => setUser(null);
    window.addEventListener('banstay:unauthorized', expired);
    return () => window.removeEventListener('banstay:unauthorized', expired);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => currentUser(controller.signal).then(value => {
      if (!controller.signal.aborted) setUser(value);
    }, e => {
      if (controller.signal.aborted) return;
      setUser(null);
      if (e.status !== 401) setError(e.message);
    });
    refresh();
    if (isStatic) window.addEventListener('storage', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('storage', refresh);
    };
  }, []);
  return <Session.Provider value={{ user, setUser: value => { setError(''); setUser(value); } }}>
    {error && <p className="bk-warning" role="alert">{error}</p>}
    {children}
  </Session.Provider>;
}

export function Protected({ roles, children }) {
  const { user } = useSession();
  const { pathname, search, hash } = useLocation();
  if (user === undefined) return <main className="bk" role="status">Đang kiểm tra tài khoản…</main>;
  if (!user) return <Navigate to="/dang-nhap" replace state={{ from: pathname + search + hash }} />;
  if (roles && !roles.includes(user.role)) return <main className="bk journal account-page">
    <h1>403 · Không có quyền truy cập</h1>
    <p role="alert">{roles.includes('guest') ? 'Chỉ tài khoản khách được gửi và theo dõi yêu cầu đặt chỗ.'
      : roles.includes('owner') ? 'Trang này dành riêng cho chủ homestay.' : 'Trang này dành riêng cho quản trị viên.'}</p>
    <Link to="/">Về trang chủ</Link>
  </main>;
  return <SessionBoundary key={user.id}>{children}</SessionBoundary>;
}

// Xoá trạng thái biểu mẫu và dữ liệu riêng khi phiên đổi ở tab khác.
function SessionBoundary({ children }) { return children; }
