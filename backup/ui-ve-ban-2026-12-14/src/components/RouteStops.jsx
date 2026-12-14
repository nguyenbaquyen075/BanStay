
// Tọa độ trong khung 430 × 480 của sơ đồ.
const mapPoints = [[95, 82], [101, 141], [155, 193], [192, 253], [185, 314]];
const trail = 'M95 82C61 106 59 130 101 141C118 158 136 176 155 193C178 213 193 230 192 253C191 280 187 296 185 314';

// Vị trí theo ảnh thiết kế (px, tính từ mép trái vùng nội dung): tâm mỗi điểm dừng và các đoạn nét đứt.
const stopCenters = [181, 469, 752, 1036, 1325];
const lineSegments = [[255, 380], [527, 659], [799, 923], [1110, 1245]];
// Tên điểm dừng trong ảnh không hoàn toàn nằm giữa cột: độ lệch ngang của tên (px)
const nameOffsets = [6, -7, -6, 0, 0];

export function Timeline({ stops, active, onSelect }) {
  const fixed = stops.length === stopCenters.length;
  const centerOf = (index) => (fixed ? stopCenters[index] : 120 + (index * 1210) / Math.max(1, stops.length - 1));
  const segments = fixed ? lineSegments : stops.slice(1).map((_, index) => [centerOf(index) + 75, centerOf(index + 1) - 75]);
  return (
    <div className="timeline">
      {segments.map(([from, to]) => (
        <span key={from} className="timeline__line" style={{ left: from, width: to - from }} aria-hidden="true" />
      ))}
      <ol aria-label="Các điểm dừng trên cung đường">
        {stops.map((stop, index) => (
          <li key={stop.id} style={{ left: centerOf(index) }}>
            <button className="timeline__stop" type="button" aria-pressed={stop.slug === active} onClick={() => onSelect(stop.slug)}>
              <span className="timeline__name" style={fixed ? { left: nameOffsets[index] } : undefined}><span className="stop-dot" />{stop.name}</span>
              <span className="timeline__count">{stop.homeCount} nhà còn phòng</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function RouteMap({ stops, active, onSelect }) {
  return (
    <aside className="route-map">
      <h2>Trên cung đường</h2>
      <svg className="route-map__trail" viewBox="0 0 430 480" preserveAspectRatio="none" aria-hidden="true">
        <path key={active} d={trail} />
      </svg>
      <ol className="route-map__stops" aria-label="Sơ đồ cung đường">
        {stops.map((stop, index) => {
          const [left, top] = mapPoints[index] ?? mapPoints[mapPoints.length - 1];
          return (
            <li key={stop.id} style={{ left, top: `${top / 480 * 100}%` }}>
              <button type="button" aria-pressed={stop.slug === active} onClick={() => onSelect(stop.slug)}>
                <span className="stop-dot" />
                <span className="route-map__label"><strong>{stop.name}</strong></span>
              </button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
