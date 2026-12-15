import { useId, useState } from 'react';

export default function PhotoCredit({ photo, caption = false }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  if (!photo.credit) return null;
  const source = <>Ảnh: {photo.creditUrl
    ? <a href={photo.creditUrl} target="_blank" rel="noreferrer">{photo.credit}</a>
    : photo.credit}</>;
  if (caption) return <small className="photo-caption">{source}</small>;
  return <div className="photo-credit" onMouseEnter={() => setOpen(true)}
    onMouseLeave={event => { if (!event.currentTarget.contains(document.activeElement)) setOpen(false); }}
    onFocus={() => setOpen(true)}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => {
      if (event.key === 'Escape') {
        event.currentTarget.querySelector('button').focus();
        setOpen(false);
      }
    }}>
    <button type="button" aria-label="Ghi công ảnh" aria-expanded={open} aria-controls={id}
      onClick={event => { event.currentTarget.focus(); setOpen(true); }}>©</button>
    <span id={id} hidden={!open}>{source}</span>
  </div>;
}
