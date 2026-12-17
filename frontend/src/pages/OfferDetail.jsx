import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { offerApi } from '../api/client';
import useResource from '../api/useResource';
import usePageTitle from '../hooks/usePageTitle';
import Icon from '../components/Icon';
import DestinationMedia from '../components/DestinationMedia';
import OfferGallery from '../components/OfferGallery';
import OfferBooking from '../components/OfferBooking';
import { TileMap } from '../components/StayMap';
import { Amenities } from '../components/StayCard';
import OfferCard from '../components/OfferCard';

function IconList({ items, icon = 'check' }) {
  return <ul className="od-list">{items.map(text =>
    <li key={text}><Icon name={icon} /><span>{text}</span></li>)}</ul>;
}

function offerKind(item) {
  if (item.homestaySlug) return 'stay';
  if (item.tourSlug) return 'tour';
  return item.priceUnit === 'đêm' ? 'stay' : 'tour';
}

const stayTabs = [
  ['intro', 'Giới thiệu', 'info'], ['stay', 'Nơi ở', 'bed'], ['amenities', 'Tiện ích', 'layers'],
  ['location', 'Vị trí', 'pin'], ['policies', 'Chính sách', 'document'],
];

const tourTabs = [
  ['intro', 'Giới thiệu', 'info'], ['itinerary', 'Lịch trình', 'calendar'],
  ['includes', 'Bao gồm', 'layers'], ['excludes', 'Không bao gồm', 'exclude'], ['policies', 'Chính sách', 'document'],
];

function Panel({ id, icon, title, children, action }) {
  return <section id={id && 'panel-' + id} tabIndex={id ? -1 : undefined} className="od-panel"
    aria-label={title}><div className="od-panel-head"><h2><Icon name={icon} />{title}</h2>{action}</div>{children}</section>;
}

function StayInfo({ home }) {
  const photos = [home.image, ...(home.gallery ?? [])].filter(Boolean);
  return <Panel id="stay" icon="bed" title="Nơi ở">
    <h3><Link to={'/homestays/' + home.slug}>{home.name}</Link></h3>
    <p>{home.address}</p><p>{home.description}</p>
    <ul className="od-stay-facts">
      {home.checkIn && <li>Nhận phòng từ {home.checkIn}</li>}
      {home.checkOut && <li>Trả phòng trước {home.checkOut}</li>}
      {home.maxGuests && <li>Tối đa {home.maxGuests} khách</li>}
    </ul>
    {photos.length > 0 && <figure className="od-stay-photos">
      <div>{photos.map((src, i) => <img key={src} src={src} loading="lazy" alt={home.name + ' – ảnh ' + (i + 1)} />)}</div>
      {home.sourceName && <figcaption>Thông tin và ảnh tham khảo từ <a href={home.source} target="_blank" rel="noreferrer">{home.sourceName}</a></figcaption>}
    </figure>}
  </Panel>;
}

function TourItinerary({ item }) {
  return <Panel id="itinerary" icon="calendar" title={'Lịch trình nổi bật: ' + item.duration}>
    <ol className="od-days">{item.itinerary.map((day, i) => {
      const photo = day.destinations.find(place => place.image && place.credit);
      return <li key={day.title}><div><b>Ngày {i + 1}</b><h3>{day.title}</h3><p>{day.stops.join(' ')}</p></div>
        {photo && <DestinationMedia place={photo} />}</li>;
    })}</ol>
  </Panel>;
}

function TourPlaces({ item }) {
  const places = [...new Map(item.itinerary.flatMap(day => day.destinations).map(place => [place.slug, place])).values()];
  return <Panel icon="map" title="Điểm tham quan trong hành trình" action={<Link to="/diem-den">Xem chi tiết →</Link>}>
    {places.length ? <div className="od-places">{places.map(place => <article key={place.slug}>
      {place.image && place.credit && <DestinationMedia place={place} />}
      <h3><Link to={'/diem-den/' + place.slug}>{place.name}</Link></h3><p>{place.summary}</p>
    </article>)}</div> : <p>Chưa có điểm tham quan cụ thể trong lịch trình.</p>}
  </Panel>;
}

