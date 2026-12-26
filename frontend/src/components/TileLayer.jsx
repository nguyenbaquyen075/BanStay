import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { overviewPlaces } from './mapLabels';

// Ô ảnh 256px, phép chiếu Web Mercator.
const TILE = 256;
const MIN_ZOOM = 7;
const MAX_ZOOM = 16;
const esriLayers = ['World_Imagery', 'Reference/World_Transportation', 'Reference/World_Boundaries_and_Places'];
const tileUrl = (layer, z, x, y) => layer === 'osm'
  ? `https://tile.openstreetmap.org/${z}/${x}/${y}.png`
  : `https://server.arcgisonline.com/ArcGIS/rest/services/${layer}/MapServer/tile/${z}/${y}/${x}`;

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
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const a = project(Math.max(...lats), Math.min(...lngs), 0);
  const b = project(Math.min(...lats), Math.max(...lngs), 0);
  const scale = Math.min(Math.max(1, width - 96) / (b.x - a.x), Math.max(1, height - 152) / (b.y - a.y));
  const zoom = Math.max(MIN_ZOOM, Math.min(14, Math.log2(scale)));
  // Chừa chỗ cho thanh công cụ bên phải và phía trên.
  const center = unproject((a.x + b.x) / 2 + 16 / 2 ** zoom, (a.y + b.y) / 2 - 24 / 2 ** zoom, 0);
  return { ...center, zoom };
}

// Tọa độ tương đối với tâm khung, kể cả khi dialog đang co giãn.
function local(e, size) {
  const r = e.currentTarget.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width - 0.5) * size.w,
    y: ((e.clientY - r.top) / r.height - 0.5) * size.h,
  };
}

function gesture([a, b]) {
  if (!b) return { ...a, distance: 1 };
  return {
    x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
    distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
  };
}

// Giữ điểm trên bản đồ dưới con trỏ hoặc trung điểm hai ngón khi kéo và zoom.
function moveView(view, step, from = { x: 0, y: 0 }, to = from) {
  if (!view) return view;
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom + step));
  const scale = 2 ** (zoom - view.zoom);
  const c = project(view.lat, view.lng, view.zoom);
  const center = unproject((c.x + from.x) * scale - to.x, (c.y + from.y) * scale - to.y, zoom);
  return { ...center, zoom };
}

// Cuộn thường để cuộn trang; chỉ zoom khi giữ Ctrl/⌘ hoặc bản đồ mở trong hộp thoại.
export function pageWheel(e, el) {
  if (e.ctrlKey || e.metaKey || el.closest('dialog')) return false;
  el.dataset.hint = '';
  clearTimeout(el.hintTimer);
  el.hintTimer = setTimeout(() => delete el.dataset.hint, 1200);
  return true;
}

export default function TileLayer({ ref, points, ring, mode, active, renderPins, homestays }) {
  const box = useRef(null);
  const pointers = useRef(new Map());
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState(null);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    const ro = new ResizeObserver(([e]) =>
      setSize({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = useCallback(() => {
    if (!size.w || !size.h) return;
    const bounds = ring ? ring.map(([lng, lat]) => ({ lng, lat })) : points;
    setView(fitView(bounds, size.w, size.h));
  }, [points, ring, size.w, size.h]);
  useEffect(fit, [fit]);
  useEffect(() => {
    if (!active) return;
    setView(view => {
      if (!view) return view;
      const p = project(active.lat, active.lng, view.zoom);
      return { ...unproject(p.x, p.y + 40, view.zoom), zoom: view.zoom };
    });
  }, [active, size.w, size.h]);
  useEffect(() => setFailed(false), [mode]);
  const zoomBy = useCallback((step, at) => setView(v => moveView(v, step, at)), []);
  useImperativeHandle(ref, () => ({ fit, zoomBy }), [fit, zoomBy]);

  useEffect(() => {
    const el = box.current;
    function wheel(e) {
      if (!e.deltaY || pageWheel(e, el)) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? size.h : 1;
      zoomBy(Math.max(-1, Math.min(1, -e.deltaY * unit / 100)), local(e, size));
    }
    // React đăng ký wheel ở chế độ passive, không chặn được cuộn trang.
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [size, zoomBy]);

  if (!view) return <div className="tile-map" ref={box} />;

  // Máy chủ chỉ nhận mức zoom nguyên. Co giãn ô ảnh cho các bước nhỏ của trackpad và cảm ứng.
  const z = Math.round(view.zoom);
  const tileSize = TILE * 2 ** (view.zoom - z);
  const c = project(view.lat, view.lng, view.zoom);
  const left = c.x - size.w / 2;
  const top = c.y - size.h / 2;
  const count = 2 ** z;
  const layers = mode === 'hm' ? esriLayers : ['osm'];
  const projectPoint = point => {
    const p = project(point.lat, point.lng, view.zoom);
    return { point, x: p.x - left, y: p.y - top };
  };
  const places = homestays && mode === 'hm' ? overviewPlaces.map(projectPoint) : [];
  const tiles = [];
  for (let tx = Math.floor(left / tileSize); tx <= Math.floor((left + size.w) / tileSize); tx++) {
    for (let ty = Math.floor(top / tileSize); ty <= Math.floor((top + size.h) / tileSize); ty++) {
      if (ty < 0 || ty >= count) continue;
      tiles.push({ tx, ty, wx: ((tx % count) + count) % count });
    }
  }

  const onDown = (e) => {
    if (e.button !== 0 || pointers.current.size >= 2 || e.target.closest('button, a')) return;
    pointers.current.set(e.pointerId, local(e, size));
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    const active = pointers.current;
    if (!active.has(e.pointerId)) return;
    const from = gesture(active.values());
    active.set(e.pointerId, local(e, size));
    const to = gesture(active.values());
    const step = Math.log2(to.distance / from.distance);
    setView(v => moveView(v, step, from, to));
  };
  const onUp = e => pointers.current.delete(e.pointerId);

  return <>
    <div
      className="tile-map"
      ref={box}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      onDoubleClick={e => {
        if (!e.target.closest('button')) zoomBy(1, local(e, size));
      }}
    >
      {layers.map(layer => tiles.map(({ tx, ty, wx }) => (
        <img
          key={`${layer}/${z}/${tx}/${ty}`}
          className="tile-map__tile"
          src={tileUrl(layer, z, wx, ty)}
          onError={event => {
            event.currentTarget.hidden = true;
            setFailed(true);
          }}
          alt=""
          draggable="false"
          style={{ left: tx * tileSize - left, top: ty * tileSize - top, width: tileSize, height: tileSize }}
        />
      )))}
      {ring && <svg className="radius-ring" aria-hidden="true" width="100%" height="100%">
        <polygon points={ring.map(([lng, lat]) => {
          const { x, y } = projectPoint({ lng, lat });
          return x + ',' + y;
        }).join(' ')} />
      </svg>}
      {renderPins(points.map(projectPoint), view.zoom, size.w, size.h, places)}
    </div>
    <p className="tile-map__credit">
      {failed && <span>Không tải được một số ô bản đồ. </span>}
      {mode === 'hm' ? <>
        © <a href="https://www.esri.com/" target="_blank" rel="noreferrer">Esri</a>, Vantor (Maxar), Earthstar Geographics, HERE, Garmin,
        {' '}© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, GIS User Community
      </> :
        <>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></>}
    </p>
  </>;
}
