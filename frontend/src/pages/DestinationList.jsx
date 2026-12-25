import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { proximitySummary } from '../lib/proximity';
import { NearbyLink, NearbyStrip } from '../components/NearbyHomes';
import { loadDestinations, loadHomes } from '../api/client';
import useResource from '../api/useResource';
import { CatalogBanner } from '../components/ScenicBanner';
import DestinationMedia, { categories, placeTypes } from '../components/DestinationMedia';
import { useStoredList } from '../components/HomeHighlights';
import PhotoCredit from '../components/PhotoCredit';
import Icon from '../components/Icon';
import Dialog from '../components/Dialog';
import { DestinationMap } from '../components/StayMap';
import GuideRoute from '../components/GuideRoute';
import useReveal from '../hooks/useReveal';

const firstCount = 11;
const sortLabels = { featured: 'Nổi bật', nearest: 'Gần TP Hà Giang', name: 'Tên A–Z' };

function GuideCard({ homes, place, variant, query, saved, toggle }) {
  const summary = proximitySummary(place, homes);
  const photo = place.cardPhoto || place;
  const favorite = saved.includes(place.slug);
  const name = place.cardName || place.name;
  return <article className={'dd-card dd-' + variant} data-place={place.slug}>
    <div className="dd-card-main">
      <Link aria-label={name} to={'/diem-den/' + place.slug} state={{ search: query }}>
        <DestinationMedia place={photo} showCredit={false} />
        {variant === 'lead' && <span className="dd-badge"><Icon name="sprig" />Đáng trải nghiệm</span>}
        {variant === 'lead' && <span className="dd-arrow"><Icon name="arrow" /></span>}
      </Link>
      <div className="dd-copy">
        <h3>{name}</h3>
        {variant !== 'small' && <div className="dd-meta">
          <span><Icon name="pin" />{place.locality || place.area}</span>
          {place.rating != null && <strong><Icon name="star" />{place.rating.toFixed(1)}</strong>}
        </div>}
        <NearbyLink place={place} summary={summary} />
      </div>
      <button className="dd-heart" aria-pressed={favorite}
        aria-label={(favorite ? 'Bỏ yêu thích ' : 'Yêu thích ') + name}
        onClick={() => toggle(place.slug)}><Icon name="heart" /></button>
      <PhotoCredit photo={photo} />
    </div>
    <NearbyStrip place={place} summary={summary} />
  </article>;
}

