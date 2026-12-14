import { Link } from 'react-router-dom';
import Icon from './Icon';
import { formatPrice } from '../api/client';

const amenityIcons = {
  'Bữa sáng': 'coffee',
  'Bếp lửa': 'fire',
  'Bãi đỗ xe': 'car',
  'Chỗ để xe': 'car',
  'Wifi miễn phí': 'wifi',
  'Nhìn ra núi': 'mountain',
  'Phòng tắm riêng': 'bath',
  'Thuê xe máy': 'bike',
  'Nước nóng': 'bath',
  'Tiệc nướng BBQ': 'fire',
  'Phòng tập thể': 'users',
};

const label = (n) => (n === 'Wifi miễn phí' ? 'Wifi' : n);

// Danh sách tiện nghi có icon (trang chi tiết).
export function Amenities({ items }) {
  return (
    <div className="chips">
      {items.map((n) => (
        <span key={n}>
          <Icon size={14} name={amenityIcons[n]} />
          {label(n)}
        </span>
      ))}
    </div>
  );
}

// Giá: số VNĐ thấp nhất, hoặc chuỗi giá gốc (vd. USD); đơn vị theo đêm hoặc theo người.
export const priceLabel = (h) => h.priceText || formatPrice(h.price);
export const priceUnit = (h) => (h.priceUnit === 'người' ? '1 người / đêm' : '1 đêm');

export default function StayCard({ home: h }) {
  const link = '/homestays/' + h.slug;
  const gallery = (h.gallery || []).slice(0, 3);
  return (
    <article className="home-card">
      <div className="home-card__media">
        <Link to={link} className="home-card__cover">
          <img src={h.image} alt={h.name} />
          {h.badge && <span className="home-card__badge">{h.badge}</span>}
        </Link>
        {gallery.length === 3 && (
          <Link to={link} className="home-card__thumbs" aria-label={'Xem ảnh ' + h.name}>
            {gallery.map((src, i) => (
              <span key={src}>
                <img src={src} alt="" />
                {i === 2 && h.extraPhotos > 0 && <b>+{h.extraPhotos}</b>}
              </span>
            ))}
          </Link>
        )}
      </div>

      <div className="home-card__info">
        <h3><Link to={link}>{h.name}</Link></h3>
        <p className="home-card__place"><Icon name="pin" size={16} />{h.area} · {h.distance}</p>
        <p className="home-card__desc">{h.description}</p>
        <div className="home-card__tags">
          {h.amenities.slice(0, 3).map((n) => <span key={n}>{label(n)}</span>)}
        </div>
        {(h.cancellation || h.checkIn) && (
          <p className="home-card__cancel">
            ✓ {h.cancellation || `Nhận phòng ${h.checkIn} · Trả phòng ${h.checkOut}`}
          </p>
        )}
      </div>

      <div className="home-card__offer">
        {h.hotline && (
          <a className="home-card__phone" href={'tel:' + h.hotline.replace(/\s/g, '')}>
            <Icon name="headset" size={15} /> {h.hotline}
          </a>
        )}
        <div className="home-card__price">
          <small>{h.priceTo ? 'Giá từ · ' + priceUnit(h) : priceUnit(h)}</small>
          <b>{priceLabel(h)}</b>
        </div>
        <Link className="home-card__book" to={link}>Xem chi tiết</Link>
      </div>
    </article>
  );
}
