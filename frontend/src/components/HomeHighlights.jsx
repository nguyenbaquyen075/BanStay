import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ExperienceCard, { experienceCategories } from './ExperienceCard';
import OfferCard, { DemoNotice } from './OfferCard';
import DestinationMedia, { categories, placeTypes } from './DestinationMedia';
import PhotoCredit from './PhotoCredit';
import Icon from './Icon';
import useReveal from '../hooks/useReveal';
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

// Ảnh thật luôn có ghi nguồn; mục chỉ có đường dẫn ảnh mà thiếu credit coi như chưa có ảnh.
const hasImage = item => (item.image && item.credit ? 0 : 1);

function PlaceImage({ place, size }) {
  const [failed, setFailed] = useState(null);
  if (place.image && place.image !== failed) {
    return <img src={place.image} alt="" loading="lazy" onError={() => setFailed(place.image)} />;
  }
  return <span className="hl-place-blank"><Icon name={categories[place.category]?.[1] || 'mountain'} size={size} /></span>;
}

export function Section({ id, title, label = title, description, to, more = 'Xem tất cả', resource, tools, className = '', children }) {
  const ref = useReveal('.hl-heading, .hl-reveal', resource?.data);
  const state = !resource ? null : resource.loading ? <p className="hl-state" role="status">Đang tải…</p> :
    resource.error ? <p className="hl-state" role="alert">Chưa tải được dữ liệu. <button onClick={resource.retry}>Thử lại</button></p> : null;
  return <section id={id} ref={ref} className={'hl-section ' + className} aria-label={label}>
    <header className="hl-heading">
      <div className="hl-title"><h2>{title}</h2>{description && <p>{description}</p>}</div>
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
    const cover = inArea.find(home => home.image);
    const prices = inArea.map(home => home.price).filter(Boolean);
    return { ...area, cover, faces: inArea.filter(home => home.image).slice(0, 3), from: prices.length ? Math.min(...prices) : null };
  }), [areas, homes]);
  return <div className="hl-areas">{tiles.map(area =>
    <article className="hl-area hl-reveal" key={area.id}>
      <Link to={'/homestay?area=' + area.id} aria-label={`Homestay ở ${area.name}: ${area.count} chỗ nghỉ`}>
        {area.cover ? <img src={area.cover.image} alt="" loading="lazy" /> : <span className="hl-area-blank"><Icon name="mountain" size={32} /></span>}
        <div className="hl-area-copy">
          <h3>{area.name}</h3>
          <p className="hl-area-count"><span className="hl-area-faces" aria-hidden="true">{area.faces.map(home =>
            <img key={home.slug} src={home.image} alt="" loading="lazy" />)}</span>{area.count} homestay</p>
          {area.from && <p className="hl-area-price">Từ <b>{formatNumber(area.from)}đ</b> / đêm</p>}
        </div>
        <span className="hl-area-go" aria-hidden="true"><Icon name="arrow" size={18} /></span>
      </Link>
      {area.cover && <PhotoCredit photo={{ credit: area.cover.sourceName || 'MIA.vn', creditUrl: area.cover.source }} />}
    </article>
  )}</div>;
}

/* ——— Điểm đến nổi bật ——— */
function PlaceTile({ place, lead, saved, toggle, children }) {
  return <article className={'hl-place' + (lead ? ' is-lead' : '')}>
    <PlaceImage place={place} size={lead ? 44 : 30} />
    <div className="hl-place-copy">
      <span className="hl-place-type">{placeTypes[place.types?.[0]]?.[0] || categories[place.category]?.[0]}</span>
      <h3>{place.name}</h3>
      <p className="hl-place-area"><Icon name="pin" size={14} />{place.area}</p>
      {lead && <p className="hl-place-summary">{place.summary}</p>}
      {lead && place.bestTime && <p className="hl-place-time"><Icon name="calendar" size={14} />{place.bestTime}</p>}
    </div>
    <Link to={'/diem-den/' + place.slug} className="hl-cover" aria-label={'Xem ' + place.name} />
    <Favorite name={place.name} pressed={saved.includes(place.slug)} onClick={() => toggle(place.slug)} />
    {hasImage(place) === 0 && <PhotoCredit photo={place} />}
    {children}
  </article>;
}

