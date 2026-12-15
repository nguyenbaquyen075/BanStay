import { Link } from 'react-router-dom';

const explore = [['/homestay', 'Homestay'], ['/diem-den', 'Điểm đến'], ['/trai-nghiem', 'Trải nghiệm'], ['/trai-nghiem?view=tours', 'Tour gợi ý'], ['/uu-dai', 'Ưu đãi']];
const areas = [['tp-ha-giang', 'TP Hà Giang'], ['yen-minh', 'Yên Minh'], ['dong-van', 'Đồng Văn'], ['lung-cu', 'Lũng Cú'], ['meo-vac', 'Mèo Vạc'], ['du-gia', 'Du Già']];

export default function Footer() {
  return <footer className="site-footer">
    <div className="site-footer-inner">
      <div className="site-footer-brand">
        <Link className="brand" to="/">
          <svg aria-hidden="true" viewBox="0 0 65 40" width="56" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="m2 35 15-18 3 4L34 4l12 17 5-5 12 19c-17-5-43-4-61 0Z" />
            <path d="m19 27 15-19 5 9-4-2m3 12 10-7 6 7" />
          </svg>
          <span>HaGiang Stay<small>Đặt homestay Hà Giang</small></span>
        </Link>
        <p>Homestay, điểm đến và trải nghiệm dọc cung đường Hà Giang, gom về một nơi để bạn lên kế hoạch dễ hơn.</p>
      </div>
      <nav aria-label="Khám phá">
        <h2>Khám phá</h2>
        <ul>{explore.map(([to, name]) => <li key={to}><Link to={to}>{name}</Link></li>)}</ul>
      </nav>
      <nav aria-label="Homestay theo khu vực">
        <h2>Khu vực</h2>
        <ul>{areas.map(([id, name]) => <li key={id}><Link to={'/homestay?area=' + id}>{name}</Link></li>)}</ul>
      </nav>
      <div className="site-footer-note">
        <h2>Về bản demo</h2>
        <p>Đây là bản demo giao diện. Các ưu đãi là dữ liệu minh hoạ, chưa áp dụng thực tế.</p>
        <p>Ảnh địa danh từ Wikimedia Commons (giấy phép CC, ghi nguồn trên từng ảnh). Ảnh và thông tin homestay tham khảo từ MIA.vn.</p>
      </div>
    </div>
    <div className="site-footer-bottom">
      <span>© {new Date().getFullYear()} HaGiang Stay</span>
      <span>Bản đồ: VietMap</span>
    </div>
  </footer>;
}
