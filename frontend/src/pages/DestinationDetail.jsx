import { useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { destinationApi } from '../api/client';
import useResource from '../api/useResource';
import useReveal from '../hooks/useReveal';
import { GuideCover } from '../components/DetailGuide';
import usePageTitle from '../hooks/usePageTitle';
import { placeTypes } from '../components/DestinationMedia';
import Icon from '../components/Icon';
import NearbyHomes from '../components/NearbyHomes';

export default function DestinationDetail() {
  const { slug } = useParams();
  const { state } = useLocation();
  const load = useCallback(signal => destinationApi.detail(slug, signal), [slug]);
  const { data: place, error, loading, retry } = useResource(load);
  usePageTitle(place?.name);
  const reveal = useReveal('.place-story > section, .place-story aside, .place-nearby', place);
  return <main ref={reveal} className="places place-detail journal">
    <Link className="place-back" to={{ pathname: '/diem-den', search: state?.search || '' }}>‹ Quay lại danh sách điểm đến</Link>
    {loading && <p role="status">Đang tải điểm đến…</p>}
    {error && <p role="alert">{error.response?.status === 404 ? 'Không tìm thấy điểm đến.' : <>Chưa tải được điểm đến. <button onClick={retry}>Thử lại</button></>}</p>}
    {place && <>
      <GuideCover place={place} category={place.types.map(id => placeTypes[id][0]).join(' · ')}>
        <span><Icon name="pin" size={17} />{place.area}, Hà Giang</span>
      </GuideCover>
      <div className="place-story">
        <section><h2>Giới thiệu</h2>{place.description.map(p => <p key={p}>{p}</p>)}</section>
        <aside><h2><Icon name="calendar" />Thời điểm đẹp</h2><p>{place.bestTime}</p>
          <h2><Icon name="map" />Mẹo đi</h2><p>{place.tips}</p></aside>
      </div>
      <NearbyHomes place={place} />
    </>}
  </main>;
}
