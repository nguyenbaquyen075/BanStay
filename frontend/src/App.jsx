import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Dialog from './components/Dialog';
import Footer from './components/Footer';
import HomestayList from './pages/HomestayList';
import Home from './pages/Home';
import HomestayDetail from './pages/HomestayDetail';
import NotFound from './pages/NotFound';
import DestinationList from './pages/DestinationList';
import DestinationDetail from './pages/DestinationDetail';

import ExperienceList from './pages/ExperienceList';
import ExperienceDetail from './pages/ExperienceDetail';

import { CompareBar, ComparePage, RecentlyViewed } from './pages/StayLists';
import Checkout from './pages/Checkout';
import { AccountProvider, useAccount, useSeason } from './components/AccountState';
import { Recovery } from './pages/Auth';
import Auth from './pages/Auth';
import { Protected, SessionProvider, useSession } from './components/Session';

const Management = lazy(() => import('./pages/management/Management'));
function Dashboard({ role }) {
  return <Protected roles={[role]}>
    <Suspense fallback={<main className="bk" role="status">Đang tải trang quản lý…</main>}>
      <Management />
    </Suspense>
  </Protected>;
}

const pageTitles = {
  '/so-sanh': 'So sánh homestay · HaGiang Stay',
  '/quen-mat-khau': 'Quên mật khẩu · HaGiang Stay',
  '/dat-lai-mat-khau': 'Đặt lại mật khẩu · HaGiang Stay',
  '/dat-cho': 'Gửi yêu cầu đặt chỗ · HaGiang Stay',
  '/yeu-cau': 'Yêu cầu của tôi · HaGiang Stay',
  '/tin-nhan': 'Tin nhắn · HaGiang Stay',
  '/dang-nhap': 'Đăng nhập · HaGiang Stay',
  '/dang-ky': 'Đăng ký · HaGiang Stay',
  '/quan-ly': 'Trang quản lý · HaGiang Stay',
  '/': 'HaGiang Stay – Homestay, điểm đến và trải nghiệm Hà Giang',
  '/homestay': 'Homestay Hà Giang · HaGiang Stay',
  '/diem-den': 'Điểm đến Hà Giang · HaGiang Stay',
  '/trai-nghiem': 'Trải nghiệm & tour Hà Giang · HaGiang Stay',
};
const detailPages = /^\/(homestays|diem-den|trai-nghiem|tour)\/./;

export default function App(){
  return <SessionProvider><AccountProvider><Application/></AccountProvider></SessionProvider>;
}
function Legacy({page}){
  const {base}=useAccount();
  const {search,state,hash}=useLocation();
  return <Navigate replace state={state} to={base+'/'+page+search+hash}/>;
}
function Application() {
  const [modal,setModal]=useState('');
  const {saved,toggle}=useAccount();
  const {user}=useSession();
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (pathname === '/homestay' && hash === '#ket-qua')
      document.getElementById('ket-qua')?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  useEffect(() => {
    const path = pathname.replace(/\/$/, '') || '/';
    if (path.startsWith('/tai-khoan')) document.title='Tài khoản · HaGiang Stay';
    else if (/^\/quan-(ly|tri)(\/|$)/.test(path)) document.title = (path.startsWith('/quan-tri') ? 'Quản trị' : 'Trang quản lý') + ' · HaGiang Stay';
    else if (pageTitles[path]) document.title = pageTitles[path];
    else if (!detailPages.test(path)) document.title = 'Không tìm thấy trang · HaGiang Stay';
  }, [pathname]);
  const close = () => setModal('');
  const isAuthPage = /^\/(dang-nhap|dang-ky|quen-mat-khau|dat-lai-mat-khau)\/*$/i.test(pathname);
  const isDashboard = /^\/(quan-ly|quan-tri|tai-khoan)(\/|$)/.test(pathname);
  // Trang công khai lấy màu theo mùa từ thẻ html; đăng nhập và khu tài khoản tự đặt mùa riêng.
  const season = useSeason();
  const seasonal = !isAuthPage && !isDashboard;
  useLayoutEffect(() => {
    if (!seasonal) return;
    const { dataset } = document.documentElement;
    dataset.season = season;
    return () => { delete dataset.season; };
  }, [season, seasonal]);
  return (
    <>
      {!isAuthPage && !(isDashboard && user) && <Header open={setModal} />}
      <Routes>
        <Route path="/dang-nhap" element={<Auth key="login" />} />
        <Route path="/dang-ky" element={<Auth key="signup" signup />} />
        <Route path="/quen-mat-khau" element={<Recovery key="forgot" />} />
        <Route path="/dat-lai-mat-khau" element={<Recovery key="reset" reset />} />
        <Route path="/so-sanh" element={<ComparePage />} />
        {user === null && <Route path="/tai-khoan/da-xem" element={<main className="bk dash"><RecentlyViewed /></main>} />}
        <Route path="/tai-khoan/*" element={<Dashboard role="guest"/>} />
        <Route path="/quan-ly/*" element={<Dashboard role="owner"/>} />
        <Route path="/quan-tri/*" element={<Dashboard role="admin"/>} />
        <Route path="/dat-cho" element={<Protected roles={['guest']}><Checkout /></Protected>} />
        <Route path="/yeu-cau" element={<Protected><Legacy page="yeu-cau"/></Protected>} />
        <Route path="/don-cua-toi" element={<Navigate replace to="/yeu-cau" />} />
        <Route path="/tin-nhan" element={<Protected><Legacy page="tin-nhan"/></Protected>} />
        <Route path="/" element={<Home saved={saved} toggle={toggle} />} />
        <Route path="/homestay" element={<HomestayList saved={saved} toggle={toggle} />} />
        <Route
          path="/homestays/:slug"
          element={
            <HomestayDetail key={pathname} saved={saved} toggle={toggle} />
          }
        />
        <Route path="/diem-den" element={<DestinationList />} />
        <Route path="/diem-den/:slug" element={<DestinationDetail key={pathname} />} />
        <Route path="/trai-nghiem" element={<ExperienceList />} />
        <Route path="/trai-nghiem/:slug" element={<ExperienceDetail key={pathname} />} />
        <Route path="/tour/:slug" element={<ExperienceDetail key={pathname} tour />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <CompareBar />
      {pathname === '/' && <Footer />}
      {modal && (
        <Dialog title={modal} close={close}>
            <div className="dialog-links">
              {Object.keys(saved).length ? (
                Object.entries(saved).map(([slug, name]) => (
                  <Link key={slug} to={'/homestays/' + slug} onClick={close}>
                    {name}
                  </Link>
                ))
              ) : (
                <p>Bạn chưa lưu homestay nào.</p>
              )}
            </div>
        </Dialog>
      )}
    </>
  );
}
