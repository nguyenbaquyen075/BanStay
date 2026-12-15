import { useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { offerApi } from '../api/client';
import useResource from '../api/useResource';
import DestinationMedia from '../components/DestinationMedia';
import { DemoNotice, OfferPrice } from '../components/OfferCard';

export default function OfferDetail() {
  const { slug } = useParams();
  const { state } = useLocation();
  const load = useCallback(signal => offerApi.detail(slug, signal), [slug]);
  const { data: item, loading, error, retry } = useResource(load);
  const home = item?.homestaySlug && '/homestays/' + item.homestaySlug;
  const tour = item?.tourSlug && '/tour/' + item.tourSlug;
  return <main className="places place-detail"><Link className="place-back" to={{ pathname: '/uu-dai', search: state?.search }}>‹ Quay lại danh sách ưu đãi</Link>
    {loading && <p role="status">Đang tải ưu đãi…</p>}
    {error && <p role="alert">{error.response?.status === 404 ? 'Không tìm thấy ưu đãi.' : <>Chưa tải được ưu đãi. <button onClick={retry}>Thử lại</button></>}</p>}
    {item && <><header><h1>{item.title}</h1>{item.demo && <DemoNotice />}
      <div className="place-meta"><strong>Giảm {item.discountPercent}%</strong><span>{item.duration}</span><span>{item.groupSize}</span></div></header>
      <DestinationMedia place={{ ...item, name: item.title }} large />
      <div className="place-story exp-story"><section><h2>Điều kiện áp dụng</h2><ul>{item.conditions.map(text => <li key={text}>{text}</li>)}</ul>
        <h2>Gồm những gì?</h2><ul>{item.includes.map(text => <li key={text}>{text}</li>)}</ul>
        <h2>Khám phá thêm</h2><ul>{home && <li><Link to={home}>Xem homestay liên quan</Link></li>}{tour && <li><Link to={tour}>Xem lịch trình tour</Link></li>}
          {item.experienceSlug && <li><Link to={'/trai-nghiem/' + item.experienceSlug}>Xem trải nghiệm liên quan</Link></li>}</ul></section>
        <aside><h2>Giá ưu đãi</h2><OfferPrice item={item} /><p>Thời hạn áp dụng: {[item.validFrom, item.validTo].map(date => date.split('-').reverse().join('/')).join(' – ')}</p>
          {(home || tour) && <Link className="green exp-contact" to={item.type === 'homestay' ? home : tour || home}>Đặt ngay</Link>}</aside></div></>}
  </main>;
}
