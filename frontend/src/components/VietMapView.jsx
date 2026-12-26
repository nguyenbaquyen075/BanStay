import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { overviewPlaces, satelliteStyle } from './mapLabels';
import { pageWheel } from './TileLayer';

const KEY = import.meta.env.VITE_VIETMAP_KEY;
export const hasVietMap = Boolean(KEY);
const LOAD_TIMEOUT = 12000;
const streetUrl = `https://maps.vietmap.vn/maps/styles/tm/style.json?apikey=${KEY}`;
const satelliteUrl = `https://maps.vietmap.vn/maps/tiles/st/{z}/{x}/{y}.png?apikey=${KEY}`;

// Cung đường Hà Giang theo đường thật (OSRM trên dữ liệu OpenStreetMap), đã giản lược: public/data/ha-giang-loop.geojson.
const ROUTE_URL = '/data/ha-giang-loop.geojson';

// Lớp cung đường (phải thêm lại mỗi khi đổi kiểu bản đồ).
function addRoute(map) {
  if (map.getSource('loop')) return;
  const firstLabel = map.getStyle().layers.find(layer => layer.type === 'symbol')?.id;
  map.addSource('loop', {
    type: 'geojson',
    data: ROUTE_URL,
  });
  map.addLayer({ id: 'loop-casing', type: 'line', source: 'loop', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.85 } }, firstLabel);
  map.addLayer({ id: 'loop-line', type: 'line', source: 'loop', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#f2a900', 'line-width': 4 } }, firstLabel);
}

function addRadius(map, data) {
  map.addSource('stay-radius', { type: 'geojson', data });
  map.addLayer({ id: 'stay-area', type: 'fill', source: 'stay-radius',
    paint: { 'fill-color': '#ef4444', 'fill-opacity': 0.12 } });
  map.addLayer({ id: 'stay-border', type: 'line', source: 'stay-radius',
    paint: { 'line-color': '#e43232', 'line-width': 2 } });
}

function fit(map, points) {
  const lngs = points.map(p => p.lng);
  const lats = points.map(p => p.lat);
  map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], {
    padding: { top: 100, bottom: 52, left: 32, right: 64 }, maxZoom: 14, duration: 0,
  });
}

