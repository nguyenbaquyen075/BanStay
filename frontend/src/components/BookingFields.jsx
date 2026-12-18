import { useState } from 'react';
import { bookingRules, isDate, orderQuote as quote, shiftDate } from '../lib/booking';

export function useBooking(item, type, params) {
  const rules = bookingRules(item, type);
  const [selection, set] = useState(() => {
    const checkIn = params?.get('checkIn') ?? (rules.first <= rules.last ? rules.first : '');
    return { checkIn, ...(rules.stay && { checkOut: params?.get('checkOut') ?? shiftDate(checkIn, 1) }),
      guests: Number(params?.get('guests') ?? rules.minGuests) };
  });
  return { rules, selection, set, cost: quote(item, rules, selection) };
}

export default function BookingFields({ booking }) {
  const { rules, selection, set, cost } = booking;
  const { first, last, until, minGuests, maxGuests, stay } = rules;
  const { checkIn, checkOut, guests } = selection;
  function changeStart(value) {
    const next = { ...selection, checkIn: value };
    if (stay && value && value <= last && (!isDate(checkOut) || checkOut <= value)) next.checkOut = shiftDate(value, 1);
    set(next);
  }
  return <>
    <div className="od-fields">
      <label>{stay ? 'Ngày nhận phòng' : 'Ngày khởi hành'}
        <input required type="date" min={first} max={last} value={isDate(checkIn) ? checkIn : ''} onChange={e => changeStart(e.target.value)} />
      </label>
      {stay && <label>Ngày trả phòng
        <input required type="date" min={shiftDate(checkIn >= first && checkIn <= last ? checkIn : first, 1)}
          max={until} value={isDate(checkOut) ? checkOut : ''} onChange={e => set({ ...selection, checkOut: e.target.value })} />
      </label>}
      <label>{stay ? 'Số khách' : 'Số người'}<select required value={guests >= minGuests && guests <= maxGuests && Number.isInteger(guests) ? guests : ''}
        onChange={e => set({ ...selection, guests: Number(e.target.value) })}>
        <option value="" disabled>Chọn</option>
        {Array.from({ length: maxGuests - minGuests + 1 }, (_, i) => <option key={i} value={minGuests + i}>{minGuests + i}</option>)}
      </select></label>
    </div>
    {cost.error && <p className="bk-error" role="alert">{cost.error}</p>}
  </>;
}
