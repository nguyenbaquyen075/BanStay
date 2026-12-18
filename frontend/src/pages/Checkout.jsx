import { useCallback, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { homestayApi } from '../api/client';
import useResource from '../api/useResource';
import BookingFields, { useBooking } from '../components/BookingFields';
import { ConfirmationNote, Cost, DemoWarning, Product, StayDates, Steps } from '../components/BookingSummary';
import { useSession } from '../components/Session';
import { createRequest } from '../lib/store';

const fields = [
  ['name', 'Họ tên', 'text', 'name'],
  ['phone', 'Số điện thoại', 'tel', 'tel'],
  ['email', 'Email', 'email', 'email'],
];

function CheckoutForm({ home, params }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const booking = useBooking(home, params);
  const { selection, cost, room } = booking;
  const [guest, setGuest] = useState({ name: user.name, email: user.email, phone: user.phone || '', note: '' });
  const [review, setReview] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const errors = /^0\d{9}$/.test(guest.phone) ? {} : {phone:'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0.'};
  function changeStep(value) {
    setReview(value);
    setFailure('');
    window.scrollTo(0, 0);
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    const firstError = Object.keys(errors)[0];
    if (firstError) return event.currentTarget.elements.namedItem(firstError)?.focus();
    if (booking.checking || cost.error) return changeStep(false);
    if (!review) return changeStep(true);
    setBusy(true);
    try {
      const request = await createRequest({ slug: home.slug, ...selection, guest: {...guest,note:guest.note.trim()} });
      navigate('/tai-khoan/yeu-cau/'+request.id, { replace: true, state: { sent: request.id } });
    } catch (err) { setFailure(err.message); setBusy(false); }
  }

  return <main className="bk journal account-page checkout-page">
    <h1>Gửi yêu cầu đặt chỗ</h1><DemoWarning /><Steps current={review ? 2 : 1} />
    <form className="bk-layout" noValidate onSubmit={submit}>
      <aside className="bk-card bk-stack bk-sticky" aria-label="Thông tin lưu trú">
        <h2>Thông tin lưu trú</h2><Product title={home.name} image={home.image} />
        {review ? <><b>{room.name}</b><StayDates stay={{ ...selection, ...cost }} /></> : <BookingFields booking={booking} />}
        <p><ConfirmationNote home={home} /></p>
        <Cost rooms={selection.rooms} price={room?.price} cost={cost} />
      </aside>
      <section className="bk-stack bk-form bk-card">
        <h2>{review ? 'Xem lại thông tin khách' : 'Thông tin khách'}</h2>
        {review ? <>
          <p>{guest.name}<br />{guest.phone}<br />{guest.email}</p>
          {guest.note && <p>Ghi chú · {guest.note}</p>}
          <p>Bạn có thể huỷ khi đang chờ hoặc đã được chấp nhận.</p>
          {failure && <p className="bk-error" role="alert">{failure}</p>}
          <div className="bk-row">
            <button type="button" className="bk-secondary" disabled={busy} onClick={() => changeStep(false)}>Chỉnh sửa</button>
            <button type="submit" className="green" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu đặt chỗ'}</button>
          </div>
        </> : <>
          <small>Họ tên và email lấy từ tài khoản. Số điện thoại và ghi chú sẽ được gửi cho chủ nhà.</small>
          {fields.map(([key, label, inputType, autocomplete]) => {
            const invalid = submitted && errors[key];
            return <label className="bk-field" key={key}>{label}{key === 'phone' ? ' *' : ''}
              <input name={key} autoComplete={autocomplete} type={inputType} required={key==='phone'} readOnly={key!=='phone'} value={guest[key]}
                aria-invalid={!!invalid} aria-describedby={invalid ? key + '-error' : undefined}
                onChange={e => setGuest({ ...guest, [key]: e.target.value })} />
              {invalid && <span className="bk-error" id={key + '-error'}>{invalid}</span>}
            </label>;
          })}
          <label className="bk-field">Ghi chú cho chủ nhà
            <textarea rows={3} maxLength={1000} value={guest.note} onChange={e => setGuest({ ...guest, note: e.target.value })} />
          </label>
          <button className="green" disabled={home.paused || booking.checking || !!cost.error}>Xem lại yêu cầu</button>
        </>}
      </section>
    </form>
  </main>;
}

export default function Checkout() {
  const [params] = useSearchParams();
  const slug = params.get('slug');
  const load = useCallback(signal => /^[a-z0-9-]+$/.test(slug || '')
    ? homestayApi.detail(slug, signal) : Promise.resolve(null), [slug]);
  const { data, loading, error, retry } = useResource(load);
  if (loading) return <main className="bk" role="status">Đang tải thông tin lưu trú…</main>;
  if (!data) return <main className="bk"><h1>{error?.message || 'Không tìm thấy lựa chọn đặt chỗ'}</h1>
    {error && error.response?.status !== 404 && <button onClick={retry}>Thử lại</button>}
    <Link className="green" to="/homestay">Tìm homestay</Link></main>;
  return <CheckoutForm key={params.toString()} params={params} home={data} />;
}
