import { Link } from 'react-router-dom';
import DestinationMedia from './DestinationMedia';
import { proximitySummary } from '../lib/proximity';
import { NearbyLink, NearbyStrip } from './NearbyHomes';
import Icon from './Icon';

export const experienceCategories = {
  '': ['Tất cả', 'grid'],
  'thien-nhien': ['Khám phá thiên nhiên', 'mountain'],
  'van-hoa': ['Văn hóa bản địa', 'leaf'],
  'am-thuc': ['Ẩm thực địa phương', 'utensils'],
  trekking: ['Trekking – Đi bộ', 'walk'],
  'check-in': ['Check-in', 'camera'],
};

export default function ExperienceCard({ item, tour, search, saved, toggle, homes }) {
  const path = (tour ? '/tour/' : '/trai-nghiem/') + item.slug;
  const summary = !tour && proximitySummary(item, homes);
  const favorite = saved.includes(path);
  const category = experienceCategories[item.category];
  return <article className="place-card exp-card">
    <div className="card-content">
      <DestinationMedia place={item} icon={category?.[1]} />
      {tour && <span className="exp-duration"><Icon name="calendar" size={16} />{item.duration}</span>}
      <div className="place-copy">
        <h3><Link className="card-link" to={path} state={{ search }}>{item.name}</Link></h3>
        {tour ? <>
          <div className="place-meta"><span><Icon name="users" size={16} />Nhóm nhỏ</span>
            <span><Icon name="car" size={16} />{item.transport}</span></div>
          <div className="exp-quote"><strong>Liên hệ báo giá</strong><span className="btn mini">Liên hệ</span></div>
        </> : <div className="place-meta"><span><Icon name="pin" size={16} />{item.area}, Hà Giang</span>
          <small>{category[0]}</small></div>}
        {!tour && <>
          <NearbyLink place={item} summary={summary} />
          <NearbyStrip place={item} summary={summary} />
        </>}
      </div>
    </div>
    <button className="place-heart" aria-pressed={favorite}
      aria-label={`${favorite ? 'Bỏ yêu thích' : 'Yêu thích'} ${item.name}`} onClick={() => toggle(path)}>
      <Icon name="heart" size={22} />
    </button>
  </article>;
}
