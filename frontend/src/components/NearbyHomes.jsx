import { Link } from 'react-router-dom';
import { homestayApi } from '../api/client';
import useResource from '../api/useResource';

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

export default function NearbyHomes({ place }) {
  const { data, error, retry, loading } = useResource(loadHomes);
  const nearby = data?.filter(home => home.slug !== place.slug && Number.isFinite(home.lat) && Number.isFinite(home.lng))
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
