import { Navigate, Routes, Route, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import HomestayDetail from './pages/HomestayDetail.jsx';
import Placeholder from './pages/Placeholder.jsx';
import NotFound from './pages/NotFound.jsx';

function SearchRedirect() {
  const { search } = useLocation();
  return <Navigate replace to={`/${search}`} />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="homestays" element={<SearchRedirect />} />
        <Route path="homestays/:slug" element={<HomestayDetail />} />
        <Route path="yeu-cau" element={<Placeholder title="Yêu cầu của tôi">Bạn chưa có yêu cầu giữ phòng nào.</Placeholder>} />
        <Route path="tin-nhan" element={<Placeholder title="Tin nhắn">Bạn chưa có tin nhắn nào.</Placeholder>} />
        <Route path="chu-nha" element={<Placeholder title="Bạn có homestay?">Tính năng đăng nhà đang được chuẩn bị.</Placeholder>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
