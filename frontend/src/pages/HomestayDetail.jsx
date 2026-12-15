import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useResource from '../api/useResource';
import usePageTitle from '../hooks/usePageTitle';
import { homestayApi, formatPrice } from '../api/client';
import { Amenities, priceLabel, priceUnit } from '../components/StayCard';
import Icon from '../components/Icon';
import NotFound from './NotFound';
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
  return (
    <main className="detail panel">
      <Link to="/homestay#ket-qua">← Tất cả homestay</Link>
      <div className="detail-title">
        <h1>{h.name}</h1>
        <button
          aria-label="Yêu thích"
          aria-pressed={Boolean(saved[slug])}
          onClick={() => toggle(h)}
        >
          <Icon name="heart" />
        </button>
      </div>
      <p className="location">
        <Icon name="pin" />
        {h.area} ・ {h.distance}
      </p>
      <img className="detail-cover" src={photo || h.image} alt={h.name} />
      <div className="detail-thumbs">
        {[h.image, ...h.gallery].map((src, i) => (
          <button
            key={src}
            aria-label={'Xem ảnh ' + (i + 1)}
            onClick={() => setPhoto(src)}
          >
            <img src={src} alt="" />
          </button>
        ))}
      </div>
      <p>{h.description}</p>
      <Amenities items={h.amenities} />
      <div className="detail-summary">
        <b>{priceUnit(h)}</b>
        <strong>
          {priceLabel(h)}
          {h.priceTo ? ' – ' + formatPrice(h.priceTo) : ''}
        </strong>
      </div>
      <dl className="detail-facts">
        <dt>Địa chỉ</dt>
        <dd>{h.address}</dd>
        {h.hotline && (
          <>
            <dt>Hotline</dt>
            <dd>
              <a href={'tel:' + h.hotline.replace(/\s/g, '')}>{h.hotline}</a>
            </dd>
          </>
        )}
        {h.checkIn && (
          <>
            <dt>Giờ nhận / trả phòng</dt>
            <dd>
              Nhận từ {h.checkIn} · Trả trước {h.checkOut}
            </dd>
          </>
        )}
        {h.cancellation && (
          <>
            <dt>Hủy phòng</dt>
            <dd>{h.cancellation}</dd>
          </>
        )}
      </dl>
      <p className="detail-source">
        Thông tin và ảnh tham khảo từ{' '}
        <a href={h.source} target="_blank" rel="noreferrer">
          {h.sourceName}
        </a>
        . Giá có thể đã thay đổi, vui lòng gọi chủ nhà để xác nhận.
      </p>
    </main>
  );
}
