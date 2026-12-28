import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PhotoCredit from './PhotoCredit';
import Icon from './Icon';
import SeasonDrift from './SeasonDrift';
import { useSeason } from './AccountState';
import { slides } from './heroSlides';

export function GuideMotif() {
  return <svg viewBox="0 0 44 35" fill="none" strokeWidth="2" aria-hidden="true">
    <path stroke="#006a48" d="m14 5 13 13-13 12L2 18Zm16 0 12 13-12 12-13-12Z" />
    <path stroke="#bc3222" d="m22 2 16 16-16 15L6 18Zm0 8 8 8-8 7-8-7Z" />
    <path stroke="#e09318" d="m22 15 3 3-3 3-3-3Z" />
  </svg>;
}

export function GuideFlight({ className }) {
  return <svg className={className} aria-hidden="true" viewBox="0 0 230 62" fill="none" stroke="#006448">
    <path strokeDasharray="3 3" d="M40 54c37-40 94 5 110-17 18-24-29-25-25-6 5 24 48 7 67-10" />
    <g className="guide-plane">
      <path strokeWidth="1.6" fill="#fffc" d="m190 14 34-10-13 25-9-7-4 5 1-8Z" />
      <path d="m199 19 25-15-22 18m-4 5 5-6" />
    </g>
    <path fill="#112d29" stroke="none" d="M4 23q6-6 13-4 3-7 14-7-10 3-13 11-6-4-14 0Zm21 11q6-6 12-3 5-7 13-6-10 3-12 10-6-5-13-1Z" />
  </svg>;
}

function Postcard({ photo }) {
  return <div className="dd-polaroid">
    <img src={photo.image} alt="" />
    <PhotoCredit photo={photo} />
    <svg className="dd-stamp" viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r="38" fill="#fffbee" stroke="currentColor" strokeWidth="2" />
      <path id="dd-seal" fill="none" d="M12 42a28 28 0 1 1 56 0" />
      <text fill="currentColor" fontSize="12" fontWeight="800" letterSpacing="1">
        <textPath href="#dd-seal" startOffset="50%" textAnchor="middle">HÀ GIANG</textPath>
      </text>
      <g stroke="currentColor" strokeWidth="2" fill="none">
        <path d="m13 50 17-18 7 7 7-12 22 23Q43 42 13 50Zm13-13 5 2 2-3m6 0 5-2 4 3 2-2M24 54q12 6 28-1m-22 7q8 3 16-1" />
        <circle cx="28" cy="26" r="3" /><circle cx="40" cy="40" r="34" strokeDasharray="2 5" />
      </g>
    </svg>
  </div>;
}

export function CatalogBanner({ label, title, region, postcard, photos = slides, flight, children }) {
  const intro = (
    <div className="catalog-intro">
      <nav aria-label="Đường dẫn">
        <Link to="/">Trang chủ</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{label}</span>
      </nav>
      <h1>{title} <span className={region ? 'catalog-region' : 'catalog-lettering'}>{region || 'Hà Giang'}</span></h1>
      <p>{children}</p>
    </div>
  );
  return <div className="catalog-banner">
    <PostcardBanner label={label + ' Hà Giang'} photos={photos} postcard={postcard} flight={flight} intro={intro} />
  </div>;
}

export function PostcardBanner({ label, title, postcard, photos, flight = false, badge, intro, children }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const season = useSeason();
  const count = photos.length;
  const current = photos[index];
  useEffect(() => {
    if (paused || stopped) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer;
    function schedule() {
      clearInterval(timer);
      if (!motion.matches) timer = setInterval(() => setIndex(i => (i + 1) % count), 8500);
    }
    schedule();
    motion.addEventListener('change', schedule);
    return () => { clearInterval(timer); motion.removeEventListener('change', schedule); };
  }, [count, paused, stopped]);

  return <section className="dd-banner" aria-label={label}
    onMouseEnter={() => setPaused(true)}
    onMouseLeave={event => setPaused(event.currentTarget.contains(document.activeElement))}
    onFocus={() => setPaused(true)}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
    <div className="dd-photo-paper">
      <div className="dd-scenes">
        {photos.map(photo => <img key={photo.image} alt="" src={photo.image} srcSet={photo.srcSet}
          sizes="(max-width: 700px) 100vw, 67vw" fetchPriority={photo === current ? 'high' : 'low'}
          className={photo === current ? 'dd-current' : undefined} />)}
        {flight && <GuideFlight className="dd-flight" />}
      </div>
    </div>
    <span className={'dd-season season-air' + (stopped ? ' is-still' : '')} aria-hidden="true">
      <SeasonDrift season={season} />
      <i className="dd-bush" />
    </span>
    {intro ?? <div className="dd-intro">
      <p><GuideMotif /><span>{label.toUpperCase()}</span></p>
      <h1>{title} <span>Hà Giang</span></h1>
      {children}
    </div>}
    {postcard && <Postcard photo={postcard} />}
    {badge}
    <div className="dd-controls">
      <PhotoCredit key={current.image} photo={current} />
      <span><Icon name="pin" />{current.name}</span>
      <button aria-label="Ảnh trước" onClick={() => setIndex((index + count - 1) % count)}><Icon name="chevron" /></button>
      <button aria-label="Ảnh tiếp theo" onClick={() => setIndex((index + 1) % count)}><Icon name="chevron" /></button>
      <button type="button" className="dd-pause" aria-label={stopped ? 'Tiếp tục' : 'Tạm dừng'} title={stopped ? 'Tiếp tục' : 'Tạm dừng'}
        onClick={() => setStopped(!stopped)}><span aria-hidden="true">{stopped ? '▶' : '❚❚'}</span></button>
    </div>
  </section>;
}
