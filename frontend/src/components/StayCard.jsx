import { Link } from 'react-router-dom';
import { useAccount } from './AccountState';
import Icon from './Icon';
import { formatKm } from '../lib/proximity';
import { formatNumber } from '../api/client';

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

// Tiện nghi dùng chung cho thẻ và trang chi tiết.
export function Amenities({ items, compact = false }) {
  return (
    <div className="chips">
      {(compact ? items.slice(0, 3) : items).map((n) => (
        <span key={n}>
          <Icon size={14} name={amenityIcons[n]} />
          {n}
        </span>
      ))}
      {compact && items.length > 2 && <span className="chips-more" aria-label={`Thêm ${items.length - 2} tiện ích`}>+{items.length - 2}</span>}
    </div>
  );
}

// Giá: số VNĐ thấp nhất, hoặc chuỗi giá gốc (vd. USD); đơn vị theo đêm hoặc theo người.
export const priceLabel = (h) => h.priceText || formatNumber(h.price) + 'đ';
export const priceUnit = (h) => (h.priceUnit === 'người' ? '1 người / đêm' : '1 đêm');

export function CompareButton({ home }) {
  const { compared, compare } = useAccount();
  const active = compared.includes(home.slug);
  return <button type="button" className="compare-choice" aria-pressed={active}
    aria-label={'So sánh ' + home.name} onClick={() => compare(home.slug)}>
    <Icon name={active ? 'check' : 'plus'} size={16} />So sánh
  </button>;
}

export function InstantBadge({ home, compact = false }) {
  if (!home.instantBook || home.paused) return null;
  return compact
    ? <span className="instant-bolt" role="img" aria-label="Xác nhận tức thì" title="Xác nhận tức thì">⚡</span>
    : <span className="instant-badge">Xác nhận tức thì</span>;
}

export default function StayCard({ home: h, selection, saved, toggle, selected, onHighlight, place, km }) {
  const link = '/homestays/' + h.slug + (selection ? '?' + new URLSearchParams(selection) : '');
  return (
    <article id={'stay-' + h.slug} className={'home-card' + (selected ? ' is-selected' : '')}
      onMouseEnter={() => onHighlight?.(h.slug)} onMouseLeave={() => onHighlight?.(null)}
      onFocus={() => onHighlight?.(h.slug)} onBlur={() => onHighlight?.(null)}>
      <div className="home-card__media">
        <Link to={link} className="home-card__cover">
          <img src={h.image} alt={h.areaPhoto ? 'Ảnh khu vực ' + h.area : h.name} />
          {h.areaPhoto && <small className="area-photo">Ảnh khu vực</small>}
        </Link>
        <CompareButton home={h} />
        <button className="dd-heart" aria-pressed={saved}
          aria-label={(saved ? 'Bỏ yêu thích ' : 'Yêu thích ') + h.name}
          onClick={() => toggle(h)}><Icon name="heart" /></button>
      </div>
      <div className="home-card__info">
        <InstantBadge home={h} />
        <h3><Link to={link}>{h.name}</Link></h3>
        <p className="home-card__place"><Icon name="pin" size={18} />{h.area}{h.rating!=null&&<span className="stay-score"><Icon name="star" size={15}/>{h.rating} ({h.reviewCount})</span>}</p>
        {place && <p className="home-card__distance">
          Cách {place.name} {formatKm(km)}
          {h.coordsApprox && <small> (khoảng cách ước tính)</small>}
        </p>}
        <Amenities items={h.amenities} compact />
        <div className="home-card__booking">
          <p className="home-card__price">
            {h.priceTo && <small>Từ </small>}{priceLabel(h)}
            <small> / {h.priceUnit === 'người' && 'người / '}đêm</small>
          </p>
          <Link className="home-card__book" to={link}>Xem chi tiết</Link>
        </div>
      </div>
    </article>
  );
}
