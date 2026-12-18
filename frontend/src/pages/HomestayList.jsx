import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { homesAround, located, RADIUS_KM } from '../lib/proximity';
import { experienceApi, formatNumber, homestayApi, loadDestinations, loadHomes } from '../api/client';
import { displayDate, searchError } from '../lib/booking';
import useResource from '../api/useResource';
import Hero from '../components/Hero';
import Filters from '../components/Filters';
import StayCard from '../components/StayCard';
import StayMap from '../components/StayMap';
import Icon from '../components/Icon';
import Dialog from '../components/Dialog';
import { useSession } from '../components/Session';
import useReveal from '../hooks/useReveal';

const pageSize = 6;
const emptyHomes = [];

async function filteredHomes(filters, signal) {
  const values = Object.fromEntries(new URLSearchParams(filters));
  if (searchError(values)) return [];
  const { area, amenities, instantBook, minPrice, maxPrice, guests, checkIn, checkOut, sort } = values;
  return loadHomes(signal, { area, amenities, instantBook, minPrice, maxPrice, guests, checkIn, checkOut, sort });
}

const sidebarKey = 'banstay.filters.open';
const compactQuery = '(max-width: 1000px)';

function useFilterPanel() {
  const [compact, setCompact] = useState(() => window.matchMedia(compactQuery).matches);
  const [sidebar, setSidebar] = useState(() => {
    try { return localStorage.getItem(sidebarKey) !== 'false'; }
    catch { return true; }
  });
  const [drawer, setDrawer] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(compactQuery);
    function resize() {
      setCompact(media.matches);
      setDrawer(false);
    }
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  function setOpen(value) {
    if (compact) return setDrawer(value);
    setSidebar(value);
    try { localStorage.setItem(sidebarKey, String(value)); }
    catch { /* Vẫn cho phép bật/tắt khi trình duyệt chặn lưu trữ. */ }
  }
  return { compact, open: compact ? drawer : sidebar, setOpen };
}

export default function HomestayList(props) {
  const places = useResource(loadDestinations);
  const stays = useResource(loadHomes);
  const areas = useResource(homestayApi.areas);
  return <StayCatalog {...props} places={places} stays={stays} areas={areas} />;
}

