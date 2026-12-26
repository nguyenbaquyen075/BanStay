import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import useResource from '../api/useResource';
import useReveal from '../hooks/useReveal';
import { GuideStamp } from '../components/DetailGuide';
import { GuideMotif } from '../components/ScenicBanner';
import usePageTitle from '../hooks/usePageTitle';
import { homestayApi, formatPrice } from '../api/client';
import { useSession } from '../components/Session';
import { useAccount } from '../components/AccountState';
import { recordVisit } from '../lib/stayLists';
import { recordView } from '../lib/store';
import { Amenities, CompareButton, InstantBadge } from '../components/StayCard';
import Icon from '../components/Icon';
import NotFound from './NotFound';
import NearbyHomes from '../components/NearbyHomes';
import { TileMap } from '../components/StayMap';
import BookingFields, { useBooking } from '../components/BookingFields';
import { ConfirmationNote, Cost } from '../components/BookingSummary';
import { ReportButton } from './management/Account';
import { PublicReviews } from './management/Reviews';
import { checkoutUrl, soldOut } from '../lib/booking';

function StayBooking({ home, booking }) {
  const navigate = useNavigate();
  const count = booking.selection.rooms;
  const proceed = () => navigate(checkoutUrl(home.slug, booking.selection));
  return <aside id="gui-yeu-cau" className="bk-card bk-stack bk-sticky bk-reserve journal-ticket" aria-label="Gửi yêu cầu đặt chỗ">
    <div><h2>Gửi yêu cầu đặt chỗ</h2>
      <small>Dữ liệu giả lập · Giá tham khảo mỗi đêm</small></div>
    <BookingFields booking={booking} />
    <Cost rooms={booking.selection.rooms} price={booking.room?.price} cost={booking.cost} />
    <p><ConfirmationNote home={home} /></p>
    <button className="green" disabled={home.paused || booking.checking || !!booking.cost.error} onClick={proceed}><Icon name="calendar" />Gửi yêu cầu đặt chỗ</button>
    <Link className="bk-secondary" to={'/tin-nhan?homestay=' + home.slug}><Icon name="chat" />Nhắn tin cho chủ nhà</Link>
    <div className="od-mobile-book">
      <span>{booking.room?.name || 'Loại phòng'}{count > 1 && ' × ' + count}<br />
        {booking.room && !booking.cost.error && <strong>{formatPrice(booking.room.price * count)} / đêm</strong>}</span>
      <button className="green" onClick={() => document.getElementById('gui-yeu-cau').scrollIntoView()}>Chọn ngày</button>
    </div>
  </aside>;
}

function RoomList({ booking }) {
  return <section className="bk-card bk-stack room-list">
    <h2>Loại phòng</h2>
    <small>Giá tham khảo mỗi đêm và số phòng theo ngày đã chọn.</small>
    {booking.rooms.map(room => <button key={room.id} aria-pressed={booking.room?.id === room.id}
      onClick={() => booking.change({ roomId: room.id })}>
      <span className="bk-row"><strong>{room.name}</strong><b>{formatPrice(room.price)} / đêm</b></span>
      <span>Tối đa {room.maxGuests} khách · {room.available ?? room.quantity} phòng
        {soldOut(room, booking.selection) && <strong className="bk-error"> · Hết phòng vào ngày đã chọn</strong>}</span>
      <span className="bk-row"><span>{room.amenities.join(' · ')}</span>
        <b>{booking.room?.id === room.id ? '✓ Đã chọn' : 'Chọn phòng'}</b></span>
    </button>)}
  </section>;
}

export default function HomestayDetail({ saved, toggle }) {
  const { slug } = useParams();
  const load = useCallback(
    (signal) => homestayApi.detail(slug, signal),
    [slug],
  );
  const { data, error, retry } = useResource(load);
  const [params] = useSearchParams();
  const h = data;
  usePageTitle(h?.name);
  const { user } = useSession();
  const { notify } = useAccount();
  useEffect(() => {
    if (!h || user === undefined || (user && user.role !== 'guest')) return;
    // Khách vãng lai lưu trên trình duyệt, khách đã đăng nhập lưu theo tài khoản.
    (async () => (user ? recordView(h.id) : recordVisit(null, h.slug)))()
      .catch(() => notify('Không lưu được lịch sử xem.', true));
  }, [h, user, notify]);

  if (error?.response?.status === 404) return <NotFound />;
  if (error)
    return (
      <main className="detail">
        {error.message} <button onClick={retry}>Thử lại</button>
      </main>
    );
  if (!h) return <main className="detail">Đang tải homestay…</main>;
  return <StayDetail key={params.toString()} h={h} params={params} saved={saved} toggle={toggle} />;
}

