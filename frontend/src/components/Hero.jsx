import { useEffect, useState } from 'react';
import Icon from './Icon';
import PhotoCredit from './PhotoCredit';

const commons = 'https://commons.wikimedia.org/wiki/File:';
const slides = [
  { name: 'Dốc Thẩm Mã', image: '/images/places/doc-tham-ma.webp', credit: 'NKSTTSSHNVN · CC BY-SA 4.0 · Wikimedia Commons', creditUrl: commons + 'D%E1%BB%91c_Th%E1%BA%A9m_M%C3%A3_2022_-_NKS.jpg' },
  { name: 'Đèo Mã Pí Lèng', image: '/images/places/deo-ma-pi-leng.webp', credit: 'Hoach Le Dinh · CC0 · Wikimedia Commons', creditUrl: commons + 'M%C3%A3_P%C3%AD_L%C3%A8ng,_Vietnam.jpg' },
  { name: 'Sông Nho Quế', image: '/images/places/song-nho-que-va-hem-tu-san.webp', credit: 'NKSTTSSHNVN · CC BY-SA 4.0 · Wikimedia Commons', creditUrl: commons + 'S%C3%B4ng_Nho_Qu%E1%BA%BF_2022_-_NKS.jpg' },
  { name: 'Ruộng bậc thang mùa nước đổ', image: '/images/places/ruong-nuoc-do-ha-giang.webp', credit: 'Quangpraha · CC0 · Wikimedia Commons', creditUrl: commons + 'Terraced_paddy_fields,_Ha_Giang,_Vietnam.jpg' },
  { name: 'Ruộng bậc thang Hoàng Su Phì', image: '/images/places/ruong-bac-thang-hoang-su-phi.webp', credit: 'NKSTTSSHNVN · CC BY-SA 4.0 · Wikimedia Commons', creditUrl: commons + 'Ru%E1%BB%99ng_b%E1%BA%ADc_thang_B%E1%BA%A3n_Ph%C3%B9ng_1_-_NKS.jpg' },
  { name: 'Cao nguyên đá Đồng Văn', image: '/images/places/cao-nguyen-da-dong-van.webp', credit: 'NKSTTSSHNVN · CC BY-SA 4.0 · Wikimedia Commons', creditUrl: commons + 'Cao_nguy%C3%AAn_%C4%91%C3%A1_%C4%90%E1%BB%93ng_V%C4%83n_-_NKS.jpg' },
];
const SLIDE_MS = 6500;

function useSlideshow(count) {
  const [state, setState] = useState({ active: 0, prev: -1 });
  const [paused, setPaused] = useState(false);
  const go = (index) => setState((current) => index === current.active ? current : { active: index, prev: current.active });
  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm || paused) return;
    const timer = setTimeout(() => go((state.active + 1) % count), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [state.active, paused, count]);
  return { ...state, paused, go, setPaused };
}

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) ? value : '';
}

export default function Hero({ areas, onSearch, initial = {}, stats = [] }) {
  const [dates, setDates] = useState({ checkIn: validDate(initial.checkIn), checkOut: validDate(initial.checkOut) });
  function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    onSearch(Object.fromEntries(form));
  }
  const show = useSlideshow(slides.length);
  const slide = slides[show.active];
  return (
    <section className="hero">
      <div className="hero-slides" aria-hidden="true">
        {slides.map((item, index) => (
          <img key={item.image} src={item.image} alt="" loading={index ? 'lazy' : 'eager'}
            srcSet={`${item.image} 1200w, ${item.image.replace('.webp', '-2560.webp')} 2560w`} sizes="min(1280px, 94vw)"
            className={['kb-' + (index % 4), index === show.active && 'is-active', index === show.prev && 'is-prev'].filter(Boolean).join(' ')} />
        ))}
      </div>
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
          {stats.map(([icon, value, label]) => (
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
          <select aria-label="Điểm đến" name="destination" key={areas.length} defaultValue={initial.area || ''}>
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
            <select name="guests" aria-label="Số khách" defaultValue={initial.guests || '2'}>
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
      <div className={'hero-meta' + (show.paused ? ' is-paused' : '')} onMouseEnter={() => show.setPaused(true)} onMouseLeave={() => show.setPaused(false)}
        onFocus={() => show.setPaused(true)} onBlur={() => show.setPaused(false)}>
        <span className="hero-place" aria-live="polite">
          <Icon name="pin" size={14} />
          <span key={slide.name} className="hero-place-name">{slide.name}</span>
        </span>
        <span className="hero-count"><b>{String(show.active + 1).padStart(2, '0')}</b> / {String(slides.length).padStart(2, '0')}</span>
        <div className="hero-dots" role="group" aria-label="Chọn ảnh nền">
          {slides.map((item, index) => (
            <button key={item.image} type="button" aria-label={'Ảnh ' + item.name}
              aria-current={index === show.active} onClick={() => show.go(index)}>
              {index === show.active && <i key={show.active} style={{ animationDuration: SLIDE_MS + 'ms' }} />}
            </button>
          ))}
        </div>
        <PhotoCredit key={slide.image} photo={slide} />
      </div>
    </section>
  );
}
