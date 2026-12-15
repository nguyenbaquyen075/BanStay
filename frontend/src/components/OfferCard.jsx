import { Link } from 'react-router-dom';
import { formatNumber } from '../api/client';
import DestinationMedia from './DestinationMedia';
import Icon from './Icon';

export const offerTypes = {
  '': ['Tất cả', 'grid'], homestay: ['Ưu đãi homestay', 'bed'], combo: ['Combo du lịch', 'flag'],
  voucher: ['Voucher giảm giá', 'ticket'], 'dac-biet': ['Ưu đãi đặc biệt', 'gift'], 'theo-mua': ['Ưu đãi theo mùa', 'bolt'],
};

export function DemoNotice() {
  return <div className="offer-notice">Các ưu đãi đang là dữ liệu minh hoạ, chưa áp dụng thực tế.</div>;
}

export function OfferPrice({ item }) {
  return <div className="offer-price"><strong>{formatNumber(item.price)}₫</strong>
    <del>{formatNumber(item.originalPrice)}₫</del><small>/ {item.priceUnit}</small></div>;
}

export default function OfferCard({ item, search, saved, toggle }) {
  const path = '/uu-dai/' + item.slug;
  return <article className="place-card exp-card offer-card">
    <div className="card-content">
      <DestinationMedia place={item} />
      <div className="offer-tags"><b>-{item.discountPercent}%</b>{item.demo && <small>Minh hoạ</small>}</div>
      <div className="place-copy"><h3><Link className="card-link" to={path} state={{ search }}>{item.title}</Link></h3>
        <div className="place-meta"><span><Icon name={item.tourSlug ? 'flag' : 'bed'} size={16} />{item.duration}</span>
          <span><Icon name="users" size={16} />{item.groupSize}</span></div>
        <div className="exp-offer"><OfferPrice item={item} /><span className="green">Đặt ngay</span></div>
      </div>
    </div>
    <button className="place-heart" aria-pressed={saved} aria-label={`${saved ? 'Bỏ yêu thích' : 'Yêu thích'} ${item.title}`}
      onClick={() => toggle(item)}><Icon name="heart" size={22} /></button>
  </article>;
}
