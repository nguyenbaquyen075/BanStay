import { useState } from 'react';
import DestinationMedia from './DestinationMedia';
import PhotoCredit from './PhotoCredit';
import Icon from './Icon';

export default function OfferGallery({ photos = [], title }) {
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState([]);
  const photo = photos[active];
  function picture(item, alt) {
    if (!item?.src || failed.includes(item.src)) {
      return <DestinationMedia place={{ name: alt || title }} />;
    }
    return <img src={item.src} alt={alt} onError={() => setFailed(previous => [...previous, item.src])} />;
  }
  if (!photo) return <DestinationMedia large place={{ name: title }} />;
  const multiple = photos.length > 1;
  const next = offset => (active + offset + photos.length) % photos.length;
  const previews = Array.from({ length: Math.min(3, photos.length - 1) }, (_, i) => next(i + 1));

  function navigate(event) {
    if (!multiple || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    setActive(next(event.key === 'ArrowLeft' ? -1 : 1));
  }

  return <section className="od-gallery" aria-label="Thư viện ảnh" tabIndex={multiple ? 0 : undefined}
    onKeyDown={navigate}>
    <div className="od-images"><div className="od-photo">
      {picture(photo, photo.alt || title)}
      {multiple && <>
        <button className="od-prev" aria-label="Ảnh trước" onClick={() => setActive(next(-1))}>‹</button>
        <button className="od-next" aria-label="Ảnh tiếp theo" onClick={() => setActive(next(1))}>›</button>
      </>}
      <span className="od-count" aria-live="polite"><Icon name="camera" size={16} />{active + 1} / {photos.length}</span>
    </div>
    {multiple && <div className="od-thumbs">{previews.map((index, slot) => (
      <div className="od-thumb" key={slot}><button aria-label={'Xem ảnh ' + (index + 1) + ': ' + (photos[index].alt || title)}
        onClick={() => setActive(index)}>
        {picture(photos[index], '')}
      </button>{!failed.includes(photos[index].src) && <PhotoCredit photo={photos[index]} />}</div>
    ))}</div>}</div>
    {!failed.includes(photo.src) && <PhotoCredit photo={photo} caption />}
  </section>;
}
