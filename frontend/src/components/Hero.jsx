import { useEffect, useState } from 'react';
import Icon from './Icon';
import { isDate, searchError, shiftDate, todayVN } from '../lib/booking';
import PhotoCredit from './PhotoCredit';
import { slides } from './heroSlides';
import { PostcardBanner } from './ScenicBanner';
import { SeasonLink } from './HomeHighlights';
import { priceLabel } from './StayCard';

const bedroom = { image: '/images/demo/phong-ngu.webp' };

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

function StaySearch({ areas, onSearch, initial }) {
  const [dates, setDates] = useState({ checkIn: isDate(initial.checkIn) ? initial.checkIn : '', checkOut: isDate(initial.checkOut) ? initial.checkOut : '' });
  const [error, setError] = useState(searchError(initial));
  function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    const message = Array.from(e.currentTarget.elements).some(field => field.validity?.badInput)
      ? 'Kiểm tra lại ngày lưu trú và khoảng giá đã nhập.' : searchError(fields);
    setError(message);
    if (!message) onSearch(fields);
  }
  return (
    <form className="search" onSubmit={submit} noValidate onChange={() => setError('')}>
      <label>
        <Icon name="pin" />
        <span>
          Khu vực
          <select aria-label="Khu vực" name="destination" key={areas.length} defaultValue={initial.area || ''}>
            <option value="">Hà Giang</option>
            {initial.area?.includes(',') && <option value={initial.area}>{initial.area.split(',').length} khu vực</option>}
            {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </span>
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
                min={key === 'checkOut' ? shiftDate(dates.checkIn || todayVN(), 1) : todayVN()}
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
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>
                {n} khách
              </option>
            ))}
          </select>
        </span>
      </label>
      <div className="search-budget">
        <Icon name="coins" />
        <div>Khoảng giá / đêm (đ)
          <div>
            <input aria-label="Giá thấp nhất" name="minPrice" type="number" inputMode="numeric" min="0" placeholder="Từ" defaultValue={initial.minPrice} />
            <span>–</span>
            <input aria-label="Giá cao nhất" name="maxPrice" type="number" inputMode="numeric" min="0" placeholder="Đến" defaultValue={initial.maxPrice} />
          </div>
        </div>
      </div>
      <button className="green">
        <Icon name="search" />
        Tìm homestay
      </button>
      {error && <p role="alert" className="bk-error">{error}</p>}
    </form>
  );
}

export default function Hero({ isHome, areas, homes, initial = {}, onSearch }) {
  const first = homes?.reduce((best, home) => !best || home.price < best.price ? home : best, null);
  const total = homes?.length;
  const search = <StaySearch key={[initial.area, initial.guests, initial.checkIn, initial.checkOut, initial.minPrice, initial.maxPrice].join('|')}
    areas={areas} initial={initial} onSearch={onSearch} />;
  if (isHome) return <div className="stay-hero">
    <PostcardBanner label="HaGiang Stay" title="Tìm homestay tại" postcard={bedroom} photos={slides} badge={<SeasonLink />}>
      <div className="stay-stats">
        {total != null && <span><Icon name="home" />{total} homestay</span>}
        {areas.length > 0 && <span><Icon name="pin" />{areas.length} khu vực</span>}
        {first && <span><Icon name="coins" />Từ {priceLabel(first)}{first.priceUnit === 'người' && '/người'}/đêm</span>}
      </div>
    </PostcardBanner>
    {search}
  </div>;

  const stats = [
    ['home', total, 'Homestay mẫu'],
    ['pin', areas.length || undefined, 'Khu vực'],
    ['users', first && priceLabel(first), 'Giá tham khảo'],
  ].filter(([, value]) => value !== undefined);
  return <CatalogHero stats={stats}>{search}</CatalogHero>;
}

function CatalogHero({ stats, children }) {
  const show = useSlideshow(slides.length);
  const slide = slides[show.active];
  return (
    <section className="hero">
      <div className="hero-slides" aria-hidden="true">
        {slides.map((item, index) => (
          <img key={item.image} src={item.image} alt="" loading={index ? 'lazy' : 'eager'}
            srcSet={item.srcSet} sizes="min(1280px, 94vw)"
            className={['kb-' + (index % 4), index === show.active && 'is-active', index === show.prev && 'is-prev'].filter(Boolean).join(' ')} />
        ))}
      </div>
      <div className="hero-copy">
        <span className="eyebrow">
          <Icon name="leaf" size={17} /> Bản demo – dữ liệu giả lập
        </span>
        <h1>
          Tìm homestay tại <span>Hà Giang</span>
        </h1>
        <p>
          Xem giá tham khảo, nhắn tin và gửi yêu cầu đến chủ nhà.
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
      {children}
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
