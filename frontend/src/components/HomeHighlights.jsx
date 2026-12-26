import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { experienceCategories } from './ExperienceCard';
import DestinationMedia, { categories, placeTypes } from './DestinationMedia';
import { GuideFlight, GuideMotif } from './ScenicBanner';
import PhotoCredit from './PhotoCredit';
import Icon from './Icon';
import useReveal from '../hooks/useReveal';
import { NearbyLink, NearbyStrip, SeasonStay } from './NearbyHomes';
import { proximitySummary } from '../lib/proximity';
import { formatNumber } from '../api/client';

export function useStoredList(key) {
  const [list, setList] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* Storage unavailable. */ }
  }, [key, list]);
  const toggle = (id) => setList((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  return [list, toggle];
}

function Favorite({ name, pressed, onClick }) {
  return <button className="place-heart" aria-pressed={pressed}
    aria-label={(pressed ? 'Bỏ yêu thích ' : 'Yêu thích ') + name} onClick={onClick}><Icon name="heart" size={18} /></button>;
}

// Một số điểm cũ chỉ có đường dẫn dự kiến, chưa có tệp ảnh.
const hasImage = item => (item.image && (item.credit || item.image.startsWith('/images/places/anh-')) ? 0 : 1);

function PlaceImage({ place, size }) {
  const [failed, setFailed] = useState(null);
  if (place.image && place.image !== failed) {
    return <img src={place.image} alt="" loading="lazy" onError={() => setFailed(place.image)} />;
  }
  return <span className="hl-place-blank"><Icon name={categories[place.category]?.[1] || 'mountain'} size={size} /></span>;
}

export function Section({ title, label = title, description, to, more = 'Xem tất cả', resource, tools, className = '', children }) {
  const ref = useReveal('.hl-heading, .hl-reveal', resource?.data);
  const state = !resource ? null : resource.loading ? <p className="hl-state" role="status">Đang tải…</p> :
    resource.error ? <p className="hl-state" role="alert">Chưa tải được dữ liệu. <button onClick={resource.retry}>Thử lại</button></p> : null;
  return <section ref={ref} className={'hl-section ' + className} aria-label={label}>
    <header className="hl-heading">
      <div className="hl-title">
        <span className="hl-eyebrow" aria-hidden="true"><GuideMotif />HaGiang Stay</span>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {to && <Link to={to} className="hl-more" aria-label={more + ' · ' + label}>{more}<Icon name="arrow" size={16} /></Link>}
    </header>
    {tools}
    {state || children}
  </section>;
}

export function Chips({ label, options, value, onChange }) {
  return <div className="hl-chips" role="group" aria-label={label}>
    {options.map(([id, name, icon, count]) => <button key={id || 'all'} type="button" aria-pressed={value === id}
      onClick={() => onChange(id)}>
      <Icon name={icon} size={15} />{name}{count != null && <small>{count}</small>}
    </button>)}
  </div>;
}

/* ——— Khám phá theo khu vực ——— */
export function AreaGrid({ areas, homes }) {
  const tiles = useMemo(() => [...areas].sort((a, b) => b.count - a.count).map(area => {
    const inArea = homes.filter(home => home.areaId === area.id);
    const cover = inArea.find(home => home.image && !home.areaPhoto) || inArea[0];
    const prices = inArea.map(home => home.price).filter(Number.isFinite);
    return { ...area, cover, faces: inArea.filter(home => home.image && !home.areaPhoto).slice(0, 3), from: prices.length ? Math.min(...prices) : null };
  }), [areas, homes]);
  return <div className="hl-areas">{tiles.map(area =>
    <article className="hl-area hl-reveal" key={area.id}>
      <Link to={'/homestay?area=' + area.id} aria-label={`Homestay ở ${area.name}: ${area.count} chỗ nghỉ`}>
        {area.cover ? <img src={area.cover.image} alt="" loading="lazy" /> : <span className="hl-area-blank"><Icon name="mountain" size={32} /></span>}
        <span className="hl-area-go" aria-hidden="true"><Icon name="arrow" size={18} /></span>
      </Link>
      <div className="hl-area-copy">
        <h3>{area.name}</h3>
        <p className="hl-area-count">{area.faces.length > 0 && <span className="hl-area-faces">{area.faces.map(home =>
          <Link key={home.slug} to={'/homestays/' + home.slug} title={home.name}>
            <img src={home.image} alt={home.name} loading="lazy" />
          </Link>)}</span>}{area.count} homestay</p>
        {area.from != null && <p className="hl-area-price">Từ <b>{formatNumber(area.from)} đ</b> / đêm</p>}
      </div>
      {area.cover && !area.cover.areaPhoto && <PhotoCredit photo={{ credit: area.cover.sourceName || 'MIA.vn', creditUrl: area.cover.source }} />}
    </article>
  )}</div>;
}

/* ——— Điểm đến nổi bật ——— */
function PlaceTile({ homes, place, lead, saved, toggle, children }) {
  const summary = proximitySummary(place, homes);
  const type = placeTypes[place.types?.[0]] || categories[place.category];
  return <article className={'hl-place' + (lead ? ' is-lead' : '')}>
    <div className="hl-place-main">
      <PlaceImage place={place} size={lead ? 44 : 30} />
      <div className="hl-place-copy">
        <span className="hl-place-type">
          <Icon name={type?.[1] || 'mountain'} size={14} />{type?.[0]}
        </span>
        <h3>{place.name}</h3>
        <p className="hl-place-area"><Icon name="pin" size={14} />{place.area}</p>
        {lead && <p className="hl-place-summary">{place.summary}</p>}
        {lead && place.bestTime && <p className="hl-place-time"><Icon name="calendar" size={14} />{place.bestTime}</p>}
        <NearbyLink place={place} summary={summary} />
      </div>
      <Link to={'/diem-den/' + place.slug} className="hl-cover" aria-label={'Xem ' + place.name} />
      <Favorite name={place.name} pressed={saved.includes(place.slug)} onClick={() => toggle(place.slug)} />
      {hasImage(place) === 0 && <PhotoCredit photo={place} />}
      {children}
    </div>
    <NearbyStrip place={place} summary={summary} limit={lead ? 3 : 2} />
  </article>;
}

export function DestinationMosaic({ items, homes }) {
  const [category, setCategory] = useState('');
  const [turn, setTurn] = useState(0);
  const mosaic = useReveal(':scope > article', items, category);
  const [saved, toggle] = useStoredList('hagiang-dest-favorites');
  const options = Object.entries(categories)
    .map(([id, [name, icon]]) => [id, name, icon, id ? items.filter(item => item.category === id).length : items.length])
    .filter(option => option[3] > 0);
  const ordered = items.filter(item => !category || item.category === category)
    .map((item, index) => [item, index]).sort((a, b) => hasImage(a[0]) - hasImage(b[0]) || a[1] - b[1])
    .map(([item]) => item);
  const smalls = ordered.slice(1, 5);
  const pool = [ordered[0], ...ordered.slice(5)].filter(item => item && hasImage(item) === 0);
  const leads = pool.length ? pool : ordered.slice(0, 1);
  const lead = leads[turn % leads.length];
  function choose(id) {
    setCategory(id);
    setTurn(0);
  }
  return <>
    <Chips label="Lọc điểm đến" options={options} value={category} onChange={choose} />
    {lead && <div ref={mosaic} className={'hl-mosaic count-' + (smalls.length + 1)} key={category}>
      <PlaceTile homes={homes} key={lead.slug} place={lead} lead saved={saved} toggle={toggle}>
        {leads.length > 1 && <div className="hl-story" role="group" aria-label="Chọn điểm đến nổi bật">
          {leads.map((place, index) => <button key={place.slug} type="button" aria-label={'Xem ' + place.name}
            aria-current={index === turn % leads.length} onClick={() => setTurn(index)}>
            {index === turn % leads.length && <i onAnimationEnd={() => setTurn(value => (value + 1) % leads.length)} />}
          </button>)}
        </div>}
      </PlaceTile>
      {smalls.map(place => <PlaceTile homes={homes} key={place.slug} place={place} saved={saved} toggle={toggle} />)}
    </div>}
  </>;
}

/* ——— Dải tên địa danh chạy ngang ——— */
export function PlaceTicker({ items }) {
  if (!items.length) return null;
  const names = items.map(item => item.name);
  const row = <span>{names.map(name => <span key={name}><b>{name}</b><Icon name="mountain" size={22} /></span>)}</span>;
  return <div className="hl-ticker" aria-hidden="true"><div className="hl-ticker-track">{row}{row}</div></div>;
}

/* ——— Hà Giang theo mùa ——— */
const seasons = [
  { id: 'hoa', months: [1, 3], name: 'Mùa hoa đào, hoa mận', icon: 'blossom', place: 'cao-nguyen-da-dong-van',
    stops: ['lang-van-hoa-lung-cam', 'pho-co-dong-van'],
    text: 'Đầu năm, hoa đào và hoa mận nở trắng hồng quanh các bản làng trên cao nguyên đá.',
    link: '/diem-den/cao-nguyen-da-dong-van', linkText: 'Cao nguyên đá Đồng Văn' },
  { id: 'nuoc', months: [4, 6], name: 'Mùa nước đổ', icon: 'waves', place: 'ruong-bac-thang-hoang-su-phi',
    stops: ['ruong-bac-thang-hoang-su-phi', 'thung-lung-lung-tam'],
    photo: { name: 'Hà Giang, tháng 5', image: '/images/places/ruong-nuoc-do-ha-giang.webp',
      credit: 'Quangpraha · CC0 · Wikimedia Commons',
      creditUrl: 'https://commons.wikimedia.org/wiki/File:Terraced_paddy_fields,_Ha_Giang,_Vietnam.jpg' },
    text: 'Nước được dẫn vào ruộng bậc thang để cấy lúa. Những thửa ruộng đầy nước uốn theo sườn núi.',
    bestTime: 'Lúc hoàng hôn, mặt ruộng sáng như gương.',
    link: '/diem-den/ruong-bac-thang-hoang-su-phi', linkText: 'Ruộng bậc thang Hoàng Su Phì' },
  { id: 'lua', months: [9, 10], name: 'Mùa lúa chín', icon: 'sprig', place: 'ruong-bac-thang-hoang-su-phi',
    stops: ['ruong-bac-thang-hoang-su-phi', 'thung-lung-lung-tam'],
    text: 'Lúa trên những thửa ruộng bậc thang chuyển vàng, rõ nhất ở vùng Hoàng Su Phì.',
    link: '/trai-nghiem/mua-vang-hoang-su-phi', linkText: 'Trải nghiệm mùa vàng Hoàng Su Phì' },
  { id: 'tgm', months: [10, 12], name: 'Mùa hoa tam giác mạch', icon: 'blossom', place: 'lang-van-hoa-lung-cam',
    stops: ['nha-cua-pao', 'dinh-thu-ho-vuong'],
    text: 'Hoa tam giác mạch hồng, trắng phủ các triền đồi quanh Lũng Cẩm và Sủng Là.',
    link: '/trai-nghiem/ngam-hoa-tam-giac-mach-o-sung-la', linkText: 'Ngắm hoa tam giác mạch ở Sủng Là' },
];

function currentSeason(month) {
  // Tháng 10 có hai mùa, lịch ưu tiên mùa bắt đầu sau.
  return seasons.findLast(({ months: [start, end] }) => month >= start && month <= end);
}

export function SeasonLink() {
  const season = currentSeason(new Date().getMonth() + 1);
  if (!season) return null;
  const name = season.name.replace(/^Mùa /, '');
  return <Link className="stay-season" to={season.link} aria-label={`Đang mùa: ${name}. ${season.linkText}`}>
    <Icon name={season.icon} />
    <span><small>Đang mùa</small> <b>{name}</b></span>
    <Icon name="arrow" size={16} />
  </Link>;
}

function SeasonSketch({ id }) {
  return <svg className="hl-season-sketch" viewBox="0 0 48 48" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {id === 'hoa' && <>
      <path d="M5 43Q21 30 28 19M13 36Q22 35 36 27M11 37 8 25" />
      <path fill="currentColor" d="M21 33q10-2 15 5-11 0-15-5ZM8 30q-7-5-4-12 6 5 4 12Z" />
      <path fill="var(--season-wash)" d="M26 12C20 3 33 0 33 10c8-8 15 5 5 7 11 4 2 16-5 7-1 12-15 7-9-2-12 3-10-12 2-10Z" />
      <path d="m30 17-4-2m5 2 2-4m-2 5 3 2m-4-2-2 3" /><circle cx="31" cy="17" r="2" fill="var(--sun)" />
    </>}
    {id === 'nuoc' && <>
      <path d="m4 23 9-12 6 6L28 6l8 9m-23-4 1 5 3-1M24 11l5 2 2-3" />
      <path fill="var(--season-wash)" d="M3 32c12-15 26-4 42-14v16c-11 9-28 1-42 9Z" />
      <path d="M3 36c14-12 28-2 42-13M5 40c13-10 26 0 40-11M15 42q8-2 16-1" />
      <path fill="currentColor" d="M43 10c5 8-6 9-5 3l3-7Z" />
    </>}
    {id === 'lua' && <>
      <path d="M8 44Q17 7 39 10M10 39q4-19-6-25 2 14 6 25Zm3-4q9-15 27-13-15 3-27 13Z" />
      <g fill="var(--season-wash)">
        <path d="M17 25q-5-8 1-13 4 8-1 13Zm3-6q5-6 11-2-5 5-11 2Zm3-4q-2-8 5-11 1 8-5 11Zm6-4q5-8 12-6-4 6-12 6Zm5 0q9 0 10 7-8-1-10-7Z" />
      </g>
      <path d="M19 40q10-10 19-9M30 38l7-2" />
    </>}
    {id === 'tgm' && <>
      <path d="M21 44q10-20 5-33m-2 24L12 20m15 7 11-10" />
      <path fill="currentColor" d="M21 39q-12-1-15-10 13 0 15 10Zm5-7q6-9 16-6-5 8-16 6Z" />
      {[[23, 8], [30, 12], [21, 16], [12, 19], [38, 17]].map(([x, y]) =>
        <g key={x} transform={`translate(${x} ${y})`} fill="var(--season-wash)" strokeWidth="1.5">
          <path d="M-2-2Q0-8 2-2q6-1 2 3 1 6-4 2-5 4-4-2-4-4 2-3Z" /><circle r=".8" />
        </g>)}
    </>}
  </svg>;
}

function SeasonPhoto({ season, photo }) {
  return <div className="hl-season-media">
    {photo ? <>
      <img src={photo.image} alt="" loading="lazy" />
      <span className="hl-season-place"><Icon name="pin" size={15} />{photo.name}</span>
      <PhotoCredit photo={photo} />
    </> : <span className="hl-season-art"><SeasonSketch id={season.id} /></span>}
    <span className="hl-season-stamp" aria-hidden="true">
      HÀ GIANG<SeasonSketch id={season.id} />T{season.months.join('–')}
    </span>
  </div>;
}

function SeasonPlaces({ places, homes }) {
  return <div className="hl-season-stops">
    <h4><Icon name="map" size={19} />Nên đi đâu</h4>
    <div>{places.map(place => {
      const photo = place.cardPhoto || place;
      const summary = proximitySummary(place, homes);
      return <div key={place.slug} className="hl-season-stop">
        <Link to={'/diem-den/' + place.slug}>
          <span className="hl-season-print"><PlaceImage place={photo} size={24} /></span>
          <span>{place.name}<small><Icon name="pin" size={13} />{place.area}</small></span>
          <Icon name="arrow" size={16} />
        </Link>
        <NearbyLink place={place} summary={summary} />
        <NearbyStrip place={place} summary={summary} />
        <PhotoCredit photo={photo} />
      </div>;
    })}</div>
  </div>;
}

export function SeasonCalendar({ places, homes = [], activities = [] }) {
  const month = new Date().getMonth() + 1;
  const [season, setSeason] = useState(() =>
    currentSeason(month) || seasons.find(item => item.months[0] > month) || seasons[0]);
  const [start, end] = season.months;
  const place = places.find(item => item.slug === season.place);
  const photo = season.photo || (place && hasImage(place) === 0 ? place : null);
  const activity = activities.find(item => season.link === '/trai-nghiem/' + item.slug);
  // Ở Lũng Cẩm, dùng thời điểm ngắm hoa thay vì giờ đi bộ quanh làng.
  const bestTime = season.bestTime || (season.id === 'tgm' && activity?.bestTime) || place?.bestTime;
  const tip = activity?.notes || place?.tips;
  const stops = season.stops.map(slug => places.find(item => item.slug === slug)).filter(Boolean);
  const { nearest: stays } = proximitySummary(place, homes);
  const ref = useReveal('.hl-calendar, .hl-season-page, .hl-flight');

  return <div className="hl-seasons" ref={ref}>
    <GuideFlight className="hl-flight" />
    <div className="hl-calendar">
      <div className="hl-months">
        {Array.from({ length: 12 }, (_, index) => {
          const number = index + 1;
          return <span key={number} aria-current={number === month ? 'date' : undefined}
            className={number >= start && number <= end ? 'in-season' : ''}>
            T{number}{number === month && <b className="hl-now">Tháng này</b>}
          </span>;
        })}
        {seasons.map(item => <i key={item.id} aria-hidden="true" className={'is-' + item.id}
          style={{ gridColumn: `${item.months[0]} / ${item.months[1] + 1}` }} />)}
      </div>
      <div className="hl-bars" role="group" aria-label="Các mùa trong năm">{seasons.map(item =>
        <button key={item.id} type="button" aria-pressed={item === season} className={'is-' + item.id}
          onClick={() => setSeason(item)}>
          <SeasonSketch id={item.id} />
          <span>{item.name}<small>Tháng {item.months.join('–')}</small></span>
          {item === season && <Icon name="check" size={18} />}
        </button>)}</div>
    </div>
    <div className="hl-season-page" aria-live="polite">
      <article className={'hl-season-card is-' + season.id} key={season.id}>
        <SeasonPhoto season={season} photo={photo} />
        <div className="hl-season-copy">
          <div className="hl-season-when">
            <span><Icon name="calendar" size={16} />Tháng {start}–{end}</span>
            {place && <span><Icon name="pin" size={16} />{place.area}</span>}
            {month >= start && month <= end && <b>Đang vào mùa</b>}
          </div>
          <h3>{season.name}</h3>
          <p>{season.text}</p>
          {bestTime && <p className="hl-season-note"><Icon name="calendar" size={17} /><span><b>Thời điểm đẹp</b> · {bestTime}</span></p>}
          {tip && stays.length > 0 && <p className="hl-season-note"><Icon name="info" size={17} /><span><b>Lưu ý</b> · {tip}</span></p>}
          <Link to={season.link} className="hl-season-link">{season.linkText}<Icon name="arrow" size={16} /></Link>
        </div>
        {(stops.length > 0 || stays.length > 0) && <div className="hl-season-guide">
          {stays.length > 0 ? <div className="hl-season-stays">
            <h4><Icon name="bed" size={20} />Homestay gần {place.name}</h4>
            <div>{stays.map(({ home, km }) => <SeasonStay key={home.slug} {...{ home, km, place }} />)}</div>
          </div> : tip && <div className="hl-season-tip">
            <h4><Icon name="info" size={18} />Lưu ý khi ghé thăm</h4>
            <p>{tip}</p>
          </div>}
          {stops.length > 0 && <SeasonPlaces places={stops} homes={homes} />}
        </div>}
      </article>
    </div>
  </div>;
}

/* ——— Trải nghiệm ——— */
const experienceSketches = {
  '': 'M3 6 10 3l8 3 7-3-1 19-7 3-8-3-6 2ZM10 3 9 22m9-16-1 19M6 16q1-6 6-3t8-3m-1-2 4 3m0-4-4 5',
  'thien-nhien': 'M2 22 11 7l5 8 4-5 6 12Q15 21 2 22Zm5-9 3 1 2-3 2 2m-2 8 4-6M21 5a2.7 2.7 0 1 1-5.4 0A2.7 2.7 0 0 1 21 5Z',
  'van-hoa': 'M2 14 11 5l10 9H2Zm9-9 8 1 7 7-5 1M5 14v9l18-1v-8m-6 1v7m-9 0v-5h5v5M8 8 6 5m8 3 2-4',
  'am-thuc': 'M3 14q2 10 11 10t11-11Q14 15 3 14Zm2 4q10 2 18-1M10 10C6 7 13 6 10 3m5 7q-2-2 0-4m3 7 5-10m-2 10 5-8M9 25h10',
  trekking: 'M4 15C0 10 5 2 9 4q4 2 1 10Zm1 3 6-1c2 6-5 7-6 1Zm12-1c-3-6-1-12 3-10 5 2 5 8 3 11Zm0 3 5 1c-1 6-7 5-5-1Z',
  'check-in': 'M3 9l6-1 2-4h7l2 4 5 1-1 14-21-1ZM19 15a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm2-4h1',
};

function ExperienceSketch({ category }) {
  return <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"
    strokeLinecap="round" aria-hidden="true"><path d={experienceSketches[category] || experienceSketches['']} /></svg>;
}

function experienceLabel(id) {
  return ({ 'am-thuc': 'Ẩm thực', trekking: 'Trekking' })[id] || experienceCategories[id]?.[0];
}

function ExperiencePostcard({ homes, item, saved, toggle }) {
  const path = '/trai-nghiem/' + item.slug;
  const summary = proximitySummary(item, homes);
  return <article className="hl-postcard">
    <div className="hl-postcard-photo">
      {item.image ? <DestinationMedia place={item} icon={experienceCategories[item.category]?.[1]} /> :
        <div className="place-media hl-postcard-art"><ExperienceSketch category={item.category} /></div>}
      <span className="hl-postcard-stamp"><ExperienceSketch category={item.category} />{experienceLabel(item.category)}</span>
      <Favorite name={item.name} pressed={saved.includes(path)} onClick={() => toggle(path)} />
    </div>
    <div className="hl-postcard-body">
      <h3><Link to={path} className="card-link">{item.name}</Link></h3>
      {item.bestTime && <p><Icon name="calendar" size={16} />{item.bestTime}</p>}
      <NearbyLink place={item} summary={summary} />
      <footer>
        <span><Icon name="pin" size={16} />{item.area}</span>
        <span className="hl-postcard-cta" aria-hidden="true">Xem chi tiết <Icon name="arrow" size={15} /></span>
      </footer>
      <NearbyStrip place={item} summary={summary} />
    </div>
  </article>;
}

export function ExperienceRail({ homes, items, saved, toggle }) {
  const drag = useRef(null);
  const [category, setCategory] = useState('');
  const rail = useReveal(':scope > div', items, category);
  const [edges, setEdges] = useState({ start: true, end: false });
  const options = Object.keys(experienceCategories)
    .map(id => ({ id, count: id ? items.filter(item => item.category === id).length : items.length }))
    .filter(option => option.count);
  const shown = items.filter(item => !category || item.category === category)
    .sort((a, b) => hasImage(a) - hasImage(b));
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    function update() {
      const start = el.scrollLeft < 2;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
      setEdges(prev => prev.start === start && prev.end === end ? prev : { start, end });
    }
    drag.current = null;
    const resize = new ResizeObserver(update);
    resize.observe(el);
    el.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      resize.disconnect();
      el.removeEventListener('scroll', update);
    };
  }, [shown.length, category]);
  function move(direction) {
    const el = rail.current;
    const step = el.children[1].offsetLeft - el.children[0].offsetLeft;
    el.scrollBy({ left: direction * step });
  }
  function startDrag(event) {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('button, .photo-credit')) return;
    drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
  }
  function onDrag(event) {
    const start = drag.current;
    if (!start || event.pointerType !== 'mouse' || event.buttons !== 1) return;
    const dx = event.clientX - start.x;
    const el = event.currentTarget;
    if (!el.hasPointerCapture(event.pointerId)) {
      if (Math.abs(dx) < 6) return;
      el.setPointerCapture(event.pointerId);
      el.dataset.dragging = 'true';
    }
    el.scrollLeft = start.left - dx;
  }
  function stopDrag(event) {
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
  }
  if (!items.length) return <p className="hl-state">Chưa có trải nghiệm nào.</p>;
  return <>
    <div className="hl-toolbar hl-reveal">
      <GuideFlight className="hl-experience-flight" />
      <div className="hl-stickers" role="group" aria-label="Lọc trải nghiệm">
        {options.map(({ id, count }) => <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)}>
          <ExperienceSketch category={id} />{experienceLabel(id)}<small>{count}</small>
        </button>)}
      </div>
      {shown.length > 1 && !(edges.start && edges.end) && <div className="hl-paging">
        <button type="button" aria-label="Trải nghiệm trước" disabled={edges.start} onClick={() => move(-1)}><Icon name="chevron" size={20} /></button>
        <button type="button" aria-label="Trải nghiệm tiếp theo" disabled={edges.end} onClick={() => move(1)}><Icon name="chevron" size={20} /></button>
      </div>}
    </div>
    <div className="hl-rail-wrap">
      <div className="hl-rail" ref={rail} role="region" aria-label="Danh sách trải nghiệm" tabIndex={0} key={category}
        data-count={shown.length} onDragStart={event => event.preventDefault()} onPointerDown={startDrag}
        onPointerMove={onDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}>
        {shown.map(item => <div key={item.slug}><ExperiencePostcard homes={homes} item={item} saved={saved} toggle={toggle} /></div>)}
      </div>
    </div>
  </>;
}