export function StayCatalog({ saved, toggle, places, stays, areas, isHome = false }) {
  const { user } = useSession();
  const [query] = useSearchParams();
  // Bỏ điều kiện đánh giá từ các liên kết cũ vì homestay chưa có dữ liệu này.
  const params = useMemo(() => {
    const next = new URLSearchParams(Object.fromEntries(query));
    next.delete('minRating');
    if (next.get('sort') === 'rating') next.delete('sort');
    return next;
  }, [query]);
  const { hash } = useLocation();
  const navigate = useNavigate();
  const preset = params.get('area') || '';
  const selected = {
    instantBook: params.get('instantBook') === 'true',
    areas: preset.split(',').filter(Boolean),
    amenities: (params.get('amenities') || '').split(',').filter(Boolean),
  };
  const sort = params.get('sort') || '';
  const filters = new URLSearchParams(params);
  filters.delete('page');
  filters.delete('limit');
  if (!filters.get('guests')) filters.set('guests', '2');
  const moreQuery = filters.toString();
  filters.delete('near');
  filters.delete('gan');
  const filterQuery = filters.toString();
  const invalid = searchError(Object.fromEntries(filters));
  const [picked, setPicked] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [view, setView] = useState('list');
  const [mapOpen, setMapOpen] = useState(false);
  const panel = useFilterPanel();
  const filterTrigger = useRef(null);
  const [showPlaces, setShowPlaces] = useState(true);
  const sights = useMemo(() => (places.data?.data || []).filter(located), [places.data]);
  const slug = params.get('gan') || params.get('near');
  const destination = sights.find(p => p.slug === slug);
  const loadExperience = useCallback(signal => experienceApi.detail(slug, signal), [slug]);
  const experience = useResource(slug && !places.loading && !destination && /^[a-z0-9-]+$/.test(slug)
    ? loadExperience : null);
  const place = destination || (located(experience.data) ? experience.data : null);
  // Ghim của trải nghiệm đang chọn dùng chung vòng tròn và thao tác bỏ chọn với điểm đến.
  const destinations = useMemo(() => place && !destination ? [...sights, place] : sights, [sights, place, destination]);
  const load = useCallback(signal => filteredHomes(filterQuery, signal), [filterQuery]);
  const defaultList = filterQuery === 'guests=2';
  const filtered = useResource(defaultList ? null : load);
  const result = defaultList ? stays : filtered;
  const resolvingPlace = slug && (places.loading || experience.loading);
  const placeError = experience.error && experience.error.response?.status !== 404 ? experience.error : null;
  const candidates = resolvingPlace || placeError ? emptyHomes : result.data || emptyHomes;
  const nearby = useMemo(() => place && homesAround(place, candidates), [place, candidates]);
  const total = resolvingPlace || placeError || !result.data ? undefined : nearby ? nearby.matches.length : candidates.length;
  // Giữ riêng gợi ý ngoài bán kính để không tính vào tiêu đề và phân trang.
  const ranked = nearby && (nearby.matches.length ? nearby.matches : nearby.suggestions);
  const homes = useMemo(() => ranked ? ranked.map(item => item.home) : candidates, [ranked, candidates]);
  const requestedPage = Math.trunc(Number(params.get('page'))) || 1;
  const page = Math.max(1, Math.min(requestedPage, Math.ceil(homes.length / pageSize)));
  const start = (page - 1) * pageSize;
  const shown = homes.slice(start, start + pageSize);
  const selectedSlug = shown.includes(picked) ? picked.slug : null;
  useEffect(() => {
    if (selectedSlug && !mapOpen) {
      document.getElementById('stay-' + selectedSlug)?.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedSlug, mapOpen]);
  function selectHome(home) {
    setPicked(home);
    setHovered(null);
    if (!home) return;
    const target = Math.floor(homes.indexOf(home) / pageSize) + 1;
    if (target !== page) change({ page: target === 1 ? null : target });
  }
  const heading = useReveal('h2');
  function change(values) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    navigate({ search: next.toString(), hash }, { replace: true, preventScrollReset: true });
  }
  function selectPlace(point) {
    selectHome(null);
    change({ gan: point?.slug, near: null, page: null });
    if (!mapOpen) document.getElementById('ket-qua')?.scrollIntoView();
  }
  function reset() {
    selectHome(null);
    navigate({ search: '', hash }, { replace: true });
    filterTrigger.current.focus();
  }
  function update(filters) {
    change({ area: filters.areas.join(','), amenities: filters.amenities.join(','), instantBook: filters.instantBook, page: null });
  }
  function showResults(values) {
    selectHome(null);
    change(values);
    document.getElementById('ket-qua')?.scrollIntoView();
  }
  function submit({ destination, ...fields }) {
    showResults({ area: destination, ...fields, page: null });
  }
  function closeFilters() {
    panel.setOpen(false);
    if (!panel.compact) filterTrigger.current.focus();
  }
  const filterBox = <Filters areas={areas.data || []} filters={selected} update={update} close={closeFilters} />;
  const chips = [];
  function addChip(key, label, values) {
    chips.push({ key, label, remove: () => change({ ...values, page: null }) });
  }
  for (const id of selected.areas) {
    const name = areas.data?.find(area => area.id === id)?.name;
    addChip('area-' + id, name || id, { area: selected.areas.filter(a => a !== id).join(',') });
  }
  for (const name of selected.amenities) {
    addChip('amenity-' + name, name, { amenities: selected.amenities.filter(a => a !== name).join(',') });
  }
  if (selected.instantBook) addChip('instantBook', 'Xác nhận tức thì', { instantBook: null });
  const { minPrice, maxPrice, checkIn, checkOut, guests } = Object.fromEntries(filters);
  if (minPrice || maxPrice) {
    const price = minPrice && maxPrice ? `${formatNumber(minPrice)}đ – ${formatNumber(maxPrice)}đ`
      : minPrice ? `Từ ${formatNumber(minPrice)}đ` : `Đến ${formatNumber(maxPrice)}đ`;
    addChip('price', price, { minPrice: null, maxPrice: null });
  }
  if (checkIn || checkOut) {
    const dates = checkIn && checkOut ? `${displayDate(checkIn)} – ${displayDate(checkOut)}` : 'Ngày lưu trú';
    addChip('dates', dates, { checkIn: null, checkOut: null });
  }
  if (guests !== '2') addChip('guests', guests + ' khách', { guests: null });
  if (place) chips.push({ key: 'near', label: `Trong ${RADIUS_KM} km quanh ${place.name}`, remove: () => selectPlace(null) });
  return (
    <div className={isHome ? 'stay-catalog stay-home' : 'stay-catalog'}>
      <Hero isHome={isHome} homes={stays.data} initial={Object.fromEntries(params)}
        areas={areas.data || []} onSearch={submit} />
      <main className={'workspace' + (!panel.compact && !panel.open ? ' filters-hidden' : '')} id="ket-qua">
        {!panel.compact && <aside id="stay-filters" className="sidebar" hidden={!panel.open}>{filterBox}</aside>}
        <section className="results">
          <header className="result-head" ref={isHome ? heading : null}>
            <h2 aria-live="polite">
              {total === undefined ? 'Homestay' : total + ' homestay'} tại <mark>Hà Giang</mark>
            </h2>
            <button ref={filterTrigger} className="filter-trigger" aria-expanded={panel.open} aria-controls="stay-filters"
              onClick={() => panel.setOpen(!panel.open)}>
              <Icon name="sliders" size={16} />
              Bộ lọc{chips.length > 0 && <span>{chips.length}</span>}
            </button>
            <label className="sort">
              <span>Sắp xếp:</span>
              <select
                aria-label="Sắp xếp homestay" disabled={!!place} value={place ? 'nearest' : sort}
                onChange={(e) => {
                  change({ sort: e.target.value, page: null });
                }}
              >
                {place && <option value="nearest">Gần nhất</option>}
                <option value="">Mặc định</option>
                <option value="price_asc">Giá thấp trước</option>
                <option value="price_desc">Giá cao trước</option>
              </select>
              <Icon name="chevron" size={15} />
            </label>
            <div className="switch">
              {['grid', 'list'].map((n, i) => (
                <button
                  key={n}
                  aria-label={i ? 'Danh sách' : 'Lưới'}
                  aria-pressed={view === n}
                  onClick={() => setView(n)}
                >
                  <Icon name={n} size={16} />
                </button>
              ))}
            </div>
            <button className="map-trigger" aria-label="Mở bản đồ" onClick={() => setMapOpen(true)}>
              <Icon name="map" />
            </button>
          </header>
          {chips.length > 0 && <div className="filter-chips" role="group" aria-label="Bộ lọc đang áp dụng">
            {chips.map(({ key, label, remove }) => (
              <button type="button" className="filter-chip" key={key} aria-label={'Bỏ lọc ' + label}
                onClick={({ currentTarget }) => {
                  const next = chips.length === 1 ? filterTrigger.current
                    : currentTarget.previousElementSibling || currentTarget.nextElementSibling;
                  next.focus();
                  remove();
                }}>
                {label} <Icon name="x" size={20} />
              </button>
            ))}
            <button type="button" className="filter-clear" onClick={reset}>Bỏ tất cả bộ lọc</button>
          </div>}
          {(result.loading || resolvingPlace) && <p role="status">Đang tìm homestay…</p>}
          {placeError && <p role="alert">Chưa tải được vị trí trải nghiệm. <button onClick={experience.retry}>Thử lại</button></p>}
          {(result.error || areas.error) && (
            <p role="alert">
              {(result.error || areas.error).message}{' '}
              <button
                onClick={() => {
                  areas.retry();
                  result.retry();
                }}
              >
                Thử lại
              </button>
            </p>
          )}
          {!invalid && <p className="result-note">
            {params.get('checkIn') && <>{displayDate(params.get('checkIn'))} – {displayDate(params.get('checkOut'))} · </>}
            Giá tham khảo mỗi đêm cho {filters.get('guests')} khách.
            {(user === null || user?.role === 'guest') && <> · <Link className="recent-link" to="/tai-khoan/da-xem">Đã xem gần đây</Link></>}
          </p>}
          {place && !invalid && total !== undefined && <div className="nearby-notice" role="status">
            <div>
              <strong>{total || 'Chưa có'} homestay trong {RADIUS_KM} km quanh {place.name}</strong>
              {!total && <p>{homes.length
                ? `Gợi ý ${homes.length} homestay gần nhất ngoài bán kính này`
                : 'Thử thay đổi bộ lọc để tìm thêm homestay có tọa độ.'}</p>}
            </div>
          </div>}
          <div className={'cards cards-' + view}>
            {shown.map((h, index) => (
              <StayCard
                key={h.slug}
                home={h} place={place}
                km={ranked?.[start + index].km}
                selection={{ roomId: h.roomId, guests: filters.get('guests'),
                  ...(params.get('checkIn') && { checkIn: params.get('checkIn'), checkOut: params.get('checkOut') }) }}
                selected={selectedSlug === h.slug}
                onHighlight={setHovered}
                saved={Boolean(saved[h.slug])}
                toggle={toggle}
              />
            ))}
          </div>
          {total === 0 && (!place || invalid) && <section className="bk-stack no-homes" role="status">
            <h3>{invalid || 'Không tìm thấy homestay phù hợp.'}</h3>
            {!invalid && <p>Thử đổi ngày, mở rộng khoảng giá, giảm số khách hoặc chọn thêm khu vực.</p>}
            {invalid && !chips.length && <button className="bk-secondary" onClick={reset}>Xoá bộ lọc</button>}
          </section>}
          {total > pageSize && (
            <nav className="pages" aria-label="Phân trang">
              <button disabled={page === 1} onClick={() => showResults({ page: page - 1 })}>
                ← Trước
              </button>
              <span>
                {page} / {Math.ceil(total / pageSize)}
              </span>
              <button
                disabled={page * pageSize >= total}
                onClick={() => showResults({ page: page + 1 })}
              >
                Sau →
              </button>
            </nav>
          )}
          {isHome && total > 0 && (
            <Link className="results-more" to={'/homestay?' + moreQuery + '#ket-qua'}>
              Xem thêm homestay <Icon name="arrow" size={18} />
            </Link>
          )}
        </section>
        <StayMap open={mapOpen} setOpen={setMapOpen} homes={homes} loading={result.loading || resolvingPlace}
          selected={selectedSlug} onSelect={selectHome} hovered={hovered}
          destinations={destinations} place={place} onPlace={selectPlace} matches={total}
          showPlaces={showPlaces} onTogglePlaces={() => {
            if (showPlaces && place) selectPlace(null);
            setShowPlaces(!showPlaces);
          }} placesError={places.error} retryPlaces={places.retry} />
      </main>
      {panel.compact && (
        <Dialog id="stay-filters" title="Bộ lọc" drawer showHeader={false} open={panel.open} close={closeFilters}>
          {filterBox}
          <button className="green" onClick={closeFilters}>
            Xem kết quả
          </button>
        </Dialog>
      )}
    </div>
  );
}
