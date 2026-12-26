import { CatalogBanner } from '../components/ScenicBanner';
import { slides } from '../components/heroSlides';
import useReveal from '../hooks/useReveal';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { experienceApi, loadHomes, tourApi } from '../api/client';
import useResource from '../api/useResource';
import ExperienceCard, { experienceCategories } from '../components/ExperienceCard';
import Icon from '../components/Icon';

const activitySlides = [slides[2], slides[4], slides[1]];
const market = { image: '/images/places/anh-cho-phien-dong-van.webp' };
const mountainPass = { image: '/images/places/anh-deo-ma-pi-leng.webp' };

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
  const label = tours ? 'Tour' : 'Trải nghiệm';
  return <main className="experience-guide">
    <CatalogBanner label={label} title={label} photos={activitySlides} postcard={tours ? mountainPass : market}>
      {tours ? 'Chọn hành trình theo điểm đến và thời gian.' : 'Đi chợ phiên, chèo thuyền và khám phá ẩm thực.'}
    </CatalogBanner>
    <div className="guide-search">
      <form role="search" onSubmit={event => { event.preventDefault(); filter(q.trim(), category, tours); }}>
        <Icon name="search" />
        <input type="search" value={q} aria-label={tours ? 'Tìm tour' : 'Tìm trải nghiệm'}
          placeholder={tours ? 'Tìm tour Hà Giang…' : 'Tìm trải nghiệm…'}
          onChange={event => filter(event.target.value, category, tours, !featured && !!q)} />
        <button className="dd-button">Tìm kiếm</button>
      </form>
    </div>
    <div className="places experiences">
      <div className="place-categories exp-categories" role="group" aria-label="Loại trải nghiệm">
        {Object.entries(experienceCategories).map(([id, [name, icon]]) => <button key={id}
          aria-pressed={category === id} onClick={() => filter(q, id, false)}><Icon name={icon} size={25} />{name}</button>)}
      </div>
      {featured ? <><Collection {...shared} /><Collection {...shared} tour /></> : <Collection {...shared} tour={tours} />}
    </div>
  </main>;
}
