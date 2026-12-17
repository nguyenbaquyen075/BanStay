import { useNavigate } from 'react-router-dom';
import BookingFields, { useBooking } from './BookingFields';
import { checkoutUrl, displayDate } from '../lib/booking';
import { formatNumber } from '../api/client';
import Icon from './Icon';
import { OfferPrice } from './OfferCard';

const money = value => formatNumber(value) + '₫';

export default function OfferBooking({ item, stay, saved, toggle }) {
  const home = item.homestay;
  const navigate = useNavigate();
  const booking = useBooking(item, 'offer');
  const { rules: { maxGuests }, cost, selection } = booking;
  const proceed = () => navigate(checkoutUrl('offer', item.slug, selection));
  const action = stay ? 'Đặt phòng' : 'Đặt tour';
  const facts = stay ? [
    ['bed', 'Homestay', home?.name], ['pin', 'Khu vực', home?.area],
    ['calendar', 'Nhận phòng', home?.checkIn], ['calendar', 'Trả phòng', home?.checkOut],
    ['users', 'Sức chứa', maxGuests && maxGuests + ' khách'],
  ] : [
    ['calendar', 'Thời gian', item.duration], ['users', 'Số người', item.groupSize],
    ['pin', 'Điểm khởi hành', item.departure], ['car', 'Di chuyển', item.transport],
  ];

  const total = !cost.error && <div className="od-total" aria-live="polite">
    <span>{cost.factors} × {money(item.price)} =</span><strong>{money(cost.total)}</strong>
  </div>;

  return <>
    <div className="od-booking">
      <div className="od-discount"><Icon name="ticket" size={40} /><div><strong>Giảm {item.discountPercent}%</strong>
        <p>Ưu đãi có hạn đến <time dateTime={item.validTo}>{displayDate(item.validTo)}</time></p>
      </div></div>
      <OfferPrice item={item} />
      <dl>{facts.filter(([, , value]) => value).map(([icon, label, value]) => <div key={label}>
        <dt><Icon name={icon} size={22} />{label}</dt><dd>{value}</dd>
      </div>)}</dl>
      <BookingFields booking={booking} />{total}
      <button className="green od-book" disabled={!!cost.error} onClick={proceed}><Icon name="calendar" />{action}</button>
      <button className="od-save" aria-pressed={saved} onClick={() => toggle?.(item)}><Icon name="heart" />{saved ? 'Đã lưu' : 'Lưu ưu đãi'}</button>
    </div>
    <div className="od-mobile-book"><span><strong>{money(item.price)}</strong> / {item.priceUnit}</span>
      <button className="green" disabled={!!cost.error} onClick={proceed}>{action}</button></div>
  </>;
}
