import { useState } from 'react';
import Icon from './Icon.jsx';

const guestOptions = Array.from({ length: 12 }, (_, index) => index + 1);

function DateField({ label, value, min, onChange }) {
  return (
    <label className="search__field">
      <Icon name="calendar" />
      <span className="search__control">
        <span className="search__label">{label}</span>
        <span className="search__value" aria-hidden="true">{value.split('-').reverse().join('/') || 'Chọn ngày'}</span>
        <input className="search__date" aria-label={label} type="date" value={value} min={min}
          onChange={(event) => onChange(event.target.value)} required />
      </span>
    </label>
  );
}

export default function SearchBar({ search, stops, onSearch }) {
  const [draft, setDraft] = useState(search);
  const [error, setError] = useState('');
  const update = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setError('');
  };

  function submit(event) {
    event.preventDefault();
    if (draft.checkOut <= draft.checkIn) {
      setError('Chọn ngày trả phòng sau ngày nhận phòng.');
      return;
    }
    onSearch(draft);
  }

  return (
    <form className="search" onSubmit={submit}>
      <label className="search__field">
        <Icon name="pin" />
        <span className="search__control">
          <span className="search__label">Điểm dừng</span>
          <select value={draft.stop} onChange={(event) => update('stop', event.target.value)} required>
            {!stops.some((stop) => stop.slug === draft.stop) && (
              <option value={draft.stop}>{draft.stop === 'dong-van' ? 'Đồng Văn' : 'Điểm đã chọn'}</option>
            )}
            {stops.map((stop) => <option value={stop.slug} key={stop.id}>{stop.name}</option>)}
          </select>
        </span>
        <Icon name="chevron" />
      </label>
      <DateField label="Nhận phòng" value={draft.checkIn} onChange={(value) => update('checkIn', value)} />
      <DateField label="Trả phòng" value={draft.checkOut} min={draft.checkIn} onChange={(value) => update('checkOut', value)} />
      <label className="search__field">
        <Icon name="users" />
        <span className="search__control">
          <span className="search__label">Số khách</span>
          <select value={draft.guests} onChange={(event) => update('guests', event.target.value)}>
            {guestOptions.map((guests) => <option value={guests} key={guests}>{guests} khách</option>)}
          </select>
        </span>
        <Icon name="chevron" />
      </label>
      <button type="submit" className="button button--pink search__submit"><Icon name="search" /> Tìm chỗ ở</button>
      {error && <p className="search__error" role="alert">{error}</p>}
    </form>
  );
}
