import { useCallback, useState } from 'react';
import useResource from '../api/useResource';
import { roomsForDates } from '../lib/store';
import { MAX_ADVANCE_DAYS, MAX_NIGHTS, dateError, isDate, quote, shiftDate, soldOut, todayVN } from '../lib/booking';
import { formatPrice } from '../api/client';
import Icon from './Icon';

export function useBooking(home, params) {
  const [selection, set] = useState(() => {
    const checkIn = params.get('checkIn') ?? todayVN();
    const guests = Number(params.get('guests') ?? 2);
    const checkOut = params.get('checkOut') ?? shiftDate(checkIn, 1);
    const rooms = Number(params.get('rooms') ?? 1);
    const suggested = home.rooms.find(r => r.maxGuests * rooms >= guests && r.quantity >= rooms && !soldOut(r, { checkIn, checkOut })) || home.rooms[0];
    return { roomId: params.get('roomId') ?? suggested?.id, guests, rooms,
      checkIn, checkOut };
  });
  const { checkIn, checkOut } = selection;
  const invalidDates = dateError({ checkIn, checkOut });
  const load = useCallback(signal => invalidDates
    ? Promise.resolve(home.rooms)
    : roomsForDates(home, { checkIn, checkOut }, signal), [home, checkIn, checkOut, invalidDates]);
  const { data: rooms = home.rooms, loading, error, retry } = useResource(load);
  const room = rooms.find(r => r.id === selection.roomId);
  const change = fields => set(previous => ({ ...previous, ...fields }));
  const checking = loading && !invalidDates;
  const cost = error ? { error: error.message } : quote(room, selection);
  return { rooms, room, selection, change, cost, checking, retry: error && retry };
}

export default function BookingFields({ booking }) {
  const { rooms, room, selection, change, cost } = booking;
  const { checkIn, checkOut, guests } = selection;
  const first = todayVN();
  return <>
    <label className="bk-field">Loại phòng
      <span className="room-picker">
        <select value={room?.id || ''} onChange={e => change({ roomId: e.target.value })}>
          <option value="" disabled>Chọn loại phòng</option>
          {rooms.map(r => <option key={r.id} value={r.id}>{r.name} · {soldOut(r, selection) ? 'Hết phòng' : formatPrice(r.price)}</option>)}
        </select>
        <Icon name="chevron" size={16} />
      </span>
    </label>
    <div className="od-fields">
      <label>Ngày nhận phòng
        <input required type="date" min={first} max={shiftDate(first, MAX_ADVANCE_DAYS)} value={isDate(checkIn) ? checkIn : ''}
          onChange={e => change({ checkIn: e.target.value })} />
      </label>
      <label>Ngày trả phòng
        <input required type="date" min={shiftDate(checkIn >= first ? checkIn : first, 1)}
          max={shiftDate(checkIn >= first ? checkIn : first, MAX_NIGHTS)}
          value={isDate(checkOut) ? checkOut : ''} onChange={e => change({ checkOut: e.target.value })} />
      </label>
      <label>Số khách{room && ' (tối đa ' + room.maxGuests * selection.rooms + ')'}
        <input type="number" min={1} max={room ? room.maxGuests * selection.rooms : undefined} value={Number.isFinite(guests) && guests !== 0 ? guests : ''}
          onChange={e => change({ guests: Number(e.target.value) })} />
      </label>
      <label>Số phòng
        <input type="number" min={1} max={room?.available ?? room?.quantity} value={selection.rooms || ''}
          onChange={e => change({ rooms: Number(e.target.value) })} />
      </label>
    </div>
    {booking.checking && <p role="status">Đang kiểm tra phòng trống…</p>}
    {cost.error && <p className="bk-error" role="alert">{cost.error} {booking.retry &&
      <button type="button" onClick={booking.retry}>Thử lại</button>}</p>}
  </>;
}
