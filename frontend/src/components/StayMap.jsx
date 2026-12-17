import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import Dialog from './Dialog';
import useResource from '../api/useResource';
import { homestayApi } from '../api/client';
import { priceLabel } from './StayCard';
import VietMapView, { hasVietMap } from './VietMapView';

// Bản đồ nền OpenStreetMap (ô ảnh 256px, phép chiếu Web Mercator) — không cần thư viện ngoài.
const TILE = 256;
const MIN_ZOOM = 7;
const MAX_ZOOM = 16;
const tileUrl = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;

const project = (lat, lng, z) => {
  const size = TILE * 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size,
  };
};
const unproject = (x, y, z) => {
  const size = TILE * 2 ** z;
  const n = Math.PI - (2 * Math.PI * y) / size;
  return {
    lat: (180 / Math.PI) * Math.atan(Math.sinh(n)),
    lng: (x / size) * 360 - 180,
  };
};

// Khung nhìn vừa đủ chứa mọi điểm.
function fitView(points, width, height) {
  if (!points.length) return { lat: 23.05, lng: 105.15, zoom: 9 };
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const center = {
    lat: (Math.min(...lats) + Math.max(...lats)) / 2,
    lng: (Math.min(...lngs) + Math.max(...lngs)) / 2,
  };
  let zoom = MAX_ZOOM;
  while (zoom > MIN_ZOOM) {
    const a = project(Math.max(...lats), Math.min(...lngs), zoom);
    const b = project(Math.min(...lats), Math.max(...lngs), zoom);
    if (b.x - a.x < width - 70 && b.y - a.y < height - 80) break;
    zoom -= 1;
  }
  return { ...center, zoom };
}

export function TileMap({ homes, highlight = [] }) {
  const box = useRef(null);
  const drag = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState(null);
  const [open, setOpen] = useState(null);

  useLayoutEffect(() => {
    const el = box.current;
    const ro = new ResizeObserver(([e]) =>
      setSize({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = useCallback(() => {
    if (size.w && homes.length) setView(fitView(homes, size.w, size.h));
  }, [homes, size.w, size.h]);
  useEffect(() => {
    if (!view) fit();
  }, [fit, view]);

  if (!view) return <div className="tile-map" ref={box} />;

  const z = view.zoom;
  const c = project(view.lat, view.lng, z);
  const left = c.x - size.w / 2;
  const top = c.y - size.h / 2;
  const count = 2 ** z;
  const tiles = [];
  for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + size.w) / TILE); tx++) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + size.h) / TILE); ty++) {
      if (ty < 0 || ty >= count) continue;
      tiles.push({ tx, ty, wx: ((tx % count) + count) % count });
    }
  }

  const zoomBy = (step, at) => {
    const nz = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z + step));
    if (nz === z) return;
    // Giữ nguyên điểm dưới con trỏ (hoặc tâm) khi phóng to / thu nhỏ.
    const ax = at ? at.x : size.w / 2;
    const ay = at ? at.y : size.h / 2;
    const p = unproject(left + ax, top + ay, z);
    const q = project(p.lat, p.lng, nz);
    const ctr = unproject(q.x - ax + size.w / 2, q.y - ay + size.h / 2, nz);
    setView({ ...ctr, zoom: nz });
  };

  const onDown = (e) => {
    if (e.target.closest('button, a')) return;
    drag.current = { x: e.clientX, y: e.clientY, c };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const scale = box.current.getBoundingClientRect().width / size.w || 1;
    const p = unproject(d.c.x - (e.clientX - d.x) / scale, d.c.y - (e.clientY - d.y) / scale, z);
    setView({ ...p, zoom: z });
  };
  const onUp = () => (drag.current = null);
  const local = (e) => {
    const r = box.current.getBoundingClientRect();
    const scale = r.width / size.w || 1;
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };

  const active = homes.find((h) => h.slug === open);

  return (
    <div
      className="tile-map"
      ref={box}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onDoubleClick={(e) => zoomBy(1, local(e))}
      onWheel={(e) => {
        if (e.ctrlKey || Math.abs(e.deltaY) > 30) zoomBy(e.deltaY < 0 ? 1 : -1, local(e));
      }}
    >
      {tiles.map(({ tx, ty, wx }) => (
        <img
          key={`${z}/${tx}/${ty}`}
          className="tile-map__tile"
          src={tileUrl(z, wx, ty)}
          alt=""
          draggable="false"
          style={{ left: tx * TILE - left, top: ty * TILE - top }}
        />
      ))}

      {homes.map((h) => {
        const p = project(h.lat, h.lng, z);
        const on = highlight.includes(h.slug);
        return (
          <button
            key={h.slug}
            className={'tile-map__pin' + (on ? ' is-on' : '') + (open === h.slug ? ' is-open' : '')}
            style={{ left: p.x - left, top: p.y - top }}
            aria-label={h.name}
            onClick={() => setOpen(open === h.slug ? null : h.slug)}
          >
            <Icon name="bed" size={14} />
          </button>
        );
      })}

      {active && (() => {
        const p = project(active.lat, active.lng, z);
        return (
          <div
            className="tile-map__pop"
            style={{
              left: Math.min(Math.max(p.x - left, 118), size.w - 118),
              top: p.y - top,
            }}
          >
            <img src={active.image} alt="" />
            <div>
              <b>{active.name}</b>
              <small>{active.area} · {priceLabel(active)}</small>
              <Link to={'/homestays/' + active.slug}>Xem chi tiết →</Link>
            </div>
          </div>
        );
      })()}

      <div className="zoom">
        <button aria-label="Phóng to" disabled={z >= MAX_ZOOM} onClick={() => zoomBy(1)}>+</button>
        <button aria-label="Thu nhỏ" disabled={z <= MIN_ZOOM} onClick={() => zoomBy(-1)}>−</button>
        <button aria-label="Xem tất cả" onClick={fit}><Icon name="expand" size={15} /></button>
      </div>
      <p className="tile-map__credit">
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>{homes.some(home => home.coordsApprox) && ' · vị trí gần đúng'}
      </p>
    </div>
  );
}

const loadAll = (signal) => homestayApi.list({ limit: 50 }, signal).then((r) => r.data);

export default function StayMap({ highlight }) {
  const [large, setLarge] = useState(false);
  const { data } = useResource(loadAll);
  const homes = useMemo(
    () => (data || []).filter((h) => Number.isFinite(h.lat) && Number.isFinite(h.lng)),
    [data],
  );
  // Có key VietMap thì dùng bản đồ Việt Nam; chưa có thì dùng OpenStreetMap.
  const MapView = hasVietMap ? VietMapView : TileMap;
  return (
    <aside className="map-panel panel">
      <header>
        <h2>
          <Icon name="pin" />
          Bản đồ homestay
        </h2>
        <button aria-label="Mở bản đồ lớn" onClick={() => setLarge(true)}>
          <Icon name="expand" size={17} />
        </button>
      </header>
      <MapView homes={homes} highlight={highlight} />
      <button className="map-link" onClick={() => setLarge(true)}>
        <Icon name="map" />
        Xem trên bản đồ lớn <Icon name="arrow" size={17} />
      </button>
      {large && (
        <Dialog title="Bản đồ homestay Hà Giang" close={() => setLarge(false)}>
          <div className="tile-map-large">
            <MapView homes={homes} highlight={highlight} />
          </div>
        </Dialog>
      )}
    </aside>
  );
}
