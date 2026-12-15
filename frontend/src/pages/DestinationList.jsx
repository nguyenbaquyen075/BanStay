import ScenicBanner from '../components/ScenicBanner';
import useReveal from '../hooks/useReveal';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { destinationApi } from '../api/client';
import useResource from '../api/useResource';
import Icon from '../components/Icon';
import Dialog from '../components/Dialog';
import DestinationMedia, { categories, placeTypes } from '../components/DestinationMedia';

const favoritesKey = 'hagiang-dest-favorites';

function readFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(favoritesKey));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function FilterGroup({ title, options, selected, toggle }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      {options.map(({ id, name, icon, count }) => (
        <label key={id}>
          <input type="checkbox" aria-label={name} checked={selected.includes(id)} onChange={() => toggle(id)} />
          {icon && <Icon name={icon} size={19} />}
          {name}{count !== undefined && <small>({count})</small>}
        </label>
      ))}
    </fieldset>
  );
}

const typeOptions = Object.entries(placeTypes).map(([id, [name, icon]]) => ({ id, name, icon }));

export default function DestinationList() {
  const [params, setParams] = useSearchParams();
  const [drawer, setDrawer] = useState(false);
  const [saved, setSaved] = useState(readFavorites);
  const q = params.get('q') || '';
  const [draft, setDraft] = useState(q);
  useEffect(() => setDraft(q), [q]);
  useEffect(() => {
    try { localStorage.setItem(favoritesKey, JSON.stringify(saved)); } catch { /* Storage unavailable. */ }
  }, [saved]);

  const query = params.toString();
  const load = useCallback(signal => destinationApi.list({
    ...Object.fromEntries(new URLSearchParams(query)), limit: 8,
  }, signal), [query]);
  const result = useResource(load);
  const reveal = useReveal('.place-toolbar h2, .place-card', result.data);
  const meta = result.data?.meta;
  const requestedPage = params.get('page');
  useEffect(() => {
    if (meta && requestedPage && String(meta.page) !== requestedPage) {
      const next = new URLSearchParams(query);
      next.set('page', String(meta.page));
      setParams(next, { replace: true });
    }
  }, [meta, requestedPage, query, setParams]);

  function update(key, value) {
    const next = new URLSearchParams(params);
    next.delete('page');
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }
  function selected(key) {
    return (params.get(key) || '').split(',').filter(Boolean);
  }
  function toggle(key, id) {
    const values = new Set(selected(key));
    if (values.has(id)) values.delete(id);
    else values.add(id);
    update(key, [...values].join(','));
  }
  function reset() {
    setDraft('');
    setParams({});
  }
  const filters = (
    <div className="place-filters filters panel">
      <header><h2><Icon name="sliders" />Bộ lọc</h2><button onClick={reset}>Xóa tất cả</button></header>
      <FilterGroup title="Khu vực" options={meta?.areas || result.previousData?.meta.areas || []}
        selected={selected('area')} toggle={id => toggle('area', id)} />
      <FilterGroup title="Loại địa điểm" options={typeOptions}
        selected={selected('type')} toggle={id => toggle('type', id)} />
    </div>
  );
  return (
    <main className="places">
      <ScenicBanner slug="deo-ma-pi-leng">
        <nav className="place-crumb" aria-label="Đường dẫn">
          <Link to="/"><Icon name="home" size={18} /> Trang chủ</Link><span aria-hidden="true">›</span>
          <span aria-current="page">Điểm đến</span>
        </nav>
        <header className="place-intro">
          <div><h1>Điểm đến tại Hà Giang</h1>
            <p>Khám phá những địa danh hùng vĩ, bản làng yên bình và vẻ đẹp nguyên sơ của vùng cao Hà Giang.</p>
          </div>
          <form role="search" onSubmit={event => { event.preventDefault(); update('q', draft.trim()); }}>
            <label><Icon name="search" /><input type="search" value={draft} onChange={event => setDraft(event.target.value)}
              aria-label="Tìm kiếm điểm đến" placeholder="Tìm kiếm điểm đến (ví dụ: Mã Pí Lèng, Lũng Cú…)" /></label>
            <button className="green">Tìm kiếm</button>
          </form>
        </header>
      </ScenicBanner>
      <div className="place-layout" ref={reveal}>
        <aside>{filters}</aside>
        <section aria-label="Danh sách điểm đến">
          <div className="place-categories" aria-label="Danh mục" role="group">
            {Object.entries(categories).map(([id, [name, icon]]) => (
              <button key={id} aria-pressed={(params.get('category') || '') === id} onClick={() => update('category', id)}>
                <Icon name={icon} size={21} />{name}
              </button>
            ))}
          </div>
          <div className="place-toolbar">
            <h2 aria-live="polite">{meta ? `Có ${meta.total} điểm đến` : 'Điểm đến'}</h2>
            <button className="place-filter-trigger" onClick={() => setDrawer(true)}><Icon name="sliders" size={16} /> Bộ lọc</button>
            <label>Sắp xếp <select value={params.get('sort') || 'featured'} onChange={e => update('sort', e.target.value)}>
              <option value="featured">Nổi bật</option><option value="nearest">Gần TP Hà Giang</option><option value="name">Tên A–Z</option>
            </select></label>
          </div>
          {result.loading && <p role="status">Đang tải điểm đến…</p>}
          {result.error && <p role="alert">Chưa tải được điểm đến. <button onClick={result.retry}>Thử lại</button> <button onClick={reset}>Xóa bộ lọc</button></p>}
          {meta?.total === 0 && <p className="place-empty"><Icon name="mountain" size={32} />Không tìm thấy điểm đến phù hợp. <button onClick={reset}>Xóa bộ lọc</button></p>}
          <div className="place-grid">
            {result.data?.data.map(place => {
              const favorite = saved.includes(place.slug);
              return <article className="place-card" key={place.slug}>
                <div className="card-content">
                  <DestinationMedia place={place} />
                  <div className="place-copy"><h3><Link className="card-link" to={'/diem-den/' + place.slug} state={{ search: query }}>{place.name}</Link></h3>
                    <div className="place-meta"><span><Icon name="pin" size={15} />{place.area}</span><small>{categories[place.category][0]}</small></div>
                    <p>{place.summary}</p>
                  </div>
                </div>
                <button className="place-heart" aria-pressed={favorite}
                  aria-label={`${favorite ? 'Bỏ yêu thích' : 'Yêu thích'} ${place.name}`}
                  onClick={() => setSaved(previous => previous.includes(place.slug)
                    ? previous.filter(slug => slug !== place.slug) : [...previous, place.slug])}>
                  <Icon name="heart" size={22} />
                </button>
              </article>;
            })}
          </div>
          {meta?.totalPages > 1 && <nav className="place-pages" aria-label="Phân trang">
            <button disabled={meta.page === 1} aria-label="Trang trước" onClick={() => update('page', meta.page - 1)}>‹</button>
            {Array.from({ length: meta.totalPages }, (_, i) => i + 1).map(page =>
              <button key={page} aria-label={`Trang ${page}`} aria-current={page === meta.page ? 'page' : undefined}
                onClick={() => update('page', page)}>{page}</button>)}
            <button disabled={meta.page === meta.totalPages} aria-label="Trang sau" onClick={() => update('page', meta.page + 1)}>›</button>
          </nav>}
        </section>
      </div>
      {drawer && <Dialog drawer title="Bộ lọc" close={() => setDrawer(false)}>{filters}
        <button className="green" onClick={() => setDrawer(false)}>Xem kết quả</button>
      </Dialog>}
    </main>
  );
}