function AreaFilter({ areas, params, update, reset }) {
  const popup = useRef(null);
  const selected = key => (params.get(key) || '').split(',').filter(Boolean);
  function toggle(key, value) {
    const values = new Set(selected(key));
    if (values.has(value)) values.delete(value);
    else values.add(value);
    update(key, [...values].join(','));
  }
  useEffect(() => {
    const outside = event => {
      if (!popup.current.contains(event.target)) popup.current.open = false;
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  const chosen = areas.filter(area => selected('area').includes(area.id));
  return <details className="dd-areas" ref={popup}
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
    onKeyDown={event => {
      if (event.key === 'Escape') {
        popup.current.open = false;
        popup.current.querySelector('summary').focus();
      }
    }}>
    <summary className="dd-control"><Icon name="pin" />
      {chosen.length === 1 ? chosen[0].name : chosen.length ? chosen.length + ' khu vực' : 'Khu vực'}
      <Icon name="chevron" /></summary>
    <div className="dd-dropdown">
      <fieldset><legend>Khu vực</legend>
        {areas.map(({ id, name }) => <label key={id}>
          <input type="checkbox" checked={selected('area').includes(id)} onChange={() => toggle('area', id)} />{name}
        </label>)}
      </fieldset>
      <fieldset><legend>Loại địa điểm</legend>
        {Object.entries(placeTypes).map(([id, [name]]) => <label key={id}>
          <input type="checkbox" checked={selected('type').includes(id)} onChange={() => toggle('type', id)} />{name}
        </label>)}
      </fieldset>
      <label>Danh mục<select value={params.get('category') || ''} onChange={e => update('category', e.target.value)}>
        {Object.entries(categories).map(([id, [name]]) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <div><button onClick={reset}>Xóa bộ lọc</button>
        <button className="dd-button" onClick={() => { popup.current.open = false; }}>Xem kết quả</button></div>
    </div>
  </details>;
}

export default function DestinationList() {
  const [params, setParams] = useSearchParams();
  const [mapOpen, setMapOpen] = useState(false);
  const [saved, toggle] = useStoredList('hagiang-dest-favorites');
  const q = params.get('q') || '';
  const [draft, setDraft] = useState(q);
  useEffect(() => setDraft(q), [q]);

  const query = params.toString();
  const sort = params.get('sort') || 'featured';
  const filters = new URLSearchParams(params);
  filters.delete('page');
  filters.delete('limit');
  const filterQuery = filters.toString();
  // Ảnh trên banner không thay đổi theo bộ lọc.
  const catalog = useResource(loadDestinations);
  const stays = useResource(loadHomes);
  const loadResults = useCallback(signal => filterQuery
    ? loadDestinations(signal, Object.fromEntries(new URLSearchParams(filterQuery)))
    : Promise.resolve(null), [filterQuery]);
  const filtered = useResource(loadResults);
  const result = filterQuery ? filtered : catalog;
  const meta = result.data?.meta;
  const places = [...(result.data?.data || [])];
  if (sort === 'featured') places.sort((a, b) => (a.guideOrder ?? firstCount + 1) - (b.guideOrder ?? firstCount + 1));
  const shown = params.get('page') > 1 ? places : places.slice(0, firstCount);
  const remaining = (meta?.total || 0) - shown.length;
  const content = useReveal('h2, .dd-card, .dd-progress', result.data, shown.length);
  function update(key, value) {
    const next = new URLSearchParams(params);
    next.delete('page');
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }
  function reset() {
    setDraft('');
    setParams({});
  }
  function card(place, variant) {
    return <GuideCard homes={stays.data} key={place.slug} {...{ place, variant, query, saved, toggle }} />;
  }

  return <main className="dd-guide">
    <CatalogBanner label="Điểm đến" title="Khám phá" flight
      postcard={catalog.data?.data.find(place => place.slug === 'lang-lo-lo-chai')}>
      Đèo cao, sông xanh và những bản làng vùng đá.
    </CatalogBanner>
    <div className="guide-search">
      <form role="search" onSubmit={event => { event.preventDefault(); update('q', draft.trim()); }}>
        <Icon name="search" />
        <input type="search" name="q" value={draft} onChange={event => setDraft(event.target.value)}
          aria-label="Tìm kiếm điểm đến" placeholder="Bạn muốn đi đâu?" />
        <button className="dd-button">Tìm kiếm</button>
      </form>
    </div>
    <div className="dd-content" ref={content}>
      <section aria-labelledby="dd-featured">
        <header className="dd-toolbar">
          <h2 id="dd-featured">Điểm đến <span>nổi bật</span></h2>
          <span aria-live="polite">{meta && meta.total + ' địa điểm'}</span>
          <div className="dd-filters">
            <AreaFilter areas={catalog.data?.meta.areas || meta?.areas || []} {...{ params, update, reset }} />
            <label className="dd-control"><Icon name="sort" />{sortLabels[sort] || 'Nổi bật'}<Icon name="chevron" />
              <select aria-label="Sắp xếp" value={sort} onChange={event => update('sort', event.target.value)}>
                {Object.entries(sortLabels).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
            </label>
          </div>
        </header>
        {result.loading && <p className="dd-status" role="status">Đang tải điểm đến…</p>}
        {result.error && <p className="dd-status" role="alert">Chưa tải được điểm đến. <button onClick={result.retry}>Thử lại</button> <button onClick={reset}>Xóa bộ lọc</button></p>}
        {meta?.total === 0 && <p className="dd-status" role="status">Không tìm thấy điểm đến phù hợp. <button onClick={reset}>Xóa bộ lọc</button></p>}
        {shown.length > 0 && <div className="dd-bento">
          {card(shown[0], 'lead')}
          {shown.slice(1, 3).map(place => card(place, 'small'))}
          <GuideRoute open={() => setMapOpen(true)} />
        </div>}
      </section>
      {shown.length > 3 && <section className="dd-explore" aria-labelledby="dd-more">
        <h2 id="dd-more">Khám <span>phá thêm</span></h2>
        <div className="dd-grid">{shown.slice(3).map(place => card(place, 'item'))}</div>
      </section>}
      {shown.length > 0 && <footer className="dd-progress">
        <p aria-live="polite">Đã hiển thị {shown.length}/{meta.total} điểm đến</p>
        <progress aria-label="Số điểm đến đã hiển thị" value={shown.length} max={meta.total} />
        {remaining > 0 && <button className="dd-button" onClick={() => update('page', '2')}>
          Xem thêm {remaining} điểm đến <Icon name="chevron" />
        </button>}
      </footer>}
    </div>
    {mapOpen && <Dialog className="dd-map-dialog" title="Bản đồ điểm đến Hà Giang" close={() => setMapOpen(false)}>
      <DestinationMap homes={stays.data} destinations={places} search={query} />
    </Dialog>}
  </main>;
}
