import Icon from '../../components/Icon';
import { useSeason } from '../../components/AccountState';
import { seasons } from '../../lib/season';
import SeasonDrift from '../../components/SeasonDrift';
import SeasonWind from './SeasonWind';

export default function SeasonBanner({children,date,action}){
  const season=useSeason(),name=seasons[season];
  return <div className="season-banner">
    <span className="season-air" aria-hidden="true"><SeasonWind season={season} banner/><SeasonDrift season={season}/></span>
    <div className="season-title">
      <h1>{children}</h1>
      <svg className="season-brush" aria-hidden="true" viewBox="0 0 215 22"><path fill="#e59a12" d="M2 15Q70-6 211 6Q104 2 55 11Q114 4 178 8Q92 7 8 21Q0 22 2 15Z"/></svg>
      <p><Icon name="calendar" className="ico"/>{date}</p>
    </div>
    <svg className="season-route" aria-hidden="true" viewBox="0 0 180 44" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path strokeDasharray="3 4" d="M1 32q26 11 56-4t36-4c8 11-13 13-10 1s23 18 39 13q11-1 21-13"/><path d="M144 14 178 2l-14 25-8-9-5 6 1-8ZM152 16l26-14-22 16"/>
    </svg>
    <span className="season-name" aria-hidden="true">{name}</span>
    {action&&<div className="season-action row">{action}</div>}
  </div>;
}
