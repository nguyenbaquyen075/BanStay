import { useState } from 'react';
import Icon from './Icon';

export const categories = {
  '': ['Tất cả', 'grid'],
  'nui-deo': ['Núi & đèo', 'mountain'],
  'song-thac': ['Sông & thác', 'waves'],
  'ban-lang': ['Bản làng', 'home'],
  'thien-nhien': ['Thiên nhiên', 'leaf'],
  'van-hoa': ['Văn hóa', 'temple'],
  'check-in': ['Check-in', 'camera'],
};

export const placeTypes = {
  'danh-lam': ['Danh lam thắng cảnh', 'mountain'],
  'di-tich': ['Di tích lịch sử', 'temple'],
  'van-hoa': ['Văn hóa – Bản làng', 'home'],
  'song-suoi-thac': ['Sông, suối, thác', 'waves'],
  'thien-nhien': ['Thiên nhiên', 'leaf'],
  'check-in': ['Check-in nổi bật', 'camera'],
};

export default function DestinationMedia({ place, large = false, icon }) {
  const [failed, setFailed] = useState(null);
  const showImage = place.image && place.image !== failed;
  return (
    <div className={'place-media' + (large ? ' place-hero' : '')}>
      <Icon name={icon || categories[place.category]?.[1] || 'mountain'} size={large ? 72 : 36} />
      {showImage && <img src={place.image} alt={large ? place.name : ''} loading={large ? 'eager' : 'lazy'}
        onError={() => setFailed(place.image)} />}
      {showImage && place.credit && (
        <small>
          Ảnh: {large && place.creditUrl ? (
            <a href={place.creditUrl} target="_blank" rel="noreferrer">{place.credit}</a>
          ) : place.credit}
        </small>
      )}
    </div>
  );
}
