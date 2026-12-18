import { useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { experienceApi, tourApi } from '../api/client';
import useResource from '../api/useResource';
import useReveal from '../hooks/useReveal';
import { GuideCover } from '../components/DetailGuide';
import usePageTitle from '../hooks/usePageTitle';
import { experienceCategories } from '../components/ExperienceCard';
import NearbyHomes from '../components/NearbyHomes';
import Icon from '../components/Icon';

function TourStory({ item }) {
  const recipient = import.meta.env.VITE_TOUR_CONTACT_EMAIL || '';
  const subject = encodeURIComponent('Yêu cầu báo giá tour ' + item.name);
  const body = encodeURIComponent('Tôi muốn hỏi về tour ' + item.name + ' (' + item.duration + ').\nNgày dự kiến: \nSố người: ');
  return <div className="place-story exp-story tour-story">
    <section><h2>Lịch trình theo ngày</h2>
      <ol className="od-days">{item.itinerary.map((day, index) =>
        <li key={day}><div><h3>Ngày {index + 1}</h3><p>{day}</p></div></li>)}</ol>
      <h2>Điểm đến đi qua</h2>
      <ul>{item.destinations.map(place => <li key={place.slug}><Link to={'/diem-den/' + place.slug}>{place.name}</Link></li>)}</ul>
    </section>
    <aside className="journal-ticket"><h2>Phạm vi báo giá gợi ý</h2>
      <h3>Bao gồm</h3><ul>{item.included.map(text => <li key={text}>{text}</li>)}</ul>
      <h3>Không bao gồm</h3><ul>{item.excluded.map(text => <li key={text}>{text}</li>)}</ul>
      <p>Phương tiện: {item.transport}. Xác nhận dịch vụ và chi phí với đơn vị tổ chức khi liên hệ.</p>
      <a className="green exp-contact" href={`mailto:${recipient}?subject=${subject}&body=${body}`}>Liên hệ đặt tour</a>
      {!recipient && <p><small>Thêm địa chỉ email của đơn vị tổ chức vào thư yêu cầu báo giá.</small></p>}
    </aside>
  </div>;
}

export default function ExperienceDetail({ tour = false }) {
  const { slug } = useParams();
  const { state } = useLocation();
  const api = tour ? tourApi : experienceApi;
  const load = useCallback(signal => api.detail(slug, signal), [api, slug]);
  const { data: item, error, loading, retry } = useResource(load);
  usePageTitle(item?.name);
  const reveal = useReveal('.place-story > section, .place-story aside, .od-days > li, .place-nearby', item);
  const label = tour ? 'tour' : 'trải nghiệm';
  return <main ref={reveal} className="places place-detail journal">
    <Link className="place-back" to={{ pathname: '/trai-nghiem', search: state?.search ?? (tour ? 'view=tours' : '') }}>
      ‹ Quay lại danh sách {label}</Link>
    {loading && <p role="status">Đang tải {label}…</p>}
    {error && <p role="alert">{error.response?.status === 404 ? 'Không tìm thấy ' + label + '.' :
      <>Chưa tải được {label}. <button onClick={retry}>Thử lại</button></>}</p>}
    {item && <>
      <GuideCover place={item} icon={experienceCategories[item.category]?.[1]}
        category={tour ? item.duration : experienceCategories[item.category][0]}>
        {tour ? <strong><Icon name="calendar" size={17} /> Lịch trình gợi ý – liên hệ để được báo giá</strong>
          : <span><Icon name="pin" size={17} />{item.area}, Hà Giang</span>}
      </GuideCover>
      {tour ? <TourStory item={item} /> : <>
        <div className="place-story exp-story">
          <section><h2>Giới thiệu</h2>{item.description.map(text => <p key={text}>{text}</p>)}
            {item.destinationSlug && <Link to={'/diem-den/' + item.destinationSlug}>Xem điểm đến liên quan →</Link>}
          </section>
          <aside><h2><Icon name="calendar" /> Thời điểm phù hợp</h2><p>{item.bestTime}</p>
            <h2><Icon name="map" /> Lưu ý</h2><p>{item.notes}</p></aside>
        </div>
        <NearbyHomes place={item} />
      </>}
    </>}
  </main>;
}
