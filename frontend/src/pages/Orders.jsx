import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Dialog from '../components/Dialog';
import Icon from '../components/Icon';
import { Cost, DemoWarning, Hotline, Product, Steps } from '../components/BookingSummary';
import { displayDate } from '../lib/booking';
import { cancelOrder, pending, readOrders } from '../lib/orders';
import usePageTitle from '../hooks/usePageTitle';

function useOrders() {
  const [orders, setOrders] = useState(readOrders);
  useEffect(() => {
    const refresh = () => setOrders(readOrders());
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);
  return [orders, setOrders];
}

function OrderSummary({ order }) {
  return <>
    <div className="bk-row"><strong>{order.code}</strong><span className="bk-status">{order.status}</span></div>
    <Product title={order.title} image={order.image} />
    <p>{order.checkOut ? 'Lưu trú' : 'Khởi hành'} · {displayDate(order.checkIn)}
      {order.checkOut && ' – ' + displayDate(order.checkOut)} · {order.guests} khách</p>
    <Cost cost={order} price={order.price} originalPrice={order.originalPrice} from={order.type === 'stay'} />
  </>;
}

export function Confirmation() {
  const { code } = useParams();
  const [orders] = useOrders();
  const order = orders.find(o => o.code === code);
  usePageTitle('Chi tiết đơn ' + code);
  if (!order) return <main className="bk bk-narrow"><h1>Không tìm thấy đơn trên trình duyệt này</h1>
    <Link className="green" to="/don-cua-toi">Xem đơn của tôi</Link></main>;
  const active = order.status === pending;
  return <main className="bk bk-narrow">
    <Steps current={3} />
    <section className="bk-card bk-stack">
      <div className="bk-center"><Icon name={active ? 'check' : 'x'} size={36} />
        <h1>{active ? 'Đã lưu đơn demo' : 'Đơn đã huỷ'}</h1></div>
      <DemoWarning /><OrderSummary order={order} />
      <p>{order.payment}</p>
      {active && <><h2>Bước tiếp theo</h2>
        <p>Khi đặt thật, chủ nhà sẽ gọi để xác nhận tình trạng còn chỗ, giá cuối và cách thanh toán. Đơn demo này sẽ không tạo cuộc gọi.</p>
        <Hotline phone={order.hotline} /></>}
      <Link className="green" to="/don-cua-toi">Xem đơn của tôi</Link>
    </section>
  </main>;
}

export default function Orders() {
  const [orders, setOrders] = useOrders();
  const [selected, select] = useState('');
  const [failed, setFailed] = useState(false);
  function cancel() {
    setFailed(!cancelOrder(selected));
    setOrders(readOrders());
    select('');
  }
  return <main className="bk bk-narrow">
    <h1>Đơn của tôi</h1><DemoWarning />
    {failed && <p role="alert" className="bk-error">Không thể huỷ đơn. Vui lòng kiểm tra bộ nhớ trình duyệt và thử lại.</p>}
    {!orders.length && <section className="bk-card bk-stack bk-center">
      <Icon name="document" size={40} /><h2>Bạn chưa có đơn nào</h2>
      <p>Chọn homestay cho chuyến đi Hà Giang của bạn.</p>
      <Link className="green" to="/homestay">Tìm homestay</Link>
    </section>}
    {orders.map(order => <article className="bk-card bk-stack" key={order.code}>
      <OrderSummary order={order} />
      <div className="bk-row"><Link className="bk-secondary" to={'/dat-cho/' + order.code}>Xem chi tiết</Link>
        {order.status === pending && <button className="bk-cancel" onClick={() => select(order.code)}>Huỷ đơn</button>}</div>
    </article>)}
    {selected && <Dialog title="Huỷ đơn?" close={() => select('')}>
      <p>Bạn muốn huỷ đơn {selected} trên trình duyệt này?</p>
      <div className="bk-row"><button className="green" onClick={() => select('')}>Giữ đơn</button>
        <button className="bk-cancel" onClick={cancel}>Xác nhận huỷ</button></div>
    </Dialog>}
  </main>;
}
