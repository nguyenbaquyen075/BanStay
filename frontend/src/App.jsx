import { useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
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

import Checkout from './pages/Checkout';
import Orders, { Confirmation } from './pages/Orders';

const pageTitles = {
  '/dat-cho': 'Thanh toán · HaGiang Stay',
  '/don-cua-toi': 'Đơn của tôi · HaGiang Stay',
  '/': 'HaGiang Stay – Homestay, điểm đến và trải nghiệm Hà Giang',
  '/homestay': 'Homestay Hà Giang · HaGiang Stay',
  '/diem-den': 'Điểm đến Hà Giang · HaGiang Stay',
  '/trai-nghiem': 'Trải nghiệm & tour Hà Giang · HaGiang Stay',
};
const detailPages = /^\/(homestays|diem-den|trai-nghiem|tour|dat-cho)\/./;

const notices = {
  'Hỗ trợ 24/7': 'Kênh hỗ trợ trực tuyến đang được cập nhật.',
  'Đăng nhập': 'Chức năng đăng nhập đang được cập nhật.',
};
export default function App() {
  const [modal, setModal] = useState('');
  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hagiang-favorites')) || {};
    } catch {
      return {};
    }
  });
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (pathname === '/homestay' && hash === '#ket-qua')
      document.getElementById('ket-qua')?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  useEffect(() => {
    const path = pathname.replace(/\/$/, '') || '/';
    if (pageTitles[path]) document.title = pageTitles[path];
    else if (!detailPages.test(path)) document.title = 'Không tìm thấy trang · HaGiang Stay';
  }, [pathname]);
  function toggle(h) {
    setSaved((previous) => {
      const next = { ...previous };
      if (next[h.slug]) delete next[h.slug];
      else next[h.slug] = h.name;
      return next;
    });
  }
  useEffect(() => {
    try {
      localStorage.setItem('hagiang-favorites', JSON.stringify(saved));
    } catch {
      /* Private browsing may disable storage. */
    }
  }, [saved]);
  const close = () => setModal('');
  return (
    <>
      <Header open={setModal} />
      <Routes>
        <Route path="/dat-cho" element={<Checkout />} />
        <Route path="/dat-cho/:code" element={<Confirmation />} />
        <Route path="/don-cua-toi" element={<Orders />} />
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
      {pathname === '/' && <Footer />}
      {modal && (
        <Dialog title={modal} close={close}>
          {modal === 'Yêu thích' ? (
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
          ) : (
            <p>{notices[modal]}</p>
          )}
        </Dialog>
      )}
    </>
  );
}