export function DestinationMosaic({ items }) {
  const [category, setCategory] = useState('');
  const [turn, setTurn] = useState(0);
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
    {lead && <div className={'hl-mosaic count-' + (smalls.length + 1)} key={category}>
      <PlaceTile key={lead.slug} place={lead} lead saved={saved} toggle={toggle}>
        {leads.length > 1 && <div className="hl-story" role="group" aria-label="Chọn điểm đến nổi bật">
          {leads.map((place, index) => <button key={place.slug} type="button" aria-label={'Xem ' + place.name}
            aria-current={index === turn % leads.length} onClick={() => setTurn(index)}>
            {index === turn % leads.length && <i onAnimationEnd={() => setTurn(value => (value + 1) % leads.length)} />}
          </button>)}
        </div>}
      </PlaceTile>
      {smalls.map(place => <PlaceTile key={place.slug} place={place} saved={saved} toggle={toggle} />)}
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
  { id: 'hoa', months: [1, 3], name: 'Mùa hoa đào, hoa mận', place: 'cao-nguyen-da-dong-van',
    text: 'Đầu năm, hoa đào và hoa mận nở trắng hồng quanh các bản làng trên cao nguyên đá.',
    link: '/diem-den/cao-nguyen-da-dong-van', linkText: 'Cao nguyên đá Đồng Văn' },
  { id: 'nuoc', months: [4, 6], name: 'Mùa nước đổ', place: null,
    photo: { name: 'Hà Giang, tháng 5', image: '/images/places/ruong-nuoc-do-ha-giang.webp',
      credit: 'Quangpraha · CC0 · Wikimedia Commons',
      creditUrl: 'https://commons.wikimedia.org/wiki/File:Terraced_paddy_fields,_Ha_Giang,_Vietnam.jpg' },
    text: 'Ruộng bậc thang được dẫn nước để cấy lúa. Những thửa ruộng đầy nước uốn theo sườn núi, sáng loáng như gương lúc hoàng hôn.',
    link: '/diem-den/ruong-bac-thang-hoang-su-phi', linkText: 'Ruộng bậc thang Hoàng Su Phì' },
  { id: 'lua', months: [9, 10], name: 'Mùa lúa chín', place: 'ruong-bac-thang-hoang-su-phi',
    text: 'Lúa trên những thửa ruộng bậc thang chuyển vàng, rõ nhất ở vùng Hoàng Su Phì.',
    link: '/trai-nghiem/mua-vang-hoang-su-phi', linkText: 'Trải nghiệm mùa vàng Hoàng Su Phì' },
  { id: 'tgm', months: [10, 12], name: 'Mùa hoa tam giác mạch', place: 'lang-van-hoa-lung-cam',
    text: 'Hoa tam giác mạch hồng, trắng phủ các triền đồi quanh Lũng Cẩm và Sủng Là.',
    link: '/trai-nghiem/ngam-hoa-tam-giac-mach-o-sung-la', linkText: 'Ngắm hoa tam giác mạch ở Sủng Là' },
];

function seasonFor(month) {
  const now = seasons.filter(season => month >= season.months[0] && month <= season.months[1]);
  if (now.length) return now[now.length - 1];
  return seasons.find(season => season.months[0] > month) || seasons[0];
}

export function SeasonCalendar({ places }) {
  const month = new Date().getMonth() + 1;
  const [active, setActive] = useState(() => seasonFor(month).id);
  const season = seasons.find(item => item.id === active);
  const photo = season.photo || places.find(place => place.slug === season.place && hasImage(place) === 0);
  const ref = useReveal('.hl-season-card');
  return <div className="hl-seasons" ref={ref}>
    <div className="hl-calendar" style={{ '--now': month }}>
      <div className="hl-months" aria-hidden="true">{Array.from({ length: 12 }, (_, index) =>
        <span key={index} className={index + 1 === month ? 'is-now' : ''}>T{index + 1}</span>)}</div>
      <span className="hl-now" aria-hidden="true"><b>Tháng này</b></span>
      <div className="hl-bars" role="group" aria-label="Các mùa trong năm">{seasons.map(item =>
        <button key={item.id} type="button" aria-pressed={item.id === active} className={'is-' + item.id}
          style={{ gridColumn: `${item.months[0]} / ${item.months[1] + 1}` }} onClick={() => setActive(item.id)}>
          {item.name}<small>Tháng {item.months[0]}–{item.months[1]}</small>
        </button>)}</div>
    </div>
    <article className={'hl-season-card is-' + season.id} key={season.id}>
      <div className="hl-season-media">
        {photo ? <img src={photo.image} alt="" /> : <span className="hl-season-art" />}
        {photo ? <span className="hl-season-place"><Icon name="pin" size={13} />Ảnh: {photo.name}</span> :
          <span className="hl-season-place"><Icon name="waves" size={13} />Hình minh hoạ</span>}
        {photo && <PhotoCredit photo={photo} />}
      </div>
      <div className="hl-season-copy">
        <span className="hl-season-when"><Icon name="calendar" size={15} />Tháng {season.months[0]}–{season.months[1]}
          {month >= season.months[0] && month <= season.months[1] && <b>Đang vào mùa</b>}</span>
        <h3>{season.name}</h3>
        <p>{season.text}</p>
        <Link to={season.link} className="hl-season-link">{season.linkText}<Icon name="arrow" size={16} /></Link>
      </div>
    </article>
  </div>;
}

/* ——— Trải nghiệm ——— */
export function ExperienceRail({ items, saved, toggle }) {
  const rail = useRef(null);
  const [category, setCategory] = useState('');
  const [edges, setEdges] = useState({ start: true, end: false });
  const options = Object.entries(experienceCategories)
    .map(([id, [name, icon]]) => [id, name, icon, id ? items.filter(item => item.category === id).length : items.length])
    .filter(option => option[3] > 0);
  const shown = items.filter(item => !category || item.category === category)
    .map((item, index) => [item, index]).sort((a, b) => hasImage(a[0]) - hasImage(b[0]) || a[1] - b[1]).map(([item]) => item);
  useEffect(() => {
    const el = rail.current;
    function update() {
      setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
    }
    el.scrollLeft = 0;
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
    rail.current.scrollBy({ left: direction * rail.current.clientWidth * 0.75 });
  }
  return <>
    <div className="hl-toolbar">
      <Chips label="Lọc trải nghiệm" options={options} value={category} onChange={setCategory} />
      {!(edges.start && edges.end) && <div className="hl-paging">
        <button type="button" aria-label="Trải nghiệm trước" disabled={edges.start} onClick={() => move(-1)}><Icon name="arrow" size={18} /></button>
        <button type="button" aria-label="Trải nghiệm tiếp theo" disabled={edges.end} onClick={() => move(1)}><Icon name="arrow" size={18} /></button>
      </div>}
    </div>
    <div className="hl-rail-wrap" data-start={edges.start} data-end={edges.end}>
      <div className="hl-rail" ref={rail} role="region" aria-label="Danh sách trải nghiệm" tabIndex={0} key={category}>
        {shown.map(item => <ExperienceCard key={item.slug} item={item} saved={saved} toggle={toggle} />)}
      </div>
    </div>
  </>;
}

/* ——— Tour gợi ý ——— */
export function TourGrid({ items, saved, toggle }) {
  return <div className="hl-tours">{items.map(item => {
    const path = '/tour/' + item.slug;
    const stops = item.destinations || [];
    const visible = stops.length > 4 ? [...stops.slice(0, 3), stops[stops.length - 1]] : stops;
    const hidden = stops.length - visible.length;
    return <article className="hl-tour hl-reveal" key={path}>
      <div className="hl-tour-media">
        <DestinationMedia place={item} />
        <span className="hl-tour-badge"><Icon name="calendar" size={14} />{item.duration}</span>
        <Favorite name={item.name} pressed={saved.includes(path)} onClick={() => toggle(path)} />
      </div>
      <div className="hl-tour-body">
        <h3><Link to={path} className="card-link">{item.name}</Link></h3>
        <ol className="hl-route" aria-label="Điểm dừng">
          {visible.map((stop, index) => <li key={stop.slug}>
            {stop.name}
            {hidden > 0 && index === 2 && <small>+{hidden} điểm dừng khác</small>}
          </li>)}
        </ol>
        <footer>
          <span><Icon name="car" size={15} />{item.transport}</span>
          <span className="hl-tour-cta" aria-hidden="true">Xem lịch trình <Icon name="arrow" size={15} /></span>
        </footer>
      </div>
    </article>;
  })}</div>;
}

/* ——— Ưu đãi ——— */
export function OfferGrid({ items, saved, toggle }) {
  return <><div className="hl-offers">{items.map(item => {
    const cover = item.gallery?.find(photo => photo.src === item.image);
    const card = cover?.credit ? { ...item, credit: cover.credit, creditUrl: cover.creditUrl } : item;
    return <div className="hl-reveal" key={item.slug}>
      <OfferCard item={card} saved={!!saved[item.slug]} toggle={() => toggle(item)} />
    </div>;
  })}</div>{items.some(item => item.demo) && <DemoNotice />}</>;
}

export function maxDiscount(items = []) {
  return items.reduce((max, item) => Math.max(max, item.discountPercent || 0), 0);
}

/* ——— Banner đặt chỗ ——— */
const steps = [
  ['pin', 'Chọn khu vực', 'Lọc homestay theo khu vực, số khách và tiện nghi.'],
  ['bed', 'Xem kỹ chỗ ở', 'Ảnh, tiện nghi, giá phòng và vị trí trên bản đồ.'],
  ['check', 'Liên hệ chủ nhà', 'Gọi hotline để hỏi phòng trống và giữ chỗ.'],
];

export function BookingBanner({ areas = [] }) {
  const ref = useReveal('.hl-banner-copy, .hl-steps');
  const total = areas.reduce((sum, area) => sum + area.count, 0);
  return <section className="hl-banner" ref={ref} aria-label="Tìm homestay">
    <div className="hl-banner-copy">
      <h2>Bạn muốn nghỉ ở đâu tại Hà Giang?</h2>
      {total > 0 && <p>{total} homestay ở {areas.length} khu vực, từ thành phố Hà Giang lên tới Lũng Cú.</p>}
      {areas.length > 0 && <nav className="hl-banner-areas" aria-label="Khu vực">
        {areas.map(area => <Link key={area.id} to={'/homestay?area=' + area.id}>{area.name}</Link>)}
      </nav>}
      <Link className="hl-banner-cta" to="/homestay"><Icon name="search" size={18} />Tìm homestay</Link>
    </div>
    <div className="hl-steps">
      <h3>Đặt chỗ trong 3 bước</h3>
      <ol>{steps.map(([icon, title, detail]) => <li key={title}>
        <span className="hl-step-icon"><Icon name={icon} size={18} /></span>
        <div><h4>{title}</h4><p>{detail}</p></div>
      </li>)}</ol>
    </div>
    <PhotoCredit photo={{ credit: 'NKSTTSSHNVN · CC BY-SA 4.0 · Wikimedia Commons',
      creditUrl: 'https://commons.wikimedia.org/wiki/File:S%C3%B4ng_Nho_Qu%E1%BA%BF_2022_-_NKS.jpg' }} />
  </section>;
}