export default function VietMapView({ ref, points, ring, mode, active, renderPins, onFailure, showRoute, homestays }) {
  const box = useRef(null);
  const library = useRef(null);
  const [map, setMap] = useState(null);
  const [viewport, setViewport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [renderedNames, setRenderedNames] = useState(() => new Set());

  useEffect(() => {
    const el = box.current;
    // Chặn ở pha capture để thư viện không nhận (và không preventDefault) lượt cuộn của trang.
    const wheel = e => { if (pageWheel(e, el)) e.stopPropagation(); };
    el.addEventListener('wheel', wheel, { capture: true, passive: true });
    return () => el.removeEventListener('wheel', wheel, { capture: true });
  }, []);

  useEffect(() => {
    let disposed = false;
    let instance;
    const fail = () => { if (!disposed) onFailure(); };
    const timer = setTimeout(fail, LOAD_TIMEOUT);
    Promise.all([
      import('@vietmap/vietmap-gl-js/dist/vietmap-gl'),
      import('@vietmap/vietmap-gl-js/dist/vietmap-gl.css'),
    ]).then(([mod]) => {
      if (disposed) return;
      const gl = mod.default || mod;
      library.current = gl;
      // Đăng ký xử lý lỗi trước khi yêu cầu style đầu tiên.
      instance = new gl.Map({
        container: box.current, style: null, attributionControl: false,
        scrollZoom: true,
      });
      instance.on('error', event => {
        if (event.sourceId !== 'loop') fail();
      });
      instance.on('webglcontextlost', fail);
      if (showRoute) instance.on('style.load', () => addRoute(instance));
      clearTimeout(timer);
      setMap(instance);
    }).catch(fail);
    return () => {
      disposed = true;
      clearTimeout(timer);
      instance?.remove();
    };
  }, [onFailure, showRoute]);

  // Chỉ thay các ghim và khung nhìn khi lọc, giữ nguyên bản đồ và các ô đã tải.
  useEffect(() => {
    if (!map) return;
    const container = box.current;
    const bounds = ring ? ring.map(([lng, lat]) => ({ lng, lat })) : points;
    const anchor = point => {
      const element = document.createElement('div');
      const marker = new library.current.Marker({ element, anchor: 'bottom' })
        .setLngLat([point.lng, point.lat]).addTo(map);
      return { point, element, marker };
    };
    const anchors = points.map(anchor);
    const places = homestays ? overviewPlaces.map(anchor) : [];
    const project = ({ point, element }) => {
      const { x, y } = map.project([point.lng, point.lat]);
      return { point, element, x, y };
    };
    const updatePins = () => {
      if (!container.isConnected) return;
      // VietMap dùng ô 512px, tương đương mức zoom cao hơn 1 của bản đồ 256px.
      setViewport({
        pins: anchors.map(project), places: places.map(project), zoom: map.getZoom() + 1,
        width: container.clientWidth, height: container.clientHeight,
      });
    };
    const resize = () => {
      if (container.clientWidth && container.clientHeight) fit(map, bounds);
    };
    map.on('resize', resize);
    map.on('moveend', updatePins);
    resize();
    updatePins();
    return () => {
      map.off('resize', resize);
      map.off('moveend', updatePins);
      for (const { marker } of [...anchors, ...places]) marker.remove();
    };
  }, [map, points, ring, homestays]);

  useEffect(() => {
    if (!map) return;
    setLoading(true);
    const timer = setTimeout(onFailure, LOAD_TIMEOUT);
    const ready = () => {
      clearTimeout(timer);
      setLoading(false);
    };
    let labelIds = [];
    const hybrid = (_, street) => {
      const style = satelliteStyle(street, satelliteUrl, homestays);
      labelIds = style.layers.filter(l => l.type === 'symbol').map(l => l.id);
      return style;
    };
    // Chỉ bổ sung tên thiếu sau khi VietMap đã xử lý va chạm giữa các lớp chữ.
    const readLabels = () => {
      if (!labelIds.length || map.getZoom() >= 12) return;
      const features = map.queryRenderedFeatures({ layers: labelIds });
      const names = new Set();
      for (const feature of features) {
        for (const [key, value] of Object.entries(feature.properties)) {
          if (/name|label|text/i.test(key) && typeof value === 'string') names.add(value.trim().toLowerCase());
        }
      }
      setRenderedNames(names);
    };
    try {
      map.setStyle(streetUrl, { diff: false, transformStyle: mode === 'hm' ? hybrid : undefined });
      if (homestays && mode === 'hm') map.on('idle', readLabels);
      map.once('idle', ready);
    } catch {
      onFailure();
    }
    return () => {
      clearTimeout(timer);
      map.off('idle', ready);
      map.off('idle', readLabels);
    };
  }, [map, mode, onFailure, homestays]);

  useEffect(() => {
    if (!map || !homestays) return;
    const data = ring ? { type: 'Polygon', coordinates: [ring] } : { type: 'FeatureCollection', features: [] };
    function draw() {
      const source = map.getSource('stay-radius');
      if (source) source.setData(data);
      else if (ring) addRadius(map, data);
    }
    // setStyle thay toàn bộ nguồn dữ liệu khi chuyển bản đồ / vệ tinh.
    map.on('style.load', draw);
    if (map.isStyleLoaded() || map.getSource('stay-radius')) draw();
    else map.once('idle', draw);
    return () => {
      map.off('style.load', draw);
      map.off('idle', draw);
    };
  }, [map, ring, homestays]);

  useEffect(() => {
    if (!map || !active) return;
    map.easeTo({ center: [active.lng, active.lat], offset: [0, -40], duration: 0 });
  }, [map, active]);

  useImperativeHandle(ref, () => ({
    fit: () => map && fit(map, points),
    zoomBy: step => map?.zoomTo(map.getZoom() + step),
  }), [map, points]);

  return <>
    <div className="tile-map vm-map" ref={box} />
    {loading && <span className="vm-loading" role="status">Đang tải bản đồ…</span>}
    {viewport && renderPins(viewport.pins, viewport.zoom, viewport.width, viewport.height,
      homestays && mode === 'hm' && !loading
        ? viewport.places.filter(({ point }) => !renderedNames.has(point.name.toLowerCase())) : [])}
    <p className="tile-map__credit">VIETMAP{showRoute && ' · Cung đường © OpenStreetMap, OSRM'}</p>
  </>;
}
