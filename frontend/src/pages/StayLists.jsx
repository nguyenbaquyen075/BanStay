import { useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAccount } from '../components/AccountState';
import { useSession } from '../components/Session';
import Icon from '../components/Icon';
import useResource from '../api/useResource';
import { getHomestay } from '../lib/store';
import { checkoutUrl } from '../lib/booking';
import { clearVisits, recentlyViewed } from '../lib/stayLists';
import { Empty, Person, State, Title, money } from './management/shared';

async function loadHomes(slugs, signal) {
  return Promise.all(slugs.map(async slug => {
    try { return await getHomestay(slug, signal); }
    catch (error) {
      if (error.response?.status === 404) return { slug, unavailable: true };
      throw error;
    }
  }));
}

export function RecentlyViewed({ compact = false }) {
  const { user } = useSession();
  const { notify } = useAccount();
  const userId = user?.id;
  const resource = useResource(useCallback(signal =>
    loadHomes(recentlyViewed(userId).slice(0, compact ? 3 : 12), signal), [userId, compact]));
  function clear() {
    try { clearVisits(userId); resource.retry(); }
    catch { notify('Không xoá được lịch sử xem trên trình duyệt.', true); }
  }
  const more = <Link className="link" to="/tai-khoan/da-xem">Xem tất cả</Link>;
  return <>
    {!compact && <Title action={recentlyViewed(userId).length > 0 && <button className="btn danger" onClick={clear}>Xoá lịch sử</button>}>Đã xem gần đây</Title>}
    <section className="card">
      {compact && <div className="cardhead between wrap"><h2>Đã xem gần đây</h2>{more}</div>}
      <State resource={resource}>{homes => homes.length ?
        <div className="grid g3 pad">{homes.map(h => h.unavailable ?
          <small key={h.slug}>Homestay không còn công khai.</small> :
          <Link key={h.slug} className="recent-home" to={'/homestays/' + h.slug}>
            <Person src={h.image} name={h.name} sub={h.area} />
          </Link>)}</div> :
        <Empty icon="clock">Bạn chưa xem homestay nào.</Empty>}
      </State>
    </section>
  </>;
}

export function CompareBar() {
  const { compared, compare } = useAccount();
  const { pathname } = useLocation();
  if (!compared.length || !/^\/(homestay\/?|homestays\/[^/]+\/?)?$/.test(pathname)) return null;
  return <div className="compare-bar">
    <span aria-live="polite">Đã chọn {compared.length}/3</span>
    <Link className="bk-secondary" to="/so-sanh">So sánh</Link>
    <button aria-label="Xoá danh sách so sánh" title="Xoá danh sách" onClick={() => compare()}><Icon name="x" size={18}/></button>
  </div>;
}

function CompareTable({ homes, remove }) {
  const amenities = [...new Set(homes.flatMap(h => h.amenities))];
  const rows = [
    ['Khu vực', h => h.area],
    ['Giá tham khảo / đêm', h => h.price == null ? '—' : money(h.price) + ' – ' + money(h.priceTo ?? h.price)],
    ['Sức chứa tối đa / phòng', h => h.maxGuests + ' khách'],
    ['Số loại phòng', h => h.rooms.length],
    ['Đánh giá', h => (h.rating == null ? '—' : h.rating + '/5') + ' · ' + h.reviewCount + ' đánh giá'],
  ];
  return <div className="compare-scroll" tabIndex={0} role="region" aria-label="Bảng so sánh homestay">
    <table><thead><tr><th scope="col">Homestay</th>{homes.map(h =>
      <th key={h.slug} scope="col">
        <div className="compare-photo"><img src={h.image} alt=""/>
          <button aria-label={'Bỏ ' + h.name} onClick={() => remove(h.slug)}><Icon name="x" size={18}/></button>
        </div>
        <Link to={'/homestays/' + h.slug}>{h.name}</Link>
      </th>)}</tr></thead>
      <tbody>
        {rows.map(([label, render]) => <tr key={label}><th scope="row">{label}</th>
          {homes.map(h => <td key={h.slug}>{render(h)}</td>)}</tr>)}
        <tr><th colSpan={homes.length + 1}>Tiện nghi</th></tr>
        {amenities.length ? amenities.map(item => <tr key={item}><th scope="row">{item}</th>
          {homes.map(h => <td key={h.slug}>{h.amenities.includes(item) ?
            <span className="has-feature" aria-label="Có">✓</span> : <span aria-label="Không có">—</span>}</td>)}</tr>) :
          <tr><td colSpan={homes.length + 1}>Chưa có thông tin tiện nghi.</td></tr>}
        <tr><th scope="row">Lựa chọn</th>{homes.map(h => <td key={h.slug}><div className="bk-stack">
          <Link className="bk-secondary" to={'/homestays/' + h.slug}>Xem chi tiết</Link>
          {h.paused || !h.rooms.length ? <small>Tạm ngừng nhận yêu cầu</small> :
            <Link className="green" to={checkoutUrl(h.slug)}>Gửi yêu cầu</Link>}
        </div></td>)}</tr>
      </tbody>
    </table>
  </div>;
}

export function ComparePage() {
  const { compared, compare } = useAccount();
  const resource = useResource(useCallback(signal => loadHomes(compared, signal), [compared]));
  return <main className="bk compare-page">
    <div className="bk-row"><h1>So sánh homestay</h1>
      <Link className="bk-secondary" to="/homestay">{compared.length < 3 ? 'Chọn thêm homestay' : 'Về danh sách'}</Link>
    </div>
    {resource.loading && <p role="status">Đang tải thông tin homestay…</p>}
    {resource.error && <p role="alert">{resource.error.message} <button className="bk-secondary" onClick={resource.retry}>Thử lại</button></p>}
    {!compared.length && <p>Chưa chọn homestay nào. Bạn có thể so sánh tối đa 3 homestay.</p>}
    {resource.data?.filter(h => h.unavailable).map(h => <p key={h.slug} role="status">
      Homestay “{h.slug}” không còn công khai. <button className="bk-secondary" onClick={() => compare(h.slug)}>Bỏ chọn</button>
    </p>)}
    {resource.data?.some(h => !h.unavailable) && <CompareTable homes={resource.data.filter(h => !h.unavailable)} remove={compare}/>}
  </main>;
}
