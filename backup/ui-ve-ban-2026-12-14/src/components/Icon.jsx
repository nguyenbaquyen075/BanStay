const paths = {
  pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></>,
  users: <><circle cx="12" cy="7" r="3"/><path d="M6 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M3 18v-1a4 4 0 0 1 3-4m15 5v-1a4 4 0 0 0-3-4M5 5a2.5 2.5 0 0 0 0 5m14-5a2.5 2.5 0 0 1 0 5"/></>,
  search: <><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></>,
  chevron: <path d="m6 9 6 6 6-6"/>,
  check: <path d="m4 12 5 5L20 6"/>,
  filter: <path d="M3 5h18M6 10h12m-9 5h6m-4 4h2"/>,
  sort: <path d="M7 20V4L3 8m4-4 4 4m6-4v16l-4-4m4 4 4-4"/>,
  wifi: <><path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r=".7"/></>,
  breakfast: <path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18m10 0V3c-3 2-4 5-4 9h4"/>,
  shower: <path d="M4 12h16a8 8 0 0 0-16 0Zm8-8V2M6 16v.2m6-.2v.2m6-.2v.2M4 20v.2m5-.2v.2m6-.2v.2m5-.2v.2"/>,
  parking: <path d="M8 20V4h6a5 5 0 0 1 0 10H8"/>,
  arrow: <path d="M3 12h17m-6-6 6 6-6 6"/>,
  info: <><circle cx="12" cy="12" r="10"/><path d="M12 11v6m0-10h.01"/></>,
};

export const amenityIcons = {
  'Wi-Fi': 'wifi',
  'Bữa sáng': 'breakfast',
  'Nước nóng': 'shower',
  'Chỗ đỗ xe': 'parking',
};

export default function Icon({ name }) {
  return <svg className={`icon icon--${name}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
