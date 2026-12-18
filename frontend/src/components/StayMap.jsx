import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import Dialog from './Dialog';
import { placeTypes } from './DestinationMedia';
import { priceLabel, priceUnit } from './StayCard';
import TileLayer from './TileLayer';
import VietMapView, { hasVietMap } from './VietMapView';
import { mapAddress, pinLabels, placeLabels } from './mapLabels';

const located = p => Number.isFinite(p.lat) && Number.isFinite(p.lng);

function MapCard({ point, destination, search, close }) {
  const image = destination ? point.cardPhoto?.image || point.image : point.image;
  return <div className="tile-map__pop" aria-live="polite">
    {image && <img src={image} alt="" />}
    <div>
      <b>{point.name}</b>
      <small><Icon name="pin" size={13} /> {mapAddress(point)}</small>
      <small>{destination
        ? point.types.map(id => placeTypes[id]?.[0]).filter(Boolean).join(' · ')
        : (point.priceTo ? 'Từ ' : '') + priceLabel(point) + ' / ' + priceUnit(point)}</small>
      {point.coordsApprox && <small>Vị trí gần đúng</small>}
      <Link to={(destination ? '/diem-den/' : '/homestays/') + point.slug}
        state={destination ? { search } : undefined}>Xem chi tiết <Icon name="arrow" size={14} /></Link>
    </div>
    <button type="button" aria-label="Đóng thông tin" onClick={close}><Icon name="x" size={16} /></button>
  </div>;
}

function MapView({ points, destination, search, selected, onSelect, hovered, mode, setMode, expanded, simple }) {
  const camera = useRef(null);
  const [fallback, setFallback] = useState(false);
  const [highlight, setHighlight] = useState(null);
  const handleFailure = useCallback(() => setFallback(true), []);
  const Layer = simple || !hasVietMap || fallback ? TileLayer : VietMapView;
  const homestays = !destination && !simple;
  const active = points.find(p => p.slug === selected);
  function reset() {
    onSelect(null);
    camera.current?.fit();
  }
  function renderPins(pins, zoom, width, height, places = []) {
    const labels = pinLabels(pins, zoom, width, height, selected, highlight || hovered, { showNames: homestays });
    const names = placeLabels(places, pins, labels, width, height, selected, zoom);
    return <>
      {names.map(({ point, name, element, style }) => {
        const label = <span key={point.name} className={'tile-map__place' + (point.road ? ' is-road' : '')}
          style={style}>{name}</span>;
        return element ? createPortal(label, element, point.name) : label;
      })}
      {pins.map(({ point, x, y, element }) => {
        const open = point === active;
        const label = labels.get(point.slug);
        const name = point.name.length > 20 ? point.name.replace(/ Homestay\b/i, '') : point.name;
        const button = <button key={point.slug} type="button" style={element ? undefined : { left: x, top: y }}
          className={'tile-map__pin' + (hovered === point.slug ? ' is-on' : '') + (open ? ' is-open' : '')}
          aria-label={point.name} aria-pressed={open}
          onMouseEnter={() => setHighlight(point.slug)} onMouseLeave={() => setHighlight(null)}
          onFocus={() => setHighlight(point.slug)} onBlur={() => setHighlight(null)}
          onClick={() => onSelect(open ? null : point)}>
          <span><Icon name={destination ? 'mountain' : 'home'} size={16} /></span>
          {label && <strong aria-hidden="true" className={'tile-map__name' + (label.above ? ' is-above' : '')}
            style={{ marginLeft: label.offset, maxWidth: label.maxWidth }}>{name}</strong>}
        </button>;
        return element ? createPortal(button, element, point.slug) : button;
      })}
    </>;
  }

  if (!points.length) return <p className="vm-status">Chưa có vị trí phù hợp.</p>;
  const label = destination ? 'điểm đến' : 'homestay';
  return <>
    {/* Có những điểm rất gần nhau hoặc trùng hẳn tọa độ. */}
    {!simple && <select className="dd-map-select" aria-label={'Chọn ' + label + ' trên bản đồ'}
      value={active?.slug || ''} onChange={event => {
        const point = points.find(p => p.slug === event.target.value);
        if (point) onSelect(point);
        else reset();
      }}>
      <option value="">Tất cả {points.length} {label}</option>
      {points.map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}
    </select>}
    <div className="vm-wrap">
      <Layer ref={camera} points={points} active={active} renderPins={renderPins}
        mode={mode} onFailure={handleFailure} homestays={homestays} showRoute={expanded && !destination} />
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
      {active && <MapCard point={active} destination={destination} search={search} close={() => onSelect(null)} />}
    </div>
  </>;
}

// Trang chi tiết tiếp tục dùng OSM gọn nhẹ cho một nhà.
export function TileMap({ homes }) {
  const [active, setActive] = useState(null);
  return <MapView simple points={homes} mode="tm" selected={active?.slug} onSelect={setActive} />;
}

export function DestinationMap({ destinations, search }) {
  const [active, setActive] = useState(null);
  const [mode, setMode] = useState('hm');
  const points = useMemo(() => destinations.filter(located), [destinations]);
  return <MapView destination expanded points={points} search={search}
    mode={mode} setMode={setMode} selected={active?.slug} onSelect={setActive} />;
}

export default function StayMap({ open, setOpen, homes, loading, selected, onSelect, hovered }) {
  const panel = useRef(null);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState('hm');
  const points = useMemo(() => homes.filter(located), [homes]);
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
    : <MapView {...{ points, selected, onSelect, hovered, mode, setMode, expanded }} />;

  return <>
    <aside className="map-panel panel" ref={panel}>
      <header>
        <h2><Icon name="pin" />Bản đồ homestay</h2>
        <button aria-label="Phóng to bản đồ" onClick={() => setOpen(true)}>
          <Icon name="expand" size={20} />
        </button>
      </header>
      {visible && content(false)}
    </aside>
    {open && <Dialog className="dd-map-dialog" title="Bản đồ homestay Hà Giang" close={() => setOpen(false)}>
      {content(true)}
    </Dialog>}
  </>;
}