function StayDetail({ h, params, saved, toggle }) {
  const { slug } = h;
  const reveal = useReveal('.bk-info > section, .place-nearby', h);
  const [photo, setPhoto] = useState(null);
  const booking = useBooking(h, params);
  const {hash}=useLocation();
  useEffect(()=>{if(hash==='#vi-tri')document.getElementById('vi-tri')?.scrollIntoView?.();},[hash]);
  const photos = [h.image, ...h.gallery];
  const located = Number.isFinite(h.lat) && Number.isFinite(h.lng);
  return <main ref={reveal} className="bk bk-home journal">
    <Link to="/homestay#ket-qua">← Tất cả homestay</Link>
    <div className="bk-layout">
      <section className="bk-card bk-lead">
        <div className="journal-category"><GuideMotif />Homestay <InstantBadge home={h} /></div>
        <div className="detail-title"><h1>{h.name}</h1>
          <div className="detail-actions"><CompareButton home={h} />
            <button className="detail-favorite" aria-label="Yêu thích" aria-pressed={Boolean(saved[slug])} onClick={() => toggle(h)}><Icon name="heart" /></button>
          </div>
        </div>
        <div className="bk-row"><p><Icon name="pin" size={18} /> {[h.area, h.distance].filter(Boolean).join(' · ')}</p><ReportButton type="homestay" id={h.id}/></div>
        <div className="journal-print">
          <img className="detail-cover" src={photo || h.image} alt={h.areaPhoto ? 'Ảnh khu vực ' + h.area : h.name} />
          {h.areaPhoto && <small className="area-photo">Ảnh khu vực, chưa có ảnh của homestay</small>}
          <GuideStamp />
        </div>
        <div className="detail-thumbs">{photos.map((src, i) =>
          <button key={src} aria-label={'Xem ảnh ' + (i + 1)} aria-pressed={src === (photo || h.image)} onClick={() => setPhoto(src)}>
            <img src={src} alt="" />
          </button>)}</div>
        <p className="detail-source">Tên, địa chỉ và giá tham khảo từ nguồn công khai, chưa được cơ sở xác nhận. Số phòng trống, liên hệ và giao dịch là dữ liệu giả lập.
          {h.source && h.sourceName && <> Nguồn tham khảo <a href={h.source} target="_blank" rel="noreferrer">{h.sourceName}</a>.</>}</p>
      </section>
      <StayBooking home={h} booking={booking} />
      <div className="bk-stack bk-info">
        <RoomList booking={booking} />
        <section className="bk-card bk-stack">
          <h2>Giới thiệu</h2><p>{h.description}</p>
          <h2>Tiện ích</h2><Amenities items={h.amenities} />
          <h2>Thông tin lưu trú</h2>
          <dl className="detail-facts">
            <dt>Giờ nhận / trả phòng</dt><dd>{h.checkIn && h.checkOut ? 'Nhận từ ' + h.checkIn + ' · Trả trước ' + h.checkOut : 'Cần xác nhận với chủ nhà'}</dd>
            <dt>Chính sách huỷ</dt><dd>{h.cancellation || 'Cần xác nhận với chủ nhà'}</dd>
          </dl>
        </section>
        <PublicReviews home={h}/>
        <section id="vi-tri" className="bk-card bk-stack"><h2>Vị trí</h2><p>{h.address}</p>
          {located && <>{h.coordsApprox && <small>Vị trí gần đúng</small>}<TileMap homes={[h]} /></>}
        </section>
      </div>
    </div>
    {located && <NearbyHomes place={h} otherHomes />}
  </main>;
}