function OfferContent({ item, stay }) {
  const home = item.homestay;
  return <div className="od-sections">
    <div className="od-pair">
      <Panel id="intro" icon="info" title={'Giới thiệu ' + (item.type === 'combo' ? 'combo' : 'ưu đãi')}>
        {item.intro.map(text => <p key={text}>{text}</p>)}
        {!!item.features?.length && <ul className="od-features">{item.features.map(feature => <li key={feature.title}>
          <Icon name={feature.icon} /><b>{feature.title}</b><span>{feature.text}</span>
        </li>)}</ul>}
      </Panel>
      {stay ? home && <StayInfo home={home} /> : <TourItinerary item={item} />}
    </div>
    {stay && !!home?.amenities?.length && <Panel id="amenities" icon="layers" title="Tiện ích">
      <Amenities items={home.amenities} />
    </Panel>}
    <div className="od-services">
      {stay ? <Panel id="location" icon="pin" title="Vị trí">
        <p>{home?.address || home?.area}</p>
        {Number.isFinite(home?.lat) && Number.isFinite(home?.lng) && <>
          {home.coordsApprox && <p>Vị trí gần đúng</p>}
          <TileMap homes={[home]} />
        </>}
      </Panel> : <TourPlaces item={item} />}
      <Panel id="includes" icon="layers" title="Dịch vụ bao gồm"><IconList items={item.includes} /></Panel>
      <div className="od-terms"><Panel id="excludes" icon="exclude" title="Không bao gồm"><IconList items={item.excludes} icon="x" /></Panel>
        <Panel id="policies" icon="document" title="Chính sách đặt/huỷ">
          <ul className="od-policy"><li><b>Điều kiện áp dụng</b><ul>{item.policies.map(text => <li key={text}>{text}</li>)}</ul></li>
            <li><b>Đặt cọc / Thanh toán còn lại / Huỷ {stay ? 'phòng' : 'tour'}</b>
              <p>Chưa có thông tin trong bản demo.</p></li></ul>
        </Panel>
      </div>
    </div>
    <Panel icon="star" title="Đánh giá khách hàng"><div className="od-review">
      <p>Chưa có đánh giá — đây là ưu đãi minh hoạ trong bản demo</p>
      {item.homestaySlug ? <Link className="od-secondary" to={'/homestays/' + item.homestaySlug}>Xem homestay liên quan</Link>
        : <Link className="od-secondary" to="/uu-dai">Xem các ưu đãi khác</Link>}
    </div></Panel>
  </div>;
}

