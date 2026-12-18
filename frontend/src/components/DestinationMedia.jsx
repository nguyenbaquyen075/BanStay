import { useState } from 'react';
import PhotoCredit from './PhotoCredit';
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

export default function DestinationMedia({ place, large = false, icon, children, showCredit = true }) {
  const [failed, setFailed] = useState(null);
  const showImage = place.image && place.image !== failed;
  const name = place.name || place.title;
  return <>
    <div className={'place-media' + (large ? ' place-hero' : '')}>
      {showImage ? <img src={place.image} alt={large ? name : ''} loading={large ? 'eager' : 'lazy'}
        onError={() => setFailed(place.image)} /> :
        children ? <img src="/images/panorama.webp" alt="" /> :
        <span className="media-fallback"><Icon name={icon || categories[place.category]?.[1] || 'mountain'} size={32} />{name}</span>}
      {children}
      {showImage && showCredit && !large && <PhotoCredit photo={place} />}
    </div>
    {large && showImage && <PhotoCredit photo={place} caption />}
    {large && !showImage && children && (
      <p className="media-note">Ảnh minh hoạ chung về Hà Giang, chưa có ảnh tại địa điểm này.</p>
    )}
  </>;
}
