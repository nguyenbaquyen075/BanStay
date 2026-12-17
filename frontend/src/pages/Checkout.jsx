import { useCallback, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { homestayApi, offerApi } from '../api/client';
import useResource from '../api/useResource';
import BookingFields, { useBooking } from '../components/BookingFields';
import { Cost, DemoWarning, Product, Steps } from '../components/BookingSummary';
import Icon from '../components/Icon';
import { bookingRules, guestErrors, quote } from '../lib/booking';
import { createOrder } from '../lib/orders';

const methods = [
  ['bed', 'Thanh toán tại homestay'],
  ['document', 'Chuyển khoản sau khi chủ nhà xác nhận', 'Chủ nhà sẽ gửi thông tin chuyển khoản sau khi xác nhận.'],
  ['ticket', 'Thẻ / ví điện tử', 'Sắp có'],
];
const fields = [
  ['name', 'Họ tên', 'text', 'name'],
  ['phone', 'Số điện thoại', 'tel', 'tel'],
  ['email', 'Email', 'email', 'email'],
];

function CheckoutForm({ item, type, params }) {
  const navigate = useNavigate();
  const booking = useBooking(item, type, params);
  const [guest, setGuest] = useState({ name: '', phone: '', email: '', note: '', agree: false });
  const [method, setMethod] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [failure, setFailure] = useState('');
  const errors = guestErrors(guest);
  const title = item.title || item.name;
  const cancellation = item.cancellation || item.homestay?.cancellation;
  const ready = !errors.name && !errors.phone && !errors.email;
  function submit(event) {
    event.preventDefault();
    setSubmitted(true);
    setFailure('');
    const firstError = Object.keys(errors)[0];
    if (firstError) {
      event.currentTarget.elements.namedItem(firstError).focus();
      return;
    }
    const cost = quote(item, bookingRules(item, type), booking.selection);
    if (cost.error) {
      booking.set({ ...booking.selection });
      return;
    }
    const code = createOrder({ type, slug: item.slug, title, image: item.image, hotline: item.homestay?.hotline || item.hotline || '',
      price: item.price, originalPrice: item.originalPrice, ...booking.selection, ...cost, guest, payment: methods[method][1] });
    if (code) navigate('/dat-cho/' + code, { replace: true });
    else setFailure('Không lưu được đơn. Hãy kiểm tra quyền lưu trữ và dung lượng trình duyệt rồi thử lại.');
  }

  return <main className="bk">
    <h1>Đặt chỗ</h1><DemoWarning /><Steps current={ready ? 2 : 1} />
    <form className="bk-layout" noValidate onSubmit={submit}>
      <aside className="bk-card bk-stack bk-sticky bk-summary" aria-label="Tóm tắt đơn">
        <h2>Tóm tắt đơn</h2><Product title={title} image={item.image} />
        <BookingFields booking={booking} />
        <Cost price={item.price} originalPrice={item.originalPrice} cost={booking.cost} from={type === 'stay'} />
      </aside>
      <div className="bk-stack bk-form">
        <section className="bk-card bk-stack"><h2>Thông tin khách</h2>
          {fields.map(([key, label, inputType, autocomplete]) => {
            const invalid = submitted && errors[key];
            return <label className="bk-field" key={key}>{label}{key === 'email' ? ' (tuỳ chọn)' : ' *'}
              <input name={key} autoComplete={autocomplete} type={inputType} required={key !== 'email'} value={guest[key]}
                aria-invalid={!!invalid} aria-describedby={invalid ? key + '-error' : undefined}
                onChange={e => setGuest({ ...guest, [key]: e.target.value })} />
              {invalid && <span className="bk-error" id={key + '-error'}>{invalid}</span>}
            </label>;
          })}
          <label className="bk-field">Ghi chú / yêu cầu đặc biệt
            <textarea rows={3} value={guest.note} onChange={e => setGuest({ ...guest, note: e.target.value })} />
          </label>
        </section>
        <section className="bk-card bk-stack" aria-labelledby="payment-title">
          <h2 id="payment-title">Phương thức thanh toán</h2>
          <div className="bk-stack" role="radiogroup" aria-labelledby="payment-title">
            {methods.map(([icon, label, note], i) => <label className="bk-method" key={label}>
              <input type="radio" name="method" disabled={i === 2} checked={method === i} onChange={() => setMethod(i)} />
              <Icon name={icon} /><span>{label}{note && <small>{note}</small>}</span>
            </label>)}
          </div>
          <details><summary>Điều khoản và chính sách huỷ</summary>
            <p>Bạn có thể huỷ đơn demo trong mục Đơn của tôi. Đơn demo không giữ chỗ.</p>
            {item.policies?.map(text => <p key={text}>{text}</p>)}
            <p>{cancellation || 'Chưa có thông tin về chính sách huỷ thực tế. Vui lòng hỏi chủ nhà trước khi đặt thật.'}</p>
          </details>
          <label className="bk-agree"><input type="checkbox" name="agree" checked={guest.agree} required
            aria-invalid={submitted && !guest.agree} aria-describedby={submitted && errors.agree ? 'agree-error' : undefined}
            onChange={e => setGuest({ ...guest, agree: e.target.checked })} />Tôi đồng ý với điều khoản và chính sách huỷ *</label>
          {submitted && errors.agree && <p id="agree-error" className="bk-error">{errors.agree}</p>}
          <DemoWarning />
          {(booking.cost.error || failure) && <p className="bk-error" role="alert">{booking.cost.error || failure}</p>}
          <button type="submit" className="green" disabled={!!booking.cost.error}>Xác nhận đặt chỗ</button>
        </section>
      </div>
    </form>
  </main>;
}

export default function Checkout() {
  const [params] = useSearchParams();
  const type = params.get('type');
  const slug = params.get('slug');
  const api = type === 'stay' ? homestayApi : type === 'offer' ? offerApi : null;
  const load = useCallback(signal => api && /^[a-z0-9-]+$/.test(slug || '') ? api.detail(slug, signal) : Promise.resolve(null), [api, slug]);
  const { data, loading, error, retry } = useResource(load);
  if (loading) return <main className="bk" role="status">Đang tải thông tin đặt chỗ…</main>;
  if (!data) return <main className="bk"><h1>Không tìm thấy lựa chọn đặt chỗ</h1>
    {error && error.response?.status !== 404 && <button onClick={retry}>Thử lại</button>}
    <Link className="green" to="/homestay">Tìm homestay</Link></main>;
  return <CheckoutForm key={params.toString()} params={params} item={data} type={type} />;
}