function OfferTabs({ item, stay }) {
  const sections = stay ? stayTabs : tourTabs;
  const visible = ([id]) => (id !== 'stay' || item.homestay) && (id !== 'amenities' || item.homestay?.amenities?.length);
  const [active, setActive] = useState('intro');
  const preferred = useRef('intro');
  const nav = useRef(null);
  useEffect(() => {
    const panels = sections.map(([id]) => document.getElementById('panel-' + id)).filter(Boolean);
    function sync() {
      const line = nav.current.getBoundingClientRect().height + 18;
      let nearest = -Infinity;
      let current = 'intro';
      for (const panel of panels) {
        const top = panel.getBoundingClientRect().top;
        const id = panel.id.slice(6);
        if (top <= line && (top > nearest || (top === nearest && id === preferred.current))) {
          nearest = top;
          current = id;
        }
      }
      setActive(current);
    }
    sync();
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    return () => {
      window.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [sections]);
  useEffect(() => {
    const link = nav.current.querySelector('[aria-current]');
    if (link) nav.current.scrollLeft += link.getBoundingClientRect().left
      - nav.current.getBoundingClientRect().left - (nav.current.clientWidth - link.offsetWidth) / 2;
  }, [active]);

  function jump(event, key) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    preferred.current = key;
    setActive(key);
    const panel = document.getElementById('panel-' + key);
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  return <div className="od-details">
    <nav className="od-tabs" ref={nav} aria-label="Các mục chi tiết ưu đãi">
      {sections.filter(visible).map(([key, label, icon]) => <a key={key} href={'#panel-' + key}
        aria-current={active === key ? 'location' : undefined} onClick={event => jump(event, key)}><Icon name={icon} size={16} />{label}</a>)}
    </nav>
    <OfferContent item={item} stay={stay} />
  </div>;
}

function OfferSidebar({ item, stay, favorites, toggle }) {
  const hotline = stay ? item.homestay?.hotline : item.hotline;
  const phone = hotline?.replace(/[^+0-9]/g, '');
  return <aside className="od-aside" aria-label="Thông tin đặt ưu đãi">
    <OfferBooking item={item} stay={stay} saved={!!favorites?.[item.slug]} toggle={toggle} hotline={hotline} />
    <section className="od-highlights"><h2><Icon name="star" size={30} />Điểm nổi bật</h2>
      <IconList items={item.highlights} /></section>
    <section className="od-panel"><h2><Icon name="headset" />Cần tư vấn thêm?</h2>
      <p>{phone ? 'Trao đổi trực tiếp với homestay về nơi ở và lịch trình của bạn.' : stay ? 'Xem thông tin chi tiết về nơi ở.' : 'Xem thông tin chi tiết của hành trình liên quan.'}</p>
      <div className="od-contact">{phone ? <><a className="od-secondary" href={'tel:' + phone}>Gọi {hotline}</a>
        <a className="od-secondary" href={'https://zalo.me/' + phone.replace(/^\+/, '')}>Chat qua Zalo</a></>
        : item.homestaySlug ? <Link className="od-secondary" to={'/homestays/' + item.homestaySlug}>Xem homestay</Link>
        : <Link className="od-secondary" to={'/tour/' + item.tourSlug}>Xem tour liên quan</Link>}</div>
    </section>
    <div className="od-trust">{[stay ? ['bed','Thông tin nơi ở'] : ['map','Lịch trình từng ngày'],['info','Giá ghi rõ đơn vị'],['camera','Ảnh có ghi nguồn']].map(([icon,text]) =>
      <span key={icon}><Icon name={icon} size={18} />{text}</span>)}</div>
  </aside>;
}

export default function OfferDetail({ favorites, toggle }) {
  const { slug } = useParams();
  const { state } = useLocation();
  const load = useCallback(signal => offerApi.detail(slug, signal), [slug]);
  const { data: item, loading, error, retry } = useResource(load);
  usePageTitle(item?.title);
  const stay = item && offerKind(item) === 'stay';
  return <main className="places offer-detail">
    <nav className="place-crumb" aria-label="Đường dẫn"><Link to="/"><Icon name="home" size={18} />Trang chủ</Link>
      <span aria-hidden="true">›</span><Link to={{ pathname: '/uu-dai', search: state?.search }}>Ưu đãi</Link>
      {item && <><span aria-hidden="true">›</span><span aria-current="page">{item.title}</span></>}</nav>
    {loading && <p role="status">Đang tải ưu đãi…</p>}
    {error && <p role="alert">{error.response?.status === 404 ? 'Không tìm thấy ưu đãi.' : <>Chưa tải được ưu đãi. <button onClick={retry}>Thử lại</button></>}</p>}
    {item && <><div className="od-layout" key={item.slug}>
      <div className="od-lead"><header className="od-title"><div className="od-signature" aria-hidden="true"><b>Hà Giang</b>Hành trình<br />của những trải nghiệm thật
        <svg viewBox="0 0 140 10"><path d="M2 8Q66 -2 138 5" fill="none" stroke="currentColor" strokeWidth="2" /></svg></div>
        <span className="od-type"><Icon name={stay ? 'bed' : 'flag'} size={15} />{stay ? 'Ưu đãi homestay' : item.type === 'theo-mua' ? 'Tour theo mùa' : 'Gói tour'}</span>{item.demo && <small className="od-demo">Minh hoạ</small>}
        <h1>{item.title}</h1><p>{stay && item.homestay ? [item.homestay.name, item.homestay.area].filter(Boolean).join(' · ') : item.subtitle}</p></header>
        <OfferGallery photos={item.gallery} title={item.title} />
      </div>
      <OfferTabs item={item} stay={stay} /><OfferSidebar item={item} stay={stay} favorites={favorites} toggle={toggle} />
    </div>
    {item.related.length > 0 && <section className="od-related"><h2>Ưu đãi khác</h2>
      <div className="place-grid">{item.related.map(other => <OfferCard key={other.slug} item={other}
        search={state?.search} saved={!!favorites?.[other.slug]} toggle={toggle} />)}</div>
    </section>}
    </>}
  </main>;
}
