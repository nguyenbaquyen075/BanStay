import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import Dialog from './Dialog';
import { placeTypes } from './DestinationMedia';
import { NearbyLink } from './NearbyHomes';
import { priceLabel, priceUnit } from './StayCard';
import TileLayer from './TileLayer';
import VietMapView, { hasVietMap } from './VietMapView';
import { mapAddress, pinLabels, placeLabels, spreadHomes } from './mapLabels';
import { located, radiusRing, RADIUS_KM } from '../lib/proximity';

function TouristPin() {
  return <i className="tourist-pin" aria-hidden="true">
    <svg width="30" height="38" viewBox="0 0 32 40">
      <path d="M16 39C14 36 1 24 1 16a15 15 0 1 1 30 0c0 8-13 20-15 23Z"
        fill="currentColor" stroke="white" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="6" fill="white" />
    </svg>
  </i>;
}

function MapCard({ homes, point, destination, search, close }) {
  const image = destination ? point.cardPhoto?.image || point.image : point.image;
  return <div className="tile-map__pop" aria-live="polite">
    {image && <img src={image} alt="" />}
    <div>
      <b>{point.name}</b>
      <small><Icon name="pin" size={13} /> {mapAddress(point)}</small>
      <small>{destination
        ? point.types.map(id => placeTypes[id]?.[0]).filter(Boolean).join(' · ')
        : (point.priceTo ? 'Từ ' : '') + priceLabel(point) + ' / ' + priceUnit(point)}</small>
      {destination && <NearbyLink place={point} homes={homes} />}
      {point.coordsApprox && <small>Vị trí gần đúng</small>}
      <Link to={destination ? '/diem-den/' + point.slug : '/homestays/' + point.slug +
        (point.selection ? '?' + new URLSearchParams(point.selection) : '')}
        state={destination ? { search } : undefined}>Xem chi tiết <Icon name="arrow" size={14} /></Link>
    </div>
    <button type="button" aria-label="Đóng thông tin" onClick={close}><Icon name="x" size={16} /></button>
  </div>;
}

function MapView({ homes, points, destination, search, selected, onSelect, hovered, mode, setMode, expanded, simple,
  sights = [], place, onPlace, showPlaces, onTogglePlaces, matches, viewResults }) {
  const camera = useRef(null);
  const [fallback, setFallback] = useState(false);
  const [highlight, setHighlight] = useState(null);
  const handleFailure = useCallback(() => setFallback(true), []);
  const Layer = simple || !hasVietMap || fallback ? TileLayer : VietMapView;
  const homestays = !destination && !simple;
  const allPins = useMemo(() => showPlaces ? [...points, ...sights] : points, [points, sights, showPlaces]);
  const ring = useMemo(() => place && radiusRing(place), [place]);
  const placeKey = place && 'place:' + place.slug;
  const active = points.find(p => p.slug === selected);
  function reset() {
    onSelect(null);
    if (place) onPlace(null);
    else camera.current?.fit();
  }
  function renderPins(projected, zoom, width, height, places = []) {
    const pins = place && matches ? spreadHomes(projected, width, height, placeKey) : projected;
    const labels = pinLabels(pins, zoom, width, height, selected, highlight || hovered, { showNames: homestays, placeKey });
    const names = placeLabels(places, pins, labels, width, height, selected, zoom);
    return <>
      {names.map(({ point, name, element, style }) => {
        const label = <span key={point.name} className={'tile-map__place' + (point.road ? ' is-road' : '')}
          style={style}>{name}</span>;
        return element ? createPortal(label, element, point.name) : label;
      })}
      {pins.map(({ point, x, y, element, dx = 0, dy = 0 }) => {
        const tourist = !!point.destination;
        const open = tourist ? point.slug === placeKey : point === active;
        const type = tourist ? ' is-tourist' : place && matches ? ' is-nearby' : '';
        const compact = homestays && zoom < 11 && !open;
        const label = labels.get(point.slug);
        const name = point.name.length > 20 ? point.name.replace(/ Homestay\b/i, '') : point.name;
        const position = element ? { left: dx, top: dy } : { left: x, top: y };
        const className = 'tile-map__pin' + type + (compact ? ' is-compact' : '')
          + (hovered === point.slug ? ' is-on' : '') + (open ? ' is-open' : '');
        const button = <button key={point.slug} type="button" style={position} className={className}
          aria-label={point.name} aria-pressed={open} title={point.name}
          onMouseEnter={() => setHighlight(point.slug)} onMouseLeave={() => setHighlight(null)}
          onFocus={() => setHighlight(point.slug)} onBlur={() => setHighlight(null)}
          onClick={() => tourist ? onPlace(open ? null : point.destination) : onSelect(open ? null : point)}>
          {(dx !== 0 || dy !== 0) && <i className="pin-leader" aria-hidden="true"
            style={{ width: Math.hypot(dx, dy), rotate: Math.atan2(-dy, -dx) + 'rad' }} />}
          {tourist ? <TouristPin /> : <span><Icon name={destination ? 'mountain' : 'home'} size={16} /></span>}
          {label && <strong aria-hidden="true" className={'tile-map__name' + (label.above ? ' is-above' : '')}
            style={{ marginLeft: label.offset, maxWidth: label.maxWidth }}>{name}</strong>}
        </button>;
        return element ? createPortal(button, element, point.slug) : button;
      })}
    </>;
  }

  if (!allPins.length && !sights.length) return <p className="vm-status">Chưa có vị trí phù hợp.</p>;
  const label = destination ? 'điểm đến' : 'homestay';
  return <>
    {/* Có những điểm rất gần nhau hoặc trùng hẳn tọa độ. */}
    {!simple && <select className="dd-map-select" aria-label={showPlaces ? 'Chọn homestay hoặc điểm du lịch trên bản đồ' : 'Chọn ' + label + ' trên bản đồ'}
      value={active?.slug || placeKey || ''} onChange={event => {
        const point = allPins.find(p => p.slug === event.target.value);
        if (point?.destination) onPlace(point.destination);
        else if (point) onSelect(point);
        else reset();
      }}>
      <option value="">{place ? 'Bỏ chọn điểm du lịch' : `Tất cả ${points.length} ${label}`}</option>
      {points.map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}
      {showPlaces && <optgroup label="Điểm du lịch">
        {sights.map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}
      </optgroup>}
    </select>}
    <div className="vm-wrap">
      {allPins.length ? <Layer ref={camera} points={allPins} ring={ring} active={active} renderPins={renderPins}
        mode={mode} onFailure={handleFailure} homestays={homestays} showRoute={expanded && !destination} />
        : <p className="vm-status">Chưa có vị trí phù hợp.</p>}
      {!!sights.length && <button type="button" className="tourist-toggle" role="switch"
        aria-checked={showPlaces} onClick={onTogglePlaces}>Điểm du lịch</button>}
      {!simple && <div className="vm-switch" role="group" aria-label="Kiểu bản đồ">
        <button type="button" aria-pressed={mode === 'hm'} onClick={() => setMode('hm')}>Vệ tinh</button>
        <button type="button" aria-pressed={mode === 'tm'} onClick={() => setMode('tm')}>Bản đồ</button>
      </div>}
      <div className="zoom">
        <button type="button" aria-label="Phóng to" onClick={() => camera.current?.zoomBy(1)}>+</button>
        <button type="button" aria-label="Thu nhỏ" onClick={() => camera.current?.zoomBy(-1)}>−</button>
        <button type="button" aria-label="Xem tất cả" title="Về vị trí ban đầu" onClick={reset}>
          <Icon name="expand" size={16} />
        </button>
      </div>
      {active && <MapCard homes={homes} point={active} destination={destination} search={search} close={() => onSelect(null)} />}
    </div>
    {place && expanded && <div className="nearby-notice">
      <strong>{matches || 'Chưa có'} homestay trong {RADIUS_KM} km quanh {place.name}</strong>
      <button onClick={viewResults}>Xem kết quả</button>
    </div>}
  </>;
}

