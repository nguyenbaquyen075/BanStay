import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { homestayApi } from '../api/client';
import useResource from '../api/useResource';
import Hero from '../components/Hero';
import Filters, { emptyFilters } from '../components/Filters';
import StayCard from '../components/StayCard';
import StayMap from '../components/StayMap';
import Icon from '../components/Icon';
import Dialog from '../components/Dialog';

export default function Home({ saved, toggle }) {
  const [params, setParams] = useSearchParams();
  const preset = params.get('area') || '';
  const [filters, setFilters] = useState(emptyFilters);
  const selected = { ...filters, areas: preset ? preset.split(',') : [] };
  const [search, setSearch] = useState({ guests: '2' });
  const [sort, setSort] = useState('');
  const [page, setPage] = useState(1);
  const [compact, setCompact] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const areas = useResource(homestayApi.areas);
  const load = useCallback(
    (signal) =>
      homestayApi.list(
        {
          ...search,
          area: preset || undefined,
          minRating: filters.scores.length
            ? Math.min(...filters.scores)
            : undefined,
          amenities: filters.amenities.join(',') || undefined,
          sort: sort || undefined,
          page,
          limit: 3,
        },
        signal,
      ),
    [search, preset, filters, sort, page],
  );
  const result = useResource(load);
  useEffect(() => setPage(1), [preset]);
  function update(f) {
    setFilters(f);
    setParams(f.areas.length ? { area: f.areas.join(',') } : {}, {
      replace: true,
      preventScrollReset: true,
    });
    setPage(1);
  }
  function submit({ destination, guests, checkIn, checkOut }) {
    update({ ...selected, areas: destination ? [destination] : [] });
    setSearch({
      guests,
      checkIn: checkIn || undefined,
      checkOut: checkOut || undefined,
    });
    document.getElementById('ket-qua')?.scrollIntoView({ block: 'nearest' });
  }
  const filterBox = (
    <Filters areas={areas.data || []} filters={selected} update={update} />
  );
  const total = result.data?.pagination.total;
  return (
    <>
      <Hero areas={areas.data || []} onSearch={submit} />
      <main className="workspace" id="ket-qua">
        <aside className="sidebar">{filterBox}</aside>
        <section className="results">
          <header className="result-head">
            <h2>
              {total === undefined
                ? 'Homestay tại Hà Giang'
                : `Có ${total} homestay tại Hà Giang`}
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
                  setSort(e.target.value);
                  setPage(1);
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
              <button disabled={page === 1} onClick={() => setPage(page - 1)}>
                ← Trước
              </button>
              <span>
                {page} / {Math.ceil(total / 3)}
              </span>
              <button
                disabled={page * 3 >= total}
                onClick={() => setPage(page + 1)}
              >
                Sau →
              </button>
            </nav>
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
