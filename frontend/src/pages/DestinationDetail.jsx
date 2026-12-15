import { useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { destinationApi, homestayApi } from '../api/client';
import useResource from '../api/useResource';
import DestinationMedia, { placeTypes } from '../components/DestinationMedia';
import Icon from '../components/Icon';

async function loadHomes(signal) {
  const first = await homestayApi.list({ limit: 50 }, signal);
  const pages = Math.ceil(first.pagination.total / first.pagination.limit);
  const remaining = await Promise.all(Array.from({ length: pages - 1 }, (_, index) =>
    homestayApi.list({ limit: first.pagination.limit, page: index + 2 }, signal)));
  return first.data.concat(...remaining.map(page => page.data));
}

function distanceKm(place, stay) {
  const rad = Math.PI / 180;
  const a = Math.sin((stay.lat - place.lat) * rad / 2) ** 2 +
    Math.cos(place.lat * rad) * Math.cos(stay.lat * rad) * Math.sin((stay.lng - place.lng) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

function NearbyHomes({ place }) {
  const { data, error, retry, loading } = useResource(loadHomes);
  const nearby = data?.filter(home => Number.isFinite(home.lat) && Number.isFinite(home.lng))
    .map(home => ({ home, km: distanceKm(place, home) })).sort((a, b) => a.km - b.km).slice(0, 3);
  return <section className="place-nearby"><h2>Homestay gần đây</h2>
    {loading && <p role="status">Đang tìm homestay…</p>}
    {error && <p role="alert">Chưa tải được homestay. <button onClick={retry}>Thử lại</button></p>}
    {nearby?.length === 0 && <p>Chưa có homestay có tọa độ.</p>}
    <div>{nearby?.map(({ home, km }) => <Link key={home.slug} to={'/homestays/' + home.slug}>
      <img src={home.image} alt="" loading="lazy" /><span><b>{home.name}</b>
        <small>{home.area} · ~{km.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km đường chim bay</small>
      </span>
    </Link>)}</div>
  </section>;
}

export default function DestinationDetail() {
  const { slug } = useParams();
  const { state } = useLocation();
  const load = useCallback(signal => destinationApi.detail(slug, signal), [slug]);
  const { data: place, error, loading, retry } = useResource(load);
  return <main className="places place-detail">
    <Link className="place-back" to={{ pathname: '/diem-den', search: state?.search || '' }}>‹ Quay lại danh sách điểm đến</Link>
    {loading && <p role="status">Đang tải điểm đến…</p>}
    {error && <p role="alert">{error.response?.status === 404 ? 'Không tìm thấy điểm đến.' : <>Chưa tải được điểm đến. <button onClick={retry}>Thử lại</button></>}</p>}
    {place && <>
      <header><h1>{place.name}</h1><div className="place-meta"><span><Icon name="pin" size={17} />{place.area}, Hà Giang</span>
        <span>{place.types.map(id => placeTypes[id][0]).join(' · ')}</span></div></header>
      <DestinationMedia place={place} large />
      <div className="place-story">
        <section><h2>Giới thiệu</h2>{place.description.map(p => <p key={p}>{p}</p>)}</section>
        <aside><h2><Icon name="calendar" />Thời điểm đẹp</h2><p>{place.bestTime}</p>
          <h2><Icon name="map" />Mẹo đi</h2><p>{place.tips}</p></aside>
      </div>
      <NearbyHomes place={place} />
    </>}
  </main>;
}