// Trang chi tiết tiếp tục dùng OSM gọn nhẹ cho một nhà.
export function TileMap({ homes }) {
  const [active, setActive] = useState(null);
  return <MapView simple points={homes} mode="tm" selected={active?.slug} onSelect={setActive} />;
}

export function DestinationMap({ destinations, search, homes }) {
  const [active, setActive] = useState(null);
  const [mode, setMode] = useState('hm');
  const points = useMemo(() => destinations.filter(located), [destinations]);
  return <MapView homes={homes} destination expanded points={points} search={search}
    mode={mode} setMode={setMode} selected={active?.slug} onSelect={setActive} />;
}

export default function StayMap({ open, setOpen, homes, loading, selected, onSelect, hovered,
  destinations, place, onPlace, matches, showPlaces, onTogglePlaces, placesError, retryPlaces }) {
  const panel = useRef(null);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState('hm');
  const points = useMemo(() => homes.filter(located), [homes]);
  const sights = useMemo(() => destinations.map(destination => ({
    ...destination, slug: 'place:' + destination.slug, destination,
  })), [destinations]);
  function viewResults() {
    setOpen(false);
    document.getElementById('ket-qua')?.scrollIntoView();
  }
  useEffect(() => {
    // Trên điện thoại khung bên phải bị ẩn, chỉ nạp bản đồ khi mở hộp thoại.
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(panel.current.clientWidth > 0);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '160px' });
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, []);

  const content = expanded => loading
    ? <p className="vm-status" role="status">Đang tải homestay…</p>
    : <>
      {placesError && <p role="alert">Chưa tải được điểm du lịch. <button onClick={retryPlaces}>Thử lại</button></p>}
      <MapView {...{ points, selected, onSelect, hovered, mode, setMode, expanded,
        sights, place, onPlace, showPlaces, onTogglePlaces, matches, viewResults }} />
    </>;

  return <>
    <aside className="map-panel panel" ref={panel}>
      <div className="map-panel__inner">
        <header>
          <h2><Icon name="pin" />Bản đồ homestay</h2>
          <button aria-label="Phóng to bản đồ" onClick={() => setOpen(true)}>
            <Icon name="expand" size={20} />
          </button>
        </header>
        {visible && content(false)}
      </div>
    </aside>
    {open && <Dialog className="dd-map-dialog" title="Bản đồ homestay Hà Giang" close={() => setOpen(false)}>
      {content(true)}
    </Dialog>}
  </>;
}
