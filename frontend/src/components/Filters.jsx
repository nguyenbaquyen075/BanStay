import Icon from './Icon';
export const emptyFilters = { areas: [], scores: [], amenities: [] };
export default function Filters({ areas, filters, update }) {
  const groups = [
    ['Khu vực', 'areas', areas.map((a) => [a.id, a.name, a.count])],
    [
      'Tiện nghi',
      'amenities',
      [
        'Bữa sáng',
        'Thuê xe máy',
        'Wifi miễn phí',
        'Tiệc nướng BBQ',
        'Phòng tập thể',
      ].map((n) => [n, n]),
    ],
  ];
  function toggle(key, value) {
    const values = filters[key];
    update({
      ...filters,
      [key]: values.includes(value)
        ? values.filter((v) => v !== value)
        : [...values, value],
    });
  }
  return (
    <div className="filters panel">
      <header>
        <h2>
          <Icon name="sliders" />
          Bộ lọc
        </h2>
        <button onClick={() => update(emptyFilters)}>Xóa tất cả</button>
      </header>
      {groups.map(([label, key, options]) => (
        <details key={key} open>
          <summary>{label}</summary>
          {options.map(([value, name, count]) => (
            <label key={value}>
              <input
                type="checkbox"
                checked={filters[key].includes(value)}
                onChange={() => toggle(key, value)}
              />
              {name}
              <small>{count}</small>
            </label>
          ))}
        </details>
      ))}
    </div>
  );
}
