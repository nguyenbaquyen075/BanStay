import { useState } from 'react';
import Icon from './Icon';
export default function Hero({ areas, onSearch }) {
  const [dates, setDates] = useState({ checkIn: '', checkOut: '' });
  function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    onSearch(Object.fromEntries(form));
  }
  return (
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow">
          <Icon name="leaf" size={17} /> Hệ thống đặt homestay toàn Hà Giang
        </span>
        <h1>
          Tìm homestay tại <span>Hà Giang</span>
        </h1>
        <p>
          Homestay thật dọc cung đường ・ Ảnh thực tế ・ Liên hệ trực tiếp chủ nhà
        </p>
        <div className="stats">
          {[
            ['home', '13', 'Homestay thật'],
            ['pin', '6', 'Khu vực'],
            ['users', '70.000đ', 'Giá thấp nhất'],
          ].map(([icon, value, label]) => (
            <div key={label}>
              <Icon name={icon} size={35} />
              <span>
                <b>{value}</b>
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>
      <form className="search" onSubmit={submit}>
        <label>
          <Icon name="pin" />
          <select aria-label="Điểm đến" name="destination">
            <option value="">Hà Giang</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        {Object.entries(dates).map(([key, value]) => (
          <label key={key}>
            <Icon name="calendar" />
            <span>
              {key === 'checkIn' ? 'Nhận phòng' : 'Trả phòng'}
              <span className="date-field">
                {value ? value.split('-').reverse().join('/') : 'Chọn ngày'}
                <input
                  type="date"
                  name={key}
                  aria-label={key === 'checkIn' ? 'Nhận phòng' : 'Trả phòng'}
                  value={value}
                  onClick={(e) => e.target.showPicker?.()}
                  min={
                    key === 'checkOut' && dates.checkIn
                      ? new Date(Date.parse(dates.checkIn) + 86400000)
                          .toISOString()
                          .slice(0, 10)
                      : undefined
                  }
                  onChange={(e) =>
                    setDates({ ...dates, [key]: e.target.value })
                  }
                />
              </span>
            </span>
          </label>
        ))}
        <label>
          <Icon name="users" />
          <span>
            Số khách
            <select name="guests" aria-label="Số khách" defaultValue="2">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n} khách
                </option>
              ))}
            </select>
          </span>
        </label>
        <button className="green">
          <Icon name="search" />
          Tìm homestay
        </button>
      </form>
    </section>
  );
}
