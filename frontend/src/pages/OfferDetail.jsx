import { useCallback, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { offerApi } from '../api/client';
import useResource from '../api/useResource';
import usePageTitle from '../hooks/usePageTitle';
import Icon from '../components/Icon';
import OfferGallery from '../components/OfferGallery';
import { DemoNotice, OfferPrice, offerTypes } from '../components/OfferCard';

function IconList({ items, icon = 'check' }) {
  return <ul className="od-list">{items.map(text =>
    <li key={text}><Icon name={icon} /><span>{text}</span></li>)}</ul>;
}

function OfferTabs({ item }) {
  const [active, setActive] = useState('intro');
  const buttons = useRef({});
  const itinerary = item.tour?.itinerary;
  const tabs = [
    ['intro', 'Giới thiệu', 'info'],
    ...(itinerary?.length ? [['itinerary', 'Lịch trình', 'map']] : []),
    ['includes', 'Bao gồm', 'check'], ['excludes', 'Không bao gồm', 'x'], ['policies', 'Chính sách', 'ticket'],
  ];

  function navigate(event, index) {
    const positions = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0, End: tabs.length - 1,
    };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    const [key] = tabs[positions[event.key]];
    setActive(key);
    buttons.current[key].focus();
  }

  return <div className="od-details">
    <div className="od-tabs" role="tablist" aria-label="Chi tiết ưu đãi">
      {tabs.map(([key, label], index) => <button key={key} id={'tab-' + key} role="tab"
        ref={node => { buttons.current[key] = node; }}
        aria-controls={'panel-' + key} aria-selected={active === key} tabIndex={active === key ? 0 : -1}
        onClick={() => setActive(key)} onKeyDown={event => navigate(event, index)}>{label}</button>)}
    </div>
    {tabs.map(([key, label, icon]) => <section key={key} id={'panel-' + key} role="tabpanel"
      aria-labelledby={'tab-' + key} hidden={active !== key} tabIndex={0} className="od-panel">
      <h2><Icon name={icon} size={28} />{key === 'intro' ? 'Giới thiệu ' + (item.type === 'combo' ? 'combo' : 'ưu đãi') : label}</h2>
      {key === 'intro' ? <>
        {item.intro.map(text => <p key={text}>{text}</p>)}
        <ul className="od-features">{item.features.map(feature => <li key={feature.title}>
          <Icon name={feature.icon} size={32} /><span><b>{feature.title}</b>{feature.text}</span>
        </li>)}</ul>
      </> : key === 'itinerary' ? <ol className="od-days">{itinerary.map((day, i) =>
        <li key={day}><b>Ngày {i + 1}</b><p>{day}</p></li>)}</ol>
        : <IconList items={item[key]} icon={key === 'excludes' ? 'x' : 'check'} />}
    </section>)}
  </div>;
}

function Booking({ item, favorites = {}, toggle }) {
  const saved = !!favorites[item.slug];
  const path = item.tourSlug ? '/tour/' + item.tourSlug : '/homestays/' + item.homestaySlug;
  const facts = [
    ['calendar', 'Thời gian', item.duration], ['users', 'Số người', item.groupSize],
    ['pin', 'Điểm khởi hành', item.departure], ['car', 'Di chuyển', item.transport],
  ];
  return <aside className="od-aside" aria-label="Thông tin đặt ưu đãi">
    <div className="od-booking">
      <div className="od-discount"><Icon name="ticket" size={40} /><div><strong>Giảm {item.discountPercent}%</strong>
        <p>Ưu đãi có hạn đến <time dateTime={item.validTo}>{item.validTo.split('-').reverse().join('/')}</time></p>
      </div></div>
      <OfferPrice item={item} />
      <dl>{facts.filter(([, , value]) => value).map(([icon, label, value]) => <div key={label}>
        <dt><Icon name={icon} size={22} />{label}:</dt><dd>{value}</dd>
      </div>)}</dl>
      <Link className="green od-book" to={path}>Đặt ngay</Link>
      <button className="od-save" aria-pressed={saved} onClick={() => toggle?.(item)}><Icon name="heart" />{saved ? 'Đã lưu' : 'Lưu ưu đãi'}</button>
    </div>
    <section className="od-highlights"><h2><Icon name="star" size={30} />Điểm nổi bật</h2>
      <IconList items={item.highlights} /></section>
  </aside>;
}

export default function OfferDetail({ favorites, toggle }) {
  const { slug } = useParams();
  const { state } = useLocation();
  const load = useCallback(signal => offerApi.detail(slug, signal), [slug]);
  const { data: item, loading, error, retry } = useResource(load);
  usePageTitle(item?.title);
  return <main className="places offer-detail">
    <nav className="place-crumb" aria-label="Đường dẫn"><Link to="/"><Icon name="home" size={18} />Trang chủ</Link>
      <span aria-hidden="true">›</span><Link to={{ pathname: '/uu-dai', search: state?.search }}>Ưu đãi</Link>
      {item && <><span aria-hidden="true">›</span><span aria-current="page">{item.title}</span></>}</nav>
    {loading && <p role="status">Đang tải ưu đãi…</p>}
    {error && <p role="alert">{error.response?.status === 404 ? 'Không tìm thấy ưu đãi.' : <>Chưa tải được ưu đãi. <button onClick={retry}>Thử lại</button></>}</p>}
    {item && <div className="od-layout" key={item.slug}>
      <div className="od-lead"><header><span className="od-type">{offerTypes[item.type]?.[0]}</span>
        <h1>{item.title}</h1><p>{item.subtitle}</p>{item.demo && <DemoNotice />}</header>
        <OfferGallery photos={item.gallery} title={item.title} />
      </div>
      <Booking item={item} favorites={favorites} toggle={toggle} /><OfferTabs item={item} />
    </div>}
  </main>;
}
