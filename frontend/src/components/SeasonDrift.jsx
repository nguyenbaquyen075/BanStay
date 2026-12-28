// Cánh hoa, lá và bướm bay theo mùa, dùng cho menu tài khoản và banner trang công khai. Chỉ để trang trí.
const petal='M12 12C8.4 9.8 8 4.8 10.4 2.4L12 4l1.6-1.6C16 4.8 15.6 9.8 12 12Z';
function Blossom({fill,edge,heart}){
  return <>{[0,72,144,216,288].map(turn=><path key={turn} d={petal} transform={`rotate(${turn} 12 12)`} fill={fill} stroke={edge} strokeWidth=".5"/>)}
    <circle cx="12" cy="12" r="2.1" fill={heart}/></>;
}
const Petal=({fill,edge})=><path d="M12 3c5.5 4 6 11.5 0 18C6 14.5 6.5 7 12 3Z" fill={fill} stroke={edge} strokeWidth=".7"/>;
const Leaf=({fill,edge})=><><path d="M12 1.5c6.5 5 6.5 13 0 19-6.5-6-6.5-14 0-19Z" fill={fill}/><path d="M12 5v18M12 10l3-2.5M12 14l3.5-3M12 12 9 9.5M12 16l-3.5-3" fill="none" stroke={edge} strokeWidth=".9" strokeLinecap="round"/></>;
const drifting={
  xuan:[<Blossom fill="#ffb3cb" edge="#ec7ba0" heart="#d63a68"/>,<Petal fill="#ffc4d6" edge="#f08fb0"/>],
  ha:[<Petal fill="#fff" edge="#d9e4dc"/>,<Leaf fill="#a5d64c" edge="#5f9a2c"/>],
  thu:[<Leaf fill="#f3a62b" edge="#b5610f"/>,<Leaf fill="#e2702a" edge="#98380f"/>],
  dong:[<Blossom fill="#ffe3ec" edge="#f0a3bd" heart="#d9628a"/>,<Petal fill="#fff" edge="#f3c3d2"/>],
};
const wing='M12 12C9 3 1 2 1.5 7.5 1.8 11 6 12.5 12 12Zm0 0C7 12.5 3.5 15 5 18.5 6.5 21.5 11 18 12 12Z';
export default function SeasonDrift({season}){
  return <>
    {Array.from({length:season==='ha'?4:8},(_,i)=><svg key={season+i} className="season-drift" viewBox="0 0 24 24">{drifting[season][i%2]}</svg>)}
    {season==='ha'&&['#ffb52e','#ff8f6b'].map(color=><b key={color} className="season-butterfly"><svg viewBox="0 0 24 24">
      <path className="season-wing" d={wing} fill={color} stroke="#5b3208" strokeWidth=".8"/>
      <path className="season-wing" d={wing} fill={color} stroke="#5b3208" strokeWidth=".8"/>
      <path d="M12 8v9M12 8l-2-3M12 8l2-3" stroke="#3d2205" strokeWidth="1.2" strokeLinecap="round"/></svg></b>)}
  </>;
}
