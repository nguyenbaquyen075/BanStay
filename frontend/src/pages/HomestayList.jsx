import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { homestayApi } from '../api/client';
import useResource from '../api/useResource';
import Hero from '../components/Hero';
import Filters from '../components/Filters';
import StayCard, { priceLabel } from '../components/StayCard';
import StayMap from '../components/StayMap';
import Icon from '../components/Icon';
import Dialog from '../components/Dialog';

const lowestPrice = signal => homestayApi.list({ sort: 'price_asc', limit: 1 }, signal);

export default function HomestayList({ saved, toggle, more }) {
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const preset = params.get('area') || '';
  const selected = {
    areas: preset.split(',').filter(Boolean),
    amenities: (params.get('amenities') || '').split(',').filter(Boolean),
    scores: params.has('minRating') ? [params.get('minRating')] : [],
  };
  const sort = params.get('sort') || '';
  const page = Number(params.get('page')) || 1;
  const [compact, setCompact] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const areas = useResource(homestayApi.areas);
  const cheapest = useResource(lowestPrice);
  const stats = [
    ['home', cheapest.data?.pagination.total, 'Homestay thật'],
    ['pin', areas.data?.length, 'Khu vực'],
    ['users', cheapest.data?.data[0] && priceLabel(cheapest.data.data[0]), 'Giá thấp nhất'],
  ].filter(([, value]) => value !== undefined);
  const load = useCallback(signal => homestayApi.list({
    ...Object.fromEntries(params), guests: params.get('guests') || '2', limit: 3,
  }, signal), [params]);
  const result = useResource(load);
  function change(values) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    navigate({ search: next.toString(), hash }, { replace: true, preventScrollReset: true });
  }
  function update(filters) {
    change({ area: filters.areas.join(','), amenities: filters.amenities.join(','),
      minRating: filters.scores.length ? Math.min(...filters.scores) : '', page: null });
  }
  function submit({ destination, guests, checkIn, checkOut }) {
    change({ area: destination, guests, checkIn, checkOut, page: null });
    document.getElementById('ket-qua')?.scrollIntoView();
  }
  const filterBox = (
    <Filters areas={areas.data || []} filters={selected} update={update} />
  );
  const total = result.data?.pagination.total;
  return (
    <>
      <Hero key={[preset, params.get('guests'), params.get('checkIn'), params.get('checkOut')].join('|')}
        stats={stats} initial={Object.fromEntries(params)} areas={areas.data || []} onSearch={submit} />
      <main className="workspace" id="ket-qua">
        <aside className="sidebar">{filterBox}</aside>
        <section className="results">
          <header className="result-head">
            <h2>
              {total === undefined
                ? 'Homestay tại Hà Giang'
                : <>Có {total} <mark>homestay</mark> tại Hà Giang</>}
            </h2>
            <button className="filter-trigger" onClick={() => setDrawer(true)}>
              <Icon name="sliders" />
              Bộ lọc
            </button>
            <label className="sort">
              Sắp xếp:{' '}
              <select
                value={sort}
                onChange={(e) => {
                  change({ sort: e.target.value, page: null });
                }}
              >
                <option value="">Được yêu thích</option>
                <option value="price_asc">Giá thấp đến cao</option>
                <option value="price_desc">Giá cao đến thấp</option>
              </select>
            </label>
            <div className="switch">
              {['grid', 'list'].map((n, i) => (
                <button
                  key={n}
                  aria-label={i ? 'Danh sách' : 'Lưới'}
                  aria-pressed={compact === Boolean(i)}
                  onClick={() => setCompact(Boolean(i))}
                >
                  <Icon name={n} size={16} />
                </button>
              ))}
            </div>
          </header>
          {result.loading && <p role="status">Đang tìm homestay…</p>}
          {(result.error || areas.error) && (
            <p role="alert">
              Chưa tải được dữ liệu homestay.{' '}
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
          <div className={'cards ' + (compact ? 'compact' : '')}>
            {result.data?.data.map((h) => (
              <StayCard
                key={h.slug}
                home={h}
                saved={Boolean(saved[h.slug])}
                toggle={toggle}
              />
            ))}
          </div>
          {total === 0 && <p>Không tìm thấy homestay phù hợp.</p>}
          {total > 3 && (
            <nav className="pages" aria-label="Phân trang">
              <button disabled={page === 1} onClick={() => change({ page: page - 1 })}>
                ← Trước
              </button>
              <span>
                {page} / {Math.ceil(total / 3)}
              </span>
              <button
                disabled={page * 3 >= total}
                onClick={() => change({ page: page + 1 })}
              >
                Sau →
              </button>
            </nav>
          )}
          {more && total > 0 && (
            <Link className="results-more" to={more}>
              Xem thêm homestay <Icon name="arrow" size={18} />
            </Link>
          )}
        </section>
        <StayMap highlight={result.data?.data.map((h) => h.slug) ?? []} />
      </main>
      {drawer && (
        <Dialog title="Bộ lọc" drawer close={() => setDrawer(false)}>
          {filterBox}
          <button className="green" onClick={() => setDrawer(false)}>
            Xem kết quả
          </button>
        </Dialog>
      )}
    </>
  );
}
