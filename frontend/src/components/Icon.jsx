const paths = {
  bell:'M5 10a7 7 0 1 1 14 0q0 5 2 7H3q2-2 2-7ZM10 20q2 3 4 0',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  flag:'M5 22V4q3-2 7 0t8 0v11q-4 2-8 0t-7 0',
  lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3M12 14v3',
  graph:'M3 3v18h18M8 16v-4m5 4V5m5 11V9',
  right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',plus:'M12 5v14M5 12h14',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  eye:'M2 12Q12-4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  eyeOff:'M2 2l20 20M4.7 6.9Q3 8.4 1.4 12q6.4 10.1 15.2 6M9 4.6q7-2.4 13.6 7.4l-2.9 3.8M9.5 9.5a3.5 3.5 0 0 0 5 5',
  shield:'M12 2 3 6v6q1 6 9 10 8-4 9-10V6ZM8 12l3 3 5-6',
  database:'M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0',
  send:'M2 10 22 2l-8 20-4-8-8-4Zm8 4L22 2',
  chat: 'M21 11a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1.4-5A9 9 0 1 1 21 11ZM8 10h8m-8 4h5',
  coins: 'M10 5a6 2.5 0 1 0 12 0 6 2.5 0 1 0-12 0Zm0 0v4m12-4v12c0 1.4-2.7 2.5-6 2.5M22 9c0 1.4-2.7 2.5-6 2.5M22 13c0 1.4-2.7 2.5-6 2.5M2 12a5.5 2.5 0 1 0 11 0 5.5 2.5 0 1 0-11 0Zm0 0v7c0 3.3 11 3.3 11 0v-7M2 15.5c0 3.3 11 3.3 11 0',
  mail: 'M2 5h20v14H2Zm0 1 10 8L22 6',
  chatDots: 'M5 18a9.6 9.6 0 1 1 4 2.6L2.3 22ZM7.8 11.6h.4m3.6 0h.4m3.6 0h.4',
  calendarDots: 'M5 4h14a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM2 9h20M7 1v5M17 1v5M7 13h.5m4.5 0h.5m4.5 0h.5M7 17h.5m4.5 0h.5m4.5 0h.5',
  chevron: 'm5 9 7 7 7-7',
  sort: 'M6 3v17m-4-4 4 4 4-4M12 5h10m-10 5h7m-7 5h4',
  sprig: 'M12 22V7m0 1Q8 5 12 2q4 3 0 6Zm0 6Q5 14 5 8q6 0 7 6Zm0 5q-7 0-7-5 6 0 7 5Zm0-5q7 0 7-6-6 0-7 6Zm0 5q7 0 7-5-6 0-7 5Z',
  blossom: 'M8 7C7 0 17 0 16 7c6-3 9 6 2 7 5 5-3 11-6 5-3 6-11 0-6-5-7-1-4-10 2-7Zm6 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  document: 'M5 2h10l4 4v16H5Zm9 0v5h5M8 11h8m-8 4h8',
  check: 'm4 12 5 5L20 6',
  x: 'm6 6 12 12M18 6 6 18',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6m0-10v.2',
  tag: 'M12 2h9v9L11 21l-9-9ZM17 6.9v.2',
  ticket: 'M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4Zm13 2v2m0 3v2',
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
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9',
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
export default function Icon({ name, size = 20, className }) {
  return (
    <svg
      className={className} aria-hidden="true"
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
