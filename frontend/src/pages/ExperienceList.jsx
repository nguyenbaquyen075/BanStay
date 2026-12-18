import ScenicBanner from '../components/ScenicBanner';
import useReveal from '../hooks/useReveal';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { experienceApi, loadHomes, tourApi } from '../api/client';
import useResource from '../api/useResource';
import ExperienceCard, { experienceCategories } from '../components/ExperienceCard';
import Icon from '../components/Icon';

const favoritesKey = 'hagiang-exp-favorites';
function readFavorites() {
  try {
    const stored = JSON.parse(localStorage.getItem(favoritesKey));
    return Array.isArray(stored) ? stored : [];
  } catch { return []; }
}

function Collection({ homes, tour = false, featured, search, q, category, page, saved, toggle, changePage }) {
  const api = tour ? tourApi : experienceApi;
  const load = useCallback(signal => api.list(featured ? { featured: true, limit: 4 } :
    { q, category: tour ? undefined : category, page: /^\d+$/.test(page) && Number.isSafeInteger(+page) && +page > 0 ? page : 1, limit: 8 }, signal), [api, featured, q, tour, category, page]);
  const { data, loading, error, retry } = useResource(load);
  const reveal = useReveal('header h2, .place-card', data);
  const meta = data?.meta;
  const label = tour ? 'tour' : 'trải nghiệm';
  useEffect(() => {
    if (!featured && meta && String(page) !== String(meta.page)) changePage(meta.page, true);
  }, [featured, meta, page, changePage]);

  return <section className="exp-section" ref={reveal}>
    <header>
      <h2><Icon name={tour ? 'mountain' : 'star'} size={30} />
        {featured ? (tour ? 'Tour trải nghiệm nổi bật' : 'Trải nghiệm nổi bật') : (tour ? 'Tất cả tour' : 'Danh sách trải nghiệm')}
      </h2>
      {featured ? <Link to={'?view=' + (tour ? 'tours' : 'experiences')}>{tour ? 'Xem tất cả tour' : 'Xem tất cả'} <Icon name="arrow" size={18} /></Link>
        : <Link to="/trai-nghiem">Về mục nổi bật</Link>}
    </header>
    {loading && <p role="status">Đang tải {label}…</p>}
    {error && <p role="alert">Chưa tải được {label}. <button onClick={retry}>Thử lại</button></p>}
    {meta?.total === 0 && <p className="place-empty"><Icon name="mountain" size={32} />Không tìm thấy {label} phù hợp. <Link to={'?view=' + (tour ? 'tours' : 'experiences')}>Xóa bộ lọc</Link></p>}
    <div className="place-grid">{data?.data.map(item =>
      <ExperienceCard key={item.slug} {...{ item, tour, search, saved, toggle, homes }} />)}</div>
    {!featured && meta?.totalPages > 1 && <nav className="place-pages" aria-label="Phân trang">
      {Array.from({ length: meta.totalPages }, (_, index) => index + 1).map(number =>
        <button key={number} aria-label={'Trang ' + number} aria-current={number === meta.page ? 'page' : undefined}
          onClick={() => changePage(number)}>{number}</button>)}
    </nav>}
  </section>;
}

export default function ExperienceList() {
  const [params, setParams] = useSearchParams();
  const [saved, setSaved] = useState(readFavorites);
  useEffect(() => {
    try { localStorage.setItem(favoritesKey, JSON.stringify(saved)); } catch { /* Storage unavailable. */ }
  }, [saved]);
  function toggle(path) {
    setSaved(previous => previous.includes(path) ? previous.filter(key => key !== path) : [...previous, path]);
  }
  const search = params.toString();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const rawPage = params.get('page');
  const page = rawPage ?? '1';
  const tours = params.get('view') === 'tours';
  const stays = useResource(tours ? null : loadHomes);
  const featured = !params.has('view') && !category && !q && !rawPage;
  const changePage = useCallback((number, replace = false) => {
    const next = new URLSearchParams(search);
    next.set('page', number);
    setParams(next, { replace });
  }, [search, setParams]);
  function filter(value, selectedCategory, showTours, replace = false) {
    const next = { view: showTours ? 'tours' : 'experiences' };
    if (value) next.q = value;
    if (selectedCategory && !showTours) next.category = selectedCategory;
    setParams(next, { replace });
  }
  const shared = { homes: stays.data, search, q, category, page, saved, toggle, changePage, featured };
  return <main className="places experiences">
    <ScenicBanner slug="song-nho-que-va-hem-tu-san">
      <nav className="place-crumb" aria-label="Đường dẫn">
        <Link to="/"><Icon name="home" size={18} />Trang chủ</Link><span aria-hidden="true">›</span>
        <span aria-current="page">Trải nghiệm</span>
      </nav>
      <header className="place-intro">
        <div><h1>Trải nghiệm Hà Giang</h1>
          <p>Khám phá những hoạt động, văn hóa và cuộc sống bản địa đặc sắc tại vùng cao Hà Giang.</p></div>
        <form role="search" onSubmit={event => { event.preventDefault(); filter(q.trim(), category, tours); }}>
          <label><Icon name="search" /><input type="search" value={q} aria-label={tours ? 'Tìm tour' : 'Tìm trải nghiệm'}
            placeholder={tours ? 'Tìm tour theo tên hoặc điểm đến…' : 'Tìm trải nghiệm (ví dụ: đi bộ, văn hóa, ẩm thực…)'}
            onChange={event => filter(event.target.value, category, tours, !featured && !!q)} /></label>
          <button className="green">Tìm kiếm</button>
        </form>
      </header>
    </ScenicBanner>
    <div className="place-categories exp-categories" role="group" aria-label="Loại trải nghiệm">
      {Object.entries(experienceCategories).map(([id, [name, icon]]) => <button key={id}
        aria-pressed={category === id} onClick={() => filter(q, id, false)}><Icon name={icon} size={25} />{name}</button>)}
    </div>
    {featured ? <><Collection {...shared} /><Collection {...shared} tour /></> : <Collection {...shared} tour={tours} />}
  </main>;
}
