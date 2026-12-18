import { formatPrice } from '../api/client';
import { displayDate } from '../lib/booking';
import Icon from './Icon';
import { isStatic } from '../lib/store';

export function ConfirmationNote({ home }) {
  if (home.paused) return 'Homestay đang tạm ngừng nhận yêu cầu đặt chỗ.';
  return home.instantBook ? 'Yêu cầu sẽ được xác nhận ngay nếu còn phòng.' : 'Chủ nhà sẽ phản hồi yêu cầu của bạn.';
}

export function DemoWarning() {
  return <p className="bk-warning"><Icon name="info" size={20} />Bản demo – dữ liệu giả lập. {isStatic ? 'Yêu cầu chỉ lưu trên trình duyệt này, không giữ chỗ thực tế.' : 'Yêu cầu được lưu trên máy chủ thử nghiệm, không giữ chỗ thực tế.'}</p>;
}

export function Product({ title, image }) {
  return <div className="bk-product">{image && <img src={image} alt="" />}<strong>{title}</strong></div>;
}

export function Cost({ price, cost, rooms = 1 }) {
  if (cost.error) return null;
  return <div className="bk-cost" aria-live="polite">
    <p>{cost.nights} đêm × {rooms} phòng × <b>{formatPrice(price)}</b></p>
    <div><b>Giá tham khảo</b><strong>{formatPrice(cost.total)}</strong></div>
  </div>;
}

export function StayDates({ stay }) {
  return <p>{displayDate(stay.checkIn)} – {displayDate(stay.checkOut)} · {stay.nights} đêm · {stay.rooms || 1} phòng · {stay.guests} khách</p>;
}

export function Steps({ current }) {
  return <ol className="bk-steps" aria-label="Tiến trình gửi yêu cầu">
    {['Thông tin khách', 'Xem lại', 'Đã gửi'].map((title, i) =>
      <li key={title} aria-current={current === i + 1 ? 'step' : undefined} className={current > i ? 'bk-active' : ''}>
        <b>{i + 1}</b>{title}</li>)}
  </ol>;
}
