import Icon from './Icon';

// Tâm thị trấn gần đúng, cùng độ lệch nhãn trên hình minh họa.
const towns = [
  ['TP Hà Giang', 104.9836, 22.8233, 0, 20],
  ['Quản Bạ', 104.997, 23.067, 8, 13],
  ['Đồng Văn', 105.3627, 23.2785, -8, -4],
  ['Mèo Vạc', 105.4104, 23.1633, 8, 6],
];
const stops = towns.map(([name, lng, lat, dx, dy]) => {
  const east = lng - towns[0][1];
  const north = lat - towns[0][2];
  const x = 38 + 315 * east + 46 * north;
  const y = 215 - 285 * north - 65 * east;
  return { name: name.replace('TP ', ''), x, y, dx, dy };
});
const route = stops.map(({ x, y }, i) => {
  const bends = ['M', 'c72 3 42-24 23-36 Q42 167', 'c15-25 40 1 59-37 S161 80', 'Q219 48'];
  return bends[i] + ' ' + x + ' ' + y;
}).join(' ');

export default function GuideRoute({ open }) {
  return <article className="dd-route" onClick={open}>
    <h3>Cung đường<br /><span>Hà Giang</span></h3>
    <svg viewBox="0 0 260 266" role="img" aria-label={stops.map(stop => stop.name).join(' → ')}>
      <image href="/images/guide-landscape.svg" width="260" height="266" />
      <path d={route} stroke="#fffaf2" strokeWidth="6" fill="none" />
      <path d={route} stroke="#e7311c" strokeWidth="2.4" strokeDasharray="6 5" strokeLinecap="round" fill="none" />
      {stops.map(({ name, x, y, dx, dy }, index) => <g key={name} transform={`translate(${x} ${y})`}>
        <circle r={index ? 5 : 6.5} fill="#f52617" stroke="white" strokeWidth="2" />
        {!!index && <circle r="1.6" fill="white" />}
        <text x={dx} y={dy} textAnchor={dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle'}
          fontSize="10.5" fontWeight="800" stroke="#fff6e5" strokeWidth="3" paintOrder="stroke">{name}</text>
      </g>)}
    </svg>
    <button className="dd-button" type="button"><Icon name="map" />Mở bản đồ</button>
  </article>;
}
