import { useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Dialog from './components/Dialog';
import Home from './pages/Home';
import HomestayDetail from './pages/HomestayDetail';
import NotFound from './pages/NotFound';
import DestinationList from './pages/DestinationList';
import DestinationDetail from './pages/DestinationDetail';

import ExperienceList from './pages/ExperienceList';
import ExperienceDetail from './pages/ExperienceDetail';

const notices = {
  'Hỗ trợ 24/7': 'Kênh hỗ trợ trực tuyến đang được cập nhật.',
  'Đăng nhập': 'Chức năng đăng nhập đang được cập nhật.',
  'Ưu đãi': 'Hiện chưa có ưu đãi.',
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
    if (hash === '#ket-qua')
      document.getElementById('ket-qua')?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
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
        <Route path="/" element={<Home saved={saved} toggle={toggle} />} />
        <Route
          path="/homestays/:slug"
          element={
            <HomestayDetail key={pathname} saved={saved} toggle={toggle} />
          }
        />
        <Route path="/diem-den" element={<DestinationList />} />
        <Route path="/diem-den/:slug" element={<DestinationDetail />} />
        <Route path="/trai-nghiem" element={<ExperienceList />} />
        <Route path="/trai-nghiem/:slug" element={<ExperienceDetail />} />
        <Route path="/tour/:slug" element={<ExperienceDetail tour />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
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
