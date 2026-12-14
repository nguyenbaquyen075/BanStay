import { useCallback, useMemo, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { homestayApi } from '../api/client.js';
import useResource from '../api/useResource.js';
import HomestayCard from '../components/HomestayCard.jsx';
import SearchBar from '../components/SearchBar.jsx';
import Icon from '../components/Icon.jsx';
import { RouteMap, Timeline } from '../components/RouteStops.jsx';
import HeroFx from '../components/HeroFx.jsx';
import ResultFilters from '../components/ResultFilters.jsx';

const defaults = { stop: 'dong-van', checkIn: '2026-12-20', checkOut: '2026-12-22', guests: 4 };
const sorts = ['price_asc', 'price_desc', 'rating'];

export default function Home() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const searchDialog = useRef(null);
  const search = useMemo(() => ({
    stop: params.get('stop') || defaults.stop,
    checkIn: params.get('checkIn') || defaults.checkIn,
    checkOut: params.get('checkOut') || defaults.checkOut,
    guests: Number(params.get('guests')) || defaults.guests,
  }), [params]);
  const price = params.get('price') !== 'all';
  const amenitiesParam = params.get('amenities') || '';
  const selectedSort = params.get('sort');
  const sort = sorts.includes(selectedSort) ? selectedSort : '';
  const { stop, checkIn, checkOut, guests } = search;

  const loadStops = useCallback((signal) => homestayApi.stops(guests, signal), [guests]);
  const loadHomes = useCallback((signal) => homestayApi.list({
    stop, checkIn, checkOut, guests, sort: sort || undefined,
    minPrice: price ? 400000 : undefined,
    maxPrice: price ? 700000 : undefined,
    amenities: amenitiesParam || undefined,
  }, signal), [stop, checkIn, checkOut, guests, sort, price, amenitiesParam]);
  const stopData = useResource(loadStops);
  const results = useResource(loadHomes);
  const stops = stopData.data ?? (stopData.loading ? stopData.previousData : undefined) ?? [];
  const active = stops.find((item) => item.slug === stop) ?? results.data?.data[0]?.stop;
  const stopName = active?.name ?? (stop === defaults.stop ? 'Đồng Văn' : 'điểm đã chọn');
  const selectStop = (slug) => {
    if (slug !== stop) update({ stop: slug });
  };

  function update(values) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      for (const [name, value] of Object.entries(values)) {
        if (name === 'price') {
          if (value) next.delete(name);
          else next.set(name, 'all');
        } else if (name === 'amenities') {
          if (value.length) next.set(name, value.join(','));
          else next.delete(name);
        } else if (value === defaults[name] || (name === 'sort' && !value)) {
          next.delete(name);
        } else {
          next.set(name, value);
        }
      }
      return next;
    }, { preventScrollReset: true });
  }

  return (
    <div className="home-page">
      <HeroFx />
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__inner">
          <h1 id="hero-title"><span className="desktop-title">Ngủ lại giữa<br />cao nguyên đá</span><span className="mobile-title">{results.data ? results.data.pagination.total + ' nhà' : 'Nhà'} ở {stopName}</span></h1>
          <p>Nhà người Mông, người Dao dọc cung đường Hà Giang.</p>
        </div>
        <button type="button" className="mobile-summary" onClick={() => searchDialog.current.showModal()}>
          <Icon name="calendar" /> {checkIn.slice(8)}{checkIn.slice(0, 7) !== checkOut.slice(0, 7) && '/' + checkIn.slice(5, 7)} – {checkOut.slice(8)}/{checkOut.slice(5, 7)} · {guests} khách
        </button>
        <dialog ref={searchDialog} className="mobile-search-dialog" aria-label="Tìm chỗ ở">
          <button className="dialog-close" onClick={() => searchDialog.current.close()}>Đóng</button>
          <SearchBar key={[stop, checkIn, checkOut, guests].join('/')} search={search} stops={stops} onSearch={(values) => { update(values); searchDialog.current.close(); }} />
        </dialog>
        <SearchBar key={[stop, checkIn, checkOut, guests].join('/')} search={search} stops={stops} onSearch={update} />
      </section>

      <div className="home-content">
        <div className="timeline-wrap" aria-busy={stopData.loading}>
          {stops.length > 0 && <Timeline stops={stops} active={stop} onSelect={selectStop} />}
          {stopData.loading && !stops.length && <p className="timeline__status" role="status">Đang tải các điểm dừng…</p>}
          {stopData.error && <p className="timeline__status" role="alert">
            Chưa tải được các điểm dừng. <button className="text-button" onClick={stopData.retry}>Thử lại</button>
          </p>}
        </div>
        <div className="results-layout">
          <section className="results" aria-labelledby="results-title" aria-busy={results.loading}>
            <div className="results__head">
              <div>
                <h2 id="results-title">{results.data ? `${results.data.pagination.total} nhà ở ${stopName}` : `Nhà ở ${stopName}`}</h2>
              </div>
              <ResultFilters price={price} amenities={amenitiesParam.split(',').filter(Boolean)} sort={sort} onChange={update} />
            </div>
            <p className="results__announcement" role="status">
              {results.loading ? 'Đang tìm nhà còn phòng…' : results.data ? `${results.data.pagination.total} nhà phù hợp.` : ''}
            </p>
            {results.error && <p className="results__status" role="alert">
              {results.error.response?.data?.message || 'Chưa tải được danh sách nhà.'}{' '}
              {results.error.response?.status !== 400 && <button className="text-button" onClick={results.retry}>Thử lại</button>}
            </p>}
            {results.data?.data.length === 0 && (
              <p className="results__status">Chưa tìm thấy chỗ ở phù hợp. Hãy đổi điểm dừng hoặc số khách.{' '}
                {(price || amenitiesParam) && <button className="text-button" onClick={() => update({ price: false, amenities: [] })}>Bỏ bộ lọc</button>}</p>
            )}
            <div className="result-list">
              {results.loading && [0, 1, 2].map((row) => (
                <div className="home-row home-row--loading" aria-hidden="true" key={row}>
                  <div className="home-image" />
                  <div className="home-row__description"><span /><span /><span /></div>
                </div>
              ))}
              {results.data?.data.map((home) => (
                <HomestayCard key={home.id} homestay={home} returnTo={`/${location.search}`} />
              ))}
            </div>
          </section>
          <RouteMap stops={stops} active={stop} onSelect={selectStop} />
        </div>
      </div>
    </div>
  );
}
