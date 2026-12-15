import ScenicBanner from '../components/ScenicBanner';
import useReveal from '../hooks/useReveal';
import { useCallback, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { offerApi } from '../api/client';
import useResource from '../api/useResource';
import OfferCard, { DemoNotice, offerTypes } from '../components/OfferCard';
import PhotoCredit from '../components/PhotoCredit';
import Icon from '../components/Icon';

const banners = [
  { type: 'combo', label: 'Combo khám phá Hà Giang', title: 'Đặt sớm – Giá tốt', text: 'Từ phố đá đến những cung đèo, khám phá vùng cao theo từng hành trình.',
    action: 'Xem ngay', image: '/images/places/deo-ma-pi-leng.webp', credit: 'Hoach Le Dinh · CC0 · Wikimedia Commons',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:M%C3%A3_P%C3%AD_L%C3%A8ng,_Vietnam.jpg' },
  { type: 'homestay', label: 'Ưu đãi homestay', title: 'Hẹn một đêm vùng cao', text: 'Tìm chốn nghỉ chân giữa núi rừng Hà Giang.',
    action: 'Khám phá ngay', image: '/images/homes/du-gia-stream-lodge-1.webp' },
];

export default function OfferList({ favorites, toggle }) {
  const [params, setParams] = useSearchParams();
  const search = params.toString();
  const q = params.get('q') || '';
  const type = params.get('type') || '';
  const sort = params.get('sort') || 'newest';
  const rawPage = params.get('page') ?? '1';
  const page = /^\d+$/.test(rawPage) && Number.isSafeInteger(+rawPage) && +rawPage > 0 ? +rawPage : 1;
  const load = useCallback(signal => offerApi.list({ q, type, sort, page, limit: 8 }, signal), [q, type, sort, page]);
  const { data, previousData, loading, error, retry } = useResource(load);
  const reveal = useReveal('.offer-banners article, .place-toolbar h2, .place-card', data);
  const meta = data?.meta;
  useEffect(() => {
    if (meta && rawPage !== String(meta.page)) {
      const next = new URLSearchParams(search);
      next.set('page', meta.page);
      setParams(next, { replace: true });
    }
  }, [meta, rawPage, search, setParams]);
  function update(key, value) {
    const next = new URLSearchParams(search);
    next.delete('page');
    if (value) next.set(key, value); else next.delete(key);
    setParams(next);
  }
  return <main className="places offers" ref={reveal}>
    <ScenicBanner slug="ruong-bac-thang-hoang-su-phi">
      <nav className="place-crumb" aria-label="Đường dẫn"><Link to="/"><Icon name="home" size={18} />Trang chủ</Link> › <span aria-current="page">Ưu đãi</span></nav>
      <header className="place-intro"><div><h1>Ưu đãi hấp dẫn</h1><p>Các chương trình khuyến mãi, combo và ưu đãi đặc biệt khi du lịch Hà Giang.</p>
        {(meta ?? previousData?.meta)?.hasDemo && <DemoNotice />}</div>
        <form role="search" key={q} onSubmit={event => { event.preventDefault(); update('q', new FormData(event.currentTarget).get('q').trim()); }}>
          <label><Icon name="search" /><input type="search" name="q" defaultValue={q} aria-label="Tìm ưu đãi" placeholder="Tìm ưu đãi (ví dụ: combo, homestay, tour...)" /></label>
          <button className="green">Tìm kiếm</button></form>
      </header>
    </ScenicBanner>
    <div className="place-categories exp-categories" role="group" aria-label="Loại ưu đãi">
      {Object.entries(offerTypes).map(([id, [label, icon]]) => <button key={id} aria-pressed={type === id} onClick={() => update('type', id)}>
        <Icon name={icon} size={25} />{label}</button>)}
    </div>
    <div className="offer-banners">{banners.map(banner => <article key={banner.type} style={{ backgroundImage: `linear-gradient(95deg, #12462ef2, #12462eaa 44%, transparent), url(${banner.image})` }}>
      <b>{banner.label}</b><h2>{banner.title}</h2><p>{banner.text}</p>
      <Link className="offer-banner-link" to={`?type=${banner.type}#uu-dai-noi-bat`}>{banner.action} <Icon name="arrow" size={18} /></Link>
      <PhotoCredit photo={banner} />
    </article>)}</div>
    <section className="exp-section" id="uu-dai-noi-bat"><header className="place-toolbar"><h2><Icon name="gift" />Ưu đãi nổi bật</h2>
      <label>Sắp xếp: <select value={sort} onChange={event => update('sort', event.target.value)}>
        <option value="newest">Mới nhất</option><option value="discount">Giảm nhiều nhất</option><option value="price-asc">Giá thấp → cao</option></select></label></header>
      {loading && <p role="status">Đang tải ưu đãi…</p>}
      {error && <p role="alert">Chưa tải được ưu đãi. <button onClick={retry}>Thử lại</button> · <Link to="/uu-dai">Xóa bộ lọc</Link></p>}
      {meta?.total === 0 && <p className="place-empty"><Icon name="mountain" size={32} />Không tìm thấy ưu đãi phù hợp. <Link to="/uu-dai">Xóa bộ lọc</Link></p>}
      <div className="place-grid">{data?.data.map(item => <OfferCard key={item.slug} item={item} search={search} saved={!!favorites[item.slug]} toggle={toggle} />)}</div>
      {meta?.totalPages > 1 && <nav className="place-pages" aria-label="Phân trang ưu đãi">
        <button aria-label="Trang trước" disabled={meta.page === 1} onClick={() => update('page', page - 1)}>‹</button>
        {Array.from({ length: meta.totalPages }, (_, index) => index + 1).map(number => <button key={number} aria-label={'Trang ' + number}
          aria-current={number === meta.page ? 'page' : undefined} onClick={() => update('page', number)}>{number}</button>)}
        <button aria-label="Trang sau" disabled={meta.page === meta.totalPages} onClick={() => update('page', page + 1)}>›</button></nav>}
    </section>
  </main>;
}
