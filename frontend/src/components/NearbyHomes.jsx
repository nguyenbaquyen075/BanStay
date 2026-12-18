import { Link } from 'react-router-dom';
import { formatNumber, loadHomes } from '../api/client';
import useResource from '../api/useResource';
import { formatKm, homesAround, located, nearbyPreview, nearestHomes, proximitySummary, RADIUS_KM } from '../lib/proximity';
import { InstantBadge, priceLabel } from './StayCard';
import Icon from './Icon';

const nearbyUrl = place => '/homestay?gan=' + encodeURIComponent(place.slug);

export function NearbyLink({ place, homes, summary = proximitySummary(place, homes) }) {
  const { count, minPrice, nearest } = summary;
  if (!nearest.length) return null;
  return <Link className="nearby-link" to={nearbyUrl(place)} title={'Homestay gần ' + place.name}>
    <Icon name="home" size={15} />
    <span>{count ? <>{count} homestay trong {RADIUS_KM} km
      {minPrice != null && <> · <span>từ {formatNumber(minPrice)} đ</span></>}</>
      : <>Homestay gần nhất cách {formatKm(nearest[0].km)}</>}</span>
  </Link>;
}

function Distance({ place, home, km }) {
  const approximate = home.coordsApprox || place.coordsApprox;
  return <span title={'Khoảng cách đường chim bay' + (approximate ? ' (ước tính)' : '')}>
    {approximate && '≈ '}{formatKm(km)}
  </span>;
}

export function NearbyStrip({ place, summary, limit }) {
  const { cards, remaining } = nearbyPreview(summary, limit);
  if (!cards.length) return null;
  return <div className="nearby-strip" role="group" aria-label={'Homestay gần ' + place.name}>
    <strong>Ở gần đây</strong>
    <div className="nearby-minis">
      {cards.map(({ home, km }) => <Link className="nearby-mini" key={home.slug} to={'/homestays/' + home.slug}>
        {home.image && <img src={home.image} alt={home.name} width="44" height="44" loading="lazy" />}
        <span>
          <span className="mini-name"><b>{home.name}</b><InstantBadge home={home} compact /></span>
          <small><Distance {...{ place, home, km }} />
            {Number.isFinite(home.price) && <> · từ {formatNumber(home.price)} đ</>}</small>
        </span>
        {limit === 3 && home.amenities?.[0] && <span className="nearby-amenity">{home.amenities[0]}</span>}
      </Link>)}
    </div>
    <Link className="nearby-more" to={nearbyUrl(place)}>
      {remaining ? '+' + remaining + ' homestay khác' : 'Xem danh sách'} →
    </Link>
  </div>;
}

function Score({ home }) {
  if (home.rating == null) return <small>Chưa có đánh giá</small>;
  return <span className="stay-score"><Icon name="star" size={15} />
    {home.rating}{home.reviewCount != null && ' (' + home.reviewCount + ')'}
  </span>;
}

function Highlights({ home }) {
  const amenity = home.amenities?.[0];
  return <span className="nearby-features">
    <InstantBadge home={home} />
    {amenity && <span className="nearby-amenity">{amenity}</span>}
  </span>;
}

export function SeasonStay({ place, home, km }) {
  return <Link className="season-stay" to={'/homestays/' + home.slug}>
    {home.image && <img loading="lazy" src={home.image} alt={home.name} />}
    <span className="season-stay-copy">
      <b>{home.name}</b>
      <small><Distance {...{ place, home, km }} />
        {Number.isFinite(home.price) && <> · Từ {priceLabel(home)} / đêm</>}</small>
      <Highlights home={home} />
      <span className="season-stay-action"><Score home={home} /><span>Xem phòng</span></span>
    </span>
  </Link>;
}

export default function NearbyHomes({ place, otherHomes = false, stays }) {
  const hasLocation = located(place);
  const local = useResource(hasLocation && !stays ? loadHomes : null);
  const { data, error, retry, loading } = stays || local;
  if (!hasLocation) return null;
  const nearby = otherHomes ? null : homesAround(place, data || []);
  const cards = otherHomes
    ? nearestHomes(place, (data || []).filter(home => home.slug !== place.slug)).slice(0, 3)
    : nearby.matches.length ? nearby.matches.slice(0, 4) : nearby.suggestions;

  return <section className="place-nearby">
    <h2>{otherHomes ? 'Homestay khác gần đây' : 'Homestay gần ' + place.name}</h2>
    {loading && <p role="status">Đang tìm homestay…</p>}
    {error && <p role="alert">Chưa tải được homestay. <button onClick={retry}>Thử lại</button></p>}
    {data && !cards.length && <p>Chưa có homestay có tọa độ.</p>}
    {cards.length > 0 && <>
      {nearby && !nearby.matches.length && <p>Chưa có homestay trong {RADIUS_KM} km. Đây là những chỗ nghỉ gần nhất.</p>}
      <div>{cards.map(({ home, km }) => <Link key={home.slug} to={'/homestays/' + home.slug}>
        {home.image && <img src={home.image} alt={home.name} loading="lazy" />}
        <span>
          <b>{home.name}</b>
          <small>{home.area} · {formatKm(km)} đường chim bay{(home.coordsApprox || place.coordsApprox) && ' (ước tính)'}</small>
          {!otherHomes && <>
            <span className="nearby-price">
              {Number.isFinite(home.price) && <strong>Từ {priceLabel(home)} / đêm</strong>}
              <Score home={home} />
            </span>
            <Highlights home={home} />
          </>}
        </span>
      </Link>)}</div>
      {nearby && <Link className="nearby-all" to={nearbyUrl(place)}>
        {nearby.matches.length ? `Xem tất cả ${nearby.matches.length} homestay trong ${RADIUS_KM} km` : 'Xem danh sách homestay gần nhất'}
        <Icon name="arrow" size={16} />
      </Link>}
    </>}
  </section>;
}
