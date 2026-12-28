import SeasonDrift from '../../components/SeasonDrift';
import SeasonWind from './SeasonWind';

// Tranh chân menu: hoa lá đung đưa trước cảnh nền, cánh hoa, lá hoặc bướm bay theo mùa. Chỉ để trang trí.
export default function SeasonFoot({season}){
  return <span className="season-foot season-air" aria-hidden="true">
    <SeasonWind season={season}/>
    <SeasonDrift season={season}/>
  </span>;
}
