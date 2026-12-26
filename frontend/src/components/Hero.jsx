import { useState } from 'react';
import Icon from './Icon';
import { displayDate, isDate, searchError, shiftDate, todayVN } from '../lib/booking';
import Dialog from './Dialog';
import { slides } from './heroSlides';
import { PostcardBanner } from './ScenicBanner';
import { SeasonLink } from './HomeHighlights';
import { priceLabel } from './StayCard';

const bedroom = { image: '/images/demo/phong-ngu.webp' };

function StaySearch({ areas, onSearch, initial, compact }) {
  const [dates, setDates] = useState({ checkIn: isDate(initial.checkIn) ? initial.checkIn : '', checkOut: isDate(initial.checkOut) ? initial.checkOut : '' });
  const [error, setError] = useState(searchError(initial));
  // Số khách ngoài 1–10 (từ URL) vẫn phải hiện đúng, không âm thầm thành 1.
  const guests = +initial.guests || 2;
  const guestOptions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  if (Number.isSafeInteger(guests) && guests > 10) guestOptions.push(guests);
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
              {value ? displayDate(value) : 'Chọn ngày'}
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
          <select name="guests" aria-label="Số khách" defaultValue={String(guests)}>
            {guestOptions.map((n) => (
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
        {compact ? 'Tìm' : 'Tìm homestay'}
      </button>
      {error && <p role="alert" className="bk-error">{error}</p>}
    </form>
  );
}

function MobileSearch({ areas, initial, onSearch }) {
  const [open, setOpen] = useState(false);
  const { area, guests, checkIn, checkOut } = initial;
  const region = area?.includes(',') ? area.split(',').length + ' khu vực'
    : areas.find(item => item.id === area)?.name || 'Hà Giang';
  const dates = isDate(checkIn) && isDate(checkOut)
    ? displayDate(checkIn).slice(0, 5) + ' – ' + displayDate(checkOut).slice(0, 5) : 'Chọn ngày';

  return <>
    <button type="button" className="btn search-summary" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Icon name="search" size={18} />
      <span>{region} · {guests || 2} khách · {dates}</span>
      <Icon name="chevron" size={16} />
    </button>
    <Dialog open={open} className="search-dialog" title="Tìm homestay" close={() => setOpen(false)}>
      {open && <StaySearch compact areas={areas} initial={initial} onSearch={fields => {
        setOpen(false);
        onSearch(fields);
      }} />}
    </Dialog>
  </>;
}

export default function Hero({ isHome, mobile, areas, homes, initial = {}, onSearch }) {
  const search = <StaySearch key={[initial.area, initial.guests, initial.checkIn, initial.checkOut, initial.minPrice, initial.maxPrice].join('|')}
    compact={!isHome} areas={areas} initial={initial} onSearch={onSearch} />;
  if (!isHome) return <div className="catalog-search" role="search" aria-label="Tìm homestay">
    {mobile ? <MobileSearch areas={areas} initial={initial} onSearch={onSearch} /> : search}
  </div>;

  const first = homes?.reduce((best, home) => !best || home.price < best.price ? home : best, null);
  const total = homes?.length;
  return <div className="stay-hero">
    <PostcardBanner label="HaGiang Stay" title="Tìm homestay tại" postcard={bedroom} photos={slides} badge={<SeasonLink />}>
      <div className="stay-stats">
        {total != null && <span><Icon name="home" />{total} homestay</span>}
        {areas.length > 0 && <span><Icon name="pin" />{areas.length} khu vực</span>}
        {first && <span><Icon name="coins" />Từ {priceLabel(first)}{first.priceUnit === 'người' && '/người'}/đêm</span>}
      </div>
    </PostcardBanner>
    {search}
  </div>;
}
