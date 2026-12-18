import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { homestayApi } from '../api/client';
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

// Bản đồ bao gồm cả các trang kết quả còn lại của cùng bộ lọc.
async function loadHomes(filters, signal) {
  const values = Object.fromEntries(new URLSearchParams(filters));
  if (searchError(values)) return [];
  const { area, amenities, instantBook, minPrice, maxPrice, guests = 2, checkIn, checkOut, sort } = values;
  const params = { area, amenities, instantBook, minPrice, maxPrice, guests, checkIn, checkOut, sort, limit: 50 };
  const { data, pagination } = await homestayApi.list(params, signal);
  for (let page = 2; page <= Math.ceil(pagination.total / pagination.limit); page++) {
    const next = await homestayApi.list({ ...params, page }, signal);
    data.push(...next.data);
  }
  return data;
}
async function lowestPrice(signal) {
  const data = await loadHomes('sort=price_asc', signal);
  return { data, pagination: { total: data.length } };
}

export default function HomestayList({ saved, toggle, isHome = false }) {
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
  const filterQuery = filters.toString();
  const invalid = searchError(Object.fromEntries(filters));
  const [picked, setPicked] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [view, setView] = useState('list');
  const [mapOpen, setMapOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const areas = useResource(homestayApi.areas);
  const cheapest = useResource(lowestPrice);
  const load = useCallback(signal => loadHomes(filterQuery, signal), [filterQuery]);
  const result = useResource(load);
  const homes = result.data || emptyHomes;
  const total = result.data?.length;
  const requestedPage = Math.trunc(Number(params.get('page'))) || 1;
  const page = Math.max(1, Math.min(requestedPage, Math.ceil(homes.length / pageSize)));
  const shown = homes.slice((page - 1) * pageSize, page * pageSize);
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
  function reset() {
    selectHome(null);
    navigate({ search: '', hash }, { replace: true });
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
  const filterBox = (
    <Filters areas={areas.data || []} filters={selected} update={update} reset={reset} />
  );
  return (
    <div className={isHome ? 'stay-catalog stay-home' : 'stay-catalog'}>
      <Hero isHome={isHome} cheapest={cheapest.data} initial={Object.fromEntries(params)}
        areas={areas.data || []} onSearch={submit} />
      <main className="workspace" id="ket-qua">
        <aside className="sidebar">{filterBox}</aside>
        <section className="results">
          <header className="result-head" ref={isHome ? heading : null}>
            <h2 aria-live="polite">
              {total === undefined ? 'Homestay' : total + ' homestay'} tại <mark>Hà Giang</mark>
            </h2>
            <button className="filter-trigger" onClick={() => setDrawer(true)}>
              <Icon name="sliders" />
              Bộ lọc
            </button>
            <label className="sort">
              <span>Sắp xếp:</span>
              <select
                aria-label="Sắp xếp homestay" value={sort}
                onChange={(e) => {
                  change({ sort: e.target.value, page: null });
                }}
              >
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
          {result.loading && <p role="status">Đang tìm homestay…</p>}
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
          <div className={'cards cards-' + view}>
            {shown.map((h) => (
              <StayCard
                key={h.slug}
                home={h}
                selection={{ roomId: h.roomId, guests: filters.get('guests'),
                  ...(params.get('checkIn') && { checkIn: params.get('checkIn'), checkOut: params.get('checkOut') }) }}
                selected={selectedSlug === h.slug}
                onHighlight={setHovered}
                saved={Boolean(saved[h.slug])}
                toggle={toggle}
              />
            ))}
          </div>
          {total === 0 && <section className="bk-stack no-homes" role="status">
            <h3>{invalid || 'Không tìm thấy homestay phù hợp.'}</h3>
            {!invalid && <p>Thử đổi ngày, mở rộng khoảng giá, giảm số khách hoặc chọn thêm khu vực.</p>}
            <button className="bk-secondary" onClick={reset}>Xoá bộ lọc</button>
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
            <Link className="results-more" to={'/homestay?' + filterQuery + '#ket-qua'}>
              Xem thêm homestay <Icon name="arrow" size={18} />
            </Link>
          )}
        </section>
        <StayMap open={mapOpen} setOpen={setMapOpen} homes={homes} loading={result.loading}
          selected={selectedSlug} onSelect={selectHome} hovered={hovered} />
      </main>
      {drawer && (
        <Dialog title="Bộ lọc" drawer close={() => setDrawer(false)}>
          {filterBox}
          <button className="green" onClick={() => setDrawer(false)}>
            Xem kết quả
          </button>
        </Dialog>
      )}
    </div>
  );
}