/* ——— Banner đặt chỗ ——— */
const steps = [
  ['pin', 'Chọn khu vực', 'Lọc homestay theo khu vực, số khách và tiện nghi.'],
  ['bed', 'Xem kỹ chỗ ở', 'Ảnh, tiện nghi, giá phòng và vị trí trên bản đồ.'],
  ['check', 'Liên hệ chủ nhà', 'Nhắn tin hoặc gửi yêu cầu đặt chỗ và xem trạng thái xác nhận.'],
];

export function BookingBanner({ areas = [] }) {
  const ref = useReveal('.hl-banner-copy, .hl-steps h3, .hl-steps li');
  const total = areas.reduce((sum, area) => sum + area.count, 0);
  return <section className="hl-banner" ref={ref} aria-label="Tìm homestay">
    <span className="dd-photo-paper" aria-hidden="true"><span className="dd-scenes" /></span>
    <div className="hl-banner-copy">
      <h2>Bạn muốn nghỉ ở đâu tại <mark>Hà Giang?</mark></h2>
      {total > 0 && <p>{total} homestay ở {areas.length} khu vực, từ thành phố Hà Giang lên tới Lũng Cú.</p>}
      {areas.length > 0 && <nav className="hl-banner-areas" aria-label="Khu vực">
        {areas.map(area => <Link key={area.id} to={'/homestay?area=' + area.id}>{area.name}</Link>)}
      </nav>}
      <Link className="hl-banner-cta" to="/homestay"><Icon name="search" size={18} />Tìm homestay</Link>
    </div>
    <div className="hl-steps">
      <h3>Gửi yêu cầu trong 3 bước</h3>
      <ol>{steps.map(([icon, title, detail]) => <li key={title}>
        <span className="hl-step-icon"><Icon name={icon} size={18} /></span>
        <div><h4>{title}</h4><p>{detail}</p></div>
      </li>)}</ol>
    </div>
  </section>;
}
