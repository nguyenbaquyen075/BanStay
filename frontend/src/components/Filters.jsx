import Icon from './Icon';
export default function Filters({ areas, filters, update, close }) {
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
        {close && <button type="button" className="filter-close" aria-label="Đóng bộ lọc" title="Đóng bộ lọc" onClick={close}>
          <Icon name="x" size={28} />
        </button>}
      </header>
      <details open>
        <summary>Đặt chỗ</summary>
        <label>
          <input type="checkbox" checked={filters.instantBook}
            onChange={e => update({ ...filters, instantBook: e.target.checked })} />
          Xác nhận tức thì
        </label>
      </details>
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
