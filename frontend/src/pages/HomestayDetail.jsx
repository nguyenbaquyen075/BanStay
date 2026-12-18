import { useCallback, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import useResource from '../api/useResource';
import usePageTitle from '../hooks/usePageTitle';
import { homestayApi, formatPrice, formatNumber } from '../api/client';
import { Amenities, priceUnit } from '../components/StayCard';
import Icon from '../components/Icon';
import NotFound from './NotFound';
import NearbyHomes from '../components/NearbyHomes';
import { TileMap } from '../components/StayMap';
import BookingFields, { useBooking } from '../components/BookingFields';
import { Cost, Hotline } from '../components/BookingSummary';
import { orderUrl as checkoutUrl } from '../lib/booking';

function StayBooking({ home }) {
  const booking = useBooking(home, 'stay');
  const navigate = useNavigate();
  const proceed = () => navigate(checkoutUrl('stay', home.slug, booking.selection));
  return <aside className="bk-card bk-stack bk-sticky bk-reserve" aria-label="Đặt phòng">
    <div><p>Từ <strong>{formatNumber(home.price)}{home.priceTo && '–' + formatNumber(home.priceTo)} VNĐ</strong></p>
      <small>/ {priceUnit(home)}{home.priceText && ' · Giá tham khảo ' + home.priceText}</small></div>
    <BookingFields booking={booking} />
    <Cost price={home.price} cost={booking.cost} from />
    <button className="green" disabled={!!booking.cost.error} onClick={proceed}><Icon name="calendar" />Đặt phòng</button>
    <Hotline phone={home.hotline} />
    <div className="od-mobile-book"><span>Từ <strong>{formatPrice(home.price)}</strong><br />/ {home.priceUnit === 'người' && 'người / '}đêm</span>
      <button className="green" disabled={!!booking.cost.error} onClick={proceed}>Đặt phòng</button></div>
  </aside>;
}

export default function HomestayDetail({ saved, toggle }) {
  const { slug } = useParams();
  const load = useCallback(
    (signal) => homestayApi.detail(slug, signal),
    [slug],
  );
  const { data: h, error, retry } = useResource(load);
  usePageTitle(h?.name);
  const [photo, setPhoto] = useState(null);
  if (error?.response?.status === 404) return <NotFound />;
  if (error)
    return (
      <main className="detail">
        Chưa tải được homestay. <button onClick={retry}>Thử lại</button>
      </main>
    );
  if (!h) return <main className="detail">Đang tải homestay…</main>;
  const photos = [h.image, ...h.gallery];
  const located = Number.isFinite(h.lat) && Number.isFinite(h.lng);
  return <main className="bk bk-home">
    <Link to="/homestay#ket-qua">← Tất cả homestay</Link>
    <div className="bk-layout">
      <section className="bk-card bk-lead">
        <div className="detail-title"><h1>{h.name}</h1>
          <button aria-label="Yêu thích" aria-pressed={Boolean(saved[slug])} onClick={() => toggle(h)}><Icon name="heart" /></button>
        </div>
        <p><Icon name="pin" size={18} /> {[h.area, h.distance].filter(Boolean).join(' · ')}</p>
        <img className="detail-cover" src={photo || h.image} alt={h.name} />
        <div className="detail-thumbs">{photos.map((src, i) =>
          <button key={src} aria-label={'Xem ảnh ' + (i + 1)} aria-pressed={src === (photo || h.image)} onClick={() => setPhoto(src)}>
            <img src={src} alt="" />
          </button>)}</div>
        <p className="detail-source">Thông tin và ảnh tham khảo từ <a href={h.source} target="_blank" rel="noreferrer">{h.sourceName}</a>.
          Giá có thể đã thay đổi, vui lòng gọi chủ nhà để xác nhận.</p>
      </section>
      <StayBooking home={h} />
      <div className="bk-stack bk-info">
        <section className="bk-card bk-stack">
          <h2>Giới thiệu</h2><p>{h.description}</p>
          <h2>Tiện ích</h2><Amenities items={h.amenities} />
          <h2>Thông tin lưu trú</h2>
          <dl className="detail-facts">
            <dt>Giờ nhận / trả phòng</dt><dd>{h.checkIn && h.checkOut ? 'Nhận từ ' + h.checkIn + ' · Trả trước ' + h.checkOut : 'Cần xác nhận với chủ nhà'}</dd>
            <dt>Chính sách huỷ</dt><dd>{h.cancellation || 'Cần xác nhận với chủ nhà'}</dd>
          </dl>
        </section>
        <section className="bk-card bk-stack"><h2>Vị trí</h2><p>{h.address}</p>
          {located && <>{h.coordsApprox && <small>Vị trí gần đúng</small>}<TileMap homes={[h]} /></>}
        </section>
        {located && <NearbyHomes place={h} />}
      </div>
    </div>
  </main>;
}
