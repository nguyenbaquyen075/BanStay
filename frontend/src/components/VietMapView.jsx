import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { priceLabel } from './StayCard';

// Bản đồ VietMap (tên địa danh tiếng Việt). Cần VITE_VIETMAP_KEY = tilemap key trong frontend/.env.
const KEY = import.meta.env.VITE_VIETMAP_KEY;
const STYLES = {
  hm: { label: 'Vệ tinh', url: `https://maps.vietmap.vn/maps/styles/hm/style.json?apikey=${KEY}` },
  tm: { label: 'Bản đồ', url: `https://maps.vietmap.vn/maps/styles/tm/style.json?apikey=${KEY}` },
};

// Các điểm dừng chính trên cung đường (toạ độ trung tâm thị trấn, gần đúng).
const STOPS = [
  ['TP Hà Giang', 104.9836, 22.8233],
  ['Quản Bạ', 104.997, 23.067],
  ['Yên Minh', 105.143, 23.12],
  ['Đồng Văn', 105.3627, 23.2785],
  ['Lũng Cú', 105.3164, 23.3636],
  ['Mã Pì Lèng', 105.405, 23.236],
  ['Mèo Vạc', 105.4104, 23.1633],
  ['Mậu Duệ', 105.2377, 23.0656],
  ['Du Già', 105.2229, 22.9312],
];
// Cung đường Hà Giang theo đường thật (OSRM trên dữ liệu OpenStreetMap), đã giản lược: public/data/ha-giang-loop.geojson.
const ROUTE_URL = '/data/ha-giang-loop.geojson';

const HOUSE =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>';

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Lớp cung đường (phải thêm lại mỗi khi đổi kiểu bản đồ).
function addRoute(map) {
  if (map.getSource('loop')) return;
  map.addSource('loop', {
    type: 'geojson',
    data: ROUTE_URL,
  });
  map.addLayer({ id: 'loop-casing', type: 'line', source: 'loop', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.85 } });
  map.addLayer({ id: 'loop-line', type: 'line', source: 'loop', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#f2a900', 'line-width': 4 } });
}

export default function VietMapView({ homes, highlight = [] }) {
  const box = useRef(null);
  const map = useRef(null);
  const markers = useRef(new Map());
  const [style, setStyle] = useState('hm');
  const highlightRef = useRef(highlight);
  highlightRef.current = highlight;
  const navigate = useNavigate();

  useEffect(() => {
    if (!homes.length) return undefined;
    let cancelled = false;
    let instance;
    Promise.all([
      import('@vietmap/vietmap-gl-js/dist/vietmap-gl'),
      import('@vietmap/vietmap-gl-js/dist/vietmap-gl.css'),
    ]).then(([mod]) => {
      if (cancelled) return;
      const vietmapgl = mod.default || mod;
      instance = new vietmapgl.Map({ container: box.current, style: STYLES.hm.url, attributionControl: false });
      map.current = instance;
      instance.addControl(new vietmapgl.NavigationControl({ showCompass: false }), 'top-right');
      instance.addControl(new vietmapgl.AttributionControl({ compact: true, customAttribution: 'VIETMAP · Cung đường: © OpenStreetMap, OSRM' }), 'bottom-right');
      instance.once('load', () => instance.getContainer().querySelectorAll('[class*="compact-show"]').forEach((el) => el.classList.forEach((c) => c.endsWith('compact-show') && el.classList.remove(c))));
      instance.on('style.load', () => addRoute(instance));

      // Tên điểm dừng.
      STOPS.forEach(([name, lng, lat]) => {
        const el = document.createElement('span');
        el.className = 'vm-town';
        el.textContent = name;
        new vietmapgl.Marker({ element: el, anchor: 'top', offset: [0, 6] }).setLngLat([lng, lat]).addTo(instance);
      });

      // Ghim homestay.
      const bounds = new vietmapgl.LngLatBounds();
      homes.forEach((h) => {
        const el = document.createElement('button');
        el.className = 'vm-pin';
        el.setAttribute('aria-label', h.name);
        el.innerHTML = `<span class="vm-pin__shape"></span><span class="vm-pin__icon">${HOUSE}</span>`;
        const popup = new vietmapgl.Popup({ offset: 36, closeButton: false, maxWidth: '240px' }).setHTML(
          `<div class="vm-pop"><img src="${esc(h.image)}" alt="" /><div><b>${esc(h.name)}</b>` +
            `<small>${esc(h.area)} · ${esc(priceLabel(h))}</small>` +
            (h.coordsApprox ? '<small class="vm-pop__approx">Vị trí gần đúng</small>' : '') +
            `<a href="/homestays/${esc(h.slug)}" data-slug="${esc(h.slug)}">Xem chi tiết →</a></div></div>`,
        );
        new vietmapgl.Marker({ element: el, anchor: 'bottom' }).setLngLat([h.lng, h.lat]).setPopup(popup).addTo(instance);
        markers.current.set(h.slug, el);
        el.classList.toggle('is-on', highlightRef.current.includes(h.slug));
        bounds.extend([h.lng, h.lat]);
      });

      const fit = () => {
        instance.resize();
        instance.fitBounds(bounds, { padding: { top: 50, bottom: 40, left: 40, right: 50 }, maxZoom: 13, duration: 0 });
      };
      if (instance.loaded()) fit();
      else instance.once('load', fit);
    });
    return () => {
      cancelled = true;
      markers.current.clear();
      instance?.remove();
      map.current = null;
    };
  }, [homes]);

  // Ghim của các nhà đang hiện trong danh sách: đậm hơn.
  useEffect(() => {
    markers.current.forEach((el, slug) => el.classList.toggle('is-on', highlight.includes(slug)));
  });

  const switchStyle = (key) => {
    setStyle(key);
    const m = map.current;
    if (!m) return;
    // Đổi kiểu nền nhưng giữ nguyên góc nhìn hiện tại.
    const camera = { center: m.getCenter(), zoom: m.getZoom() };
    m.once('style.load', () => m.jumpTo(camera));
    m.setStyle(STYLES[key].url, { diff: false });
  };

  // Link trong khung ghim: chuyển trang trong ứng dụng, không tải lại.
  const onClick = (e) => {
    const a = e.target.closest('a[data-slug]');
    if (!a) return;
    e.preventDefault();
    navigate('/homestays/' + a.dataset.slug);
  };

  return (
    <div className="vm-wrap">
      <div className="tile-map vm-map" ref={box} onClick={onClick} />
      <div className="vm-switch" role="group" aria-label="Kiểu bản đồ">
        {Object.entries(STYLES).map(([key, s]) => (
          <button key={key} type="button" aria-pressed={style === key} onClick={() => switchStyle(key)}>
            {s.label}
          </button>
        ))}
      </div>
      <p className="vm-legend"><span /> Cung đường Hà Giang · 313 km</p>
    </div>
  );
}

export const hasVietMap = Boolean(KEY);
