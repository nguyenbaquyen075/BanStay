import { amenityIcons } from './Icon.jsx';
import Icon from './Icon.jsx';

const sortLabels = {
  price_asc: 'Giá thấp trước',
  price_desc: 'Giá cao trước',
  rating: 'Điểm cao trước',
};

export default function ResultFilters({ price, amenities, sort, onChange }) {
  function toggleAmenity(amenity) {
    onChange({ amenities: amenities.includes(amenity)
      ? amenities.filter((item) => item !== amenity) : [...amenities, amenity] });
  }

  return (
    <div className="filters" aria-label="Bộ lọc kết quả">
      <button className="chip chip--price" type="button" aria-pressed={price} onClick={() => onChange({ price: !price })}>
        {price && <Icon name="chevron" />} Giá: 400 – 700 nghìn
      </button>
      <details className="filters__amenities"
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary').focus();
          }
        }}>
        <summary className="chip"><Icon name="filter" /> Tiện nghi{amenities.length ? ` (${amenities.length})` : ''} <Icon name="chevron" /></summary>
        <div className="filters__menu">
          {Object.keys(amenityIcons).map((amenity) => (
            <label key={amenity}><input type="checkbox" checked={amenities.includes(amenity)} onChange={() => toggleAmenity(amenity)} />{amenity}</label>
          ))}
        </div>
      </details>
      <div className="chip filters__sort">
        <button className="filters__sort-action" type="button" onClick={() => onChange({ sort: sort || 'price_asc' })}>
          <Icon name="sort" /> {sortLabels[sort || 'price_asc']}
        </button>
        <label className="filters__sort-menu">
          <select aria-label="Sắp xếp nhà" value={sort} onChange={(event) => onChange({ sort: event.target.value })}>
            <option value="">Theo thứ tự giới thiệu</option>
            {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <Icon name="chevron" />
        </label>
      </div>
    </div>
  );
}
