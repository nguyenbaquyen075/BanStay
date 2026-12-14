import { useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { homestayApi, formatNumber, formatPrice } from '../api/client.js';
import useResource from '../api/useResource.js';
import { Amenities, HomestayImage } from '../components/HomestayCard.jsx';
import Icon from '../components/Icon.jsx';

export default function HomestayDetail() {
  const { slug } = useParams();
  const { state } = useLocation();
  const load = useCallback((signal) => homestayApi.detail(slug, signal), [slug]);
  const { data: home, loading, error, retry } = useResource(load);

  return (
    <article className="simple-page detail">
      <Link className="back-link" to={state?.returnTo || '/'}>← Quay lại tìm chỗ ở</Link>
      {loading && <p role="status">Đang tải thông tin nhà…</p>}
      {error && <p role="alert">{error.response?.status === 404 ? 'Không tìm thấy nhà.' : <>
        Chưa tải được thông tin nhà. <button className="text-button" onClick={retry}>Thử lại</button>
      </>}</p>}
      {home && <>
        <h1>{home.name}</h1>
        <p className="home-location"><Icon name="pin" />{home.stop.name}, {home.province}</p>
        <HomestayImage key={home.id} homestay={home} eager />
        <p>{home.description}</p>
        <p>Điểm đánh giá {formatNumber(home.rating)}/5 · Tối đa {home.maxGuests} khách</p>
        <p><strong className="rate">{formatPrice(home.price)}</strong> mỗi đêm, giá tham khảo</p>
        <span className="availability">{home.roomsLeft}</span>
        <h2>Tiện nghi</h2>
        <Amenities items={home.amenities} />
      </>}
    </article>
  );
}
