import { formatPrice } from '../api/client';
import Icon from './Icon';

export function DemoWarning() {
  return <p className="bk-warning"><Icon name="info" size={20} />Bản demo — đơn chỉ lưu trên trình duyệt này, chưa gửi tới chủ nhà và không thu tiền.</p>;
}

export function Hotline({ phone }) {
  return phone && <a className="bk-secondary" href={'tel:' + phone.replace(/[^+0-9]/g, '')}>
    <Icon name="headset" size={18} />Gọi {phone}</a>;
}

export function Product({ title, image }) {
  return <div className="bk-product"><img src={image} alt="" /><strong>{title}</strong></div>;
}

export function Cost({ price, originalPrice, cost, from }) {
  if (cost.error) return null;
  return <div className="bk-cost" aria-live="polite">
    <p>{cost.factors} × {from && 'giá từ '}{originalPrice && <del>{formatPrice(originalPrice)}</del>} <b>{formatPrice(price)}</b></p>
    {cost.discount > 0 && <p className="bk-saving">Đã giảm {formatPrice(cost.discount)}</p>}
    <div><b>Tổng tạm tính</b><strong>{formatPrice(cost.total)}</strong></div>
    {from && <small>Giá cuối do chủ nhà xác nhận.</small>}
  </div>;
}

export function Steps({ current }) {
  return <ol className="bk-steps" aria-label="Tiến trình đặt chỗ">
    {['Thông tin', 'Thanh toán', 'Xác nhận'].map((title, i) =>
      <li key={title} aria-current={current === i + 1 ? 'step' : undefined} className={current > i ? 'bk-active' : ''}>
        <b>{i + 1}</b>{title}</li>)}
  </ol>;
}
