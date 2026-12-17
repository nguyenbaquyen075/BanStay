const paths = {
  layers: 'm2 8 10-5 10 5-10 5Zm0 5 10 5 10-5M2 18l10 5 10-5',
  exclude: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM5 19 19 5',
  document: 'M5 2h10l4 4v16H5Zm9 0v5h5M8 11h8m-8 4h8',
  check: 'm4 12 5 5L20 6',
  x: 'm6 6 12 12M18 6 6 18',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6m0-10v.2',
  flag: 'M4 22V3c6-4 10 4 16 0v11c-6 4-10-4-16 0',
  gift: 'M2 8h20v5H2zM4 13v8h16v-8M12 8v13m0-13C3 9 4 1 8 3c2 0 3 3 4 5Zm0 0c9 1 8-7 4-5-2 0-3 3-4 5Z',
  ticket: 'M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4Zm13 2v2m0 3v2',
  bolt: 'm13 2-9 12h7l-1 8 10-13h-8Z',
  utensils: 'M3 2v6a3 3 0 0 0 6 0V2M6 2v20m13 0V2c-4 1-5 7-5 11h5',
  walk: 'M15 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM4 13l4-5 5-1 3 5 5 1m-9-5-3 7 5 3 2 5m-7-8-4 7',
  waves: 'M2 6q4-3 9 0t11 0M2 12q4-3 9 0t11 0M2 18q4-3 9 0t11 0',
  temple: 'm2 8 10-6 10 6H2Zm2 13h16M6 10v8m4-8v8m4-8v8m4-8v8',
  camera: 'M2 7h5l2-3h6l2 3h5v14H2Zm14 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  mountain: 'm2 19 7-11 4 5 3-7 6 13H2Zm5-7 2 2 2-2',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  heart: 'M12 21 3.8 13C-2 6 6.5-.5 12 6c5.5-6.5 14 0 8.2 7Z',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2c0-6 18-6 18 0v2Z',
  users:
    'M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM1 21v-2c0-6 17-6 17 0v2ZM16 4c5 0 6 7 1 8m2 3c3 1 4 3 4 6',
  headset:
    'M3 13V11a9 9 0 0 1 18 0v5m-18-5h3v8H3zm15 0h3v8h-3zm2 8c0 3-4 3-7 3',
  home: 'm1 10 11-9 11 9M4 9v12h16V9M9 21v-7h6v7M1 21h22',
  leaf: 'M3 19C1 8 8 3 21 3c-1 12-7 18-16 15m-3 4L16 8',
  calendar: 'M2 5h20v17H2zM7 2v6m10-6v6M2 11h20m-15 4h1m4 0h1m4 0h1',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 6 7 7',
  sliders:
    'M2 5h4m4 0h12M2 12h12m4 0h4M2 19h3m5 0h12M10 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm8 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-8 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  list: 'M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  expand: 'M14 3h7v7m0-7-8 8M3 14v7h7m-7 0 8-8',
  map: 'm2 5 7-3 7 3 6-3v17l-6 3-7-3-7 3Zm7-3v17m7-14v17',
  bed: 'M2 4v16m0-5h20v5M5 7h4v5H5zm7 1h7c2 0 3 1 3 3v2H12Z',
  wifi: 'M1 8c7-6 15-6 22 0M5 12c4-4 10-4 14 0m-10 4c2-2 4-2 6 0m-3 4h.1',
  car: 'm3 12 3-7h12l3 7v7H3Zm0 0h18M6 19v2m12-2v2M6 15h1m10 0h1',
  coffee:
    'M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6Zm14 0h2a3 3 0 0 1 0 6h-2M6 3v2m5-2v2',
  star: 'm12 2 3 6 7 1-5 5 1 8-6-4-6 4 1-8-5-5 7-1Z',
  bike: 'M8 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm14 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM5 17l4-8 5 8H5m9 0 4-9m-3-4h3l2 10',
  fire: 'M12 2c2 6-3 7-1 12 3-1 4-4 5-6 10 13-9 19-12 8-1-4 4-7 8-14Z',
  bath: 'M2 12h20l-2 7H5Zm3 0V5c0-4 6-4 6 0M7 19l-1 3m12-3 1 3',
};
export default function Icon({ name, size = 20 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
