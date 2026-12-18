import { useId } from 'react';
import { Link } from 'react-router-dom';
import { loadHomes } from '../api/client';
import useResource from '../api/useResource';
import { located, proximitySummary } from '../lib/proximity';
import NearbyHomes, { NearbyStrip } from './NearbyHomes';
import DestinationMedia from './DestinationMedia';
import { GuideFlight, GuideMotif } from './ScenicBanner';

export function GuideStamp() {
  const arc = useId();
  return <svg className="journal-stamp" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="48" fill="#fff9ed" stroke="currentColor" strokeWidth="2" />
    <circle cx="50" cy="50" r="43" fill="none" stroke="currentColor" strokeDasharray="2 3" />
    <path id={arc} fill="none" d="M16 52a34 34 0 1 1 68 0" />
    <text fill="currentColor" fontSize="13" fontWeight="800" letterSpacing="2">
      <textPath href={'#' + arc} startOffset="50%" textAnchor="middle">HÀ GIANG</textPath>
    </text>
    <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
      <path d="m18 62 20-23 9 10 13-19 22 32Q50 54 18 62Zm18-19 4 6 3-4m9-3 7 3 5-6 4 5M30 67q18 5 40 0m-33 7q13 4 26 0" />
      <circle cx="43" cy="32" r="3" />
    </g>
  </svg>;
}

export function GuideCover({ place, icon, category, intro, children }) {
  return <div className="journal-cover">
    <header>
      <div className="journal-category"><GuideMotif />{category}</div>
      <h1>{place.name}</h1>
      <div className="place-meta">{children}</div>
      {intro && <p className="journal-intro">{intro}</p>}
      <GuideFlight className="journal-flight" />
    </header>
    <DestinationMedia place={place} large icon={icon}><GuideStamp /></DestinationMedia>
  </div>;
}

export function GuideStory({ place, children }) {
  const stays = useResource(located(place) ? loadHomes : null);
  const summary = proximitySummary(place, stays.data);
  return <>
    <NearbyHomes place={place} stays={stays} />
    <div className="place-story">
      <section>
        <h2>Giới thiệu</h2>
        {place.description.filter(text => text !== place.summary).map(text => <p key={text}>{text}</p>)}
        {place.destinationSlug && <Link className="related-place" to={'/diem-den/' + place.destinationSlug}>Xem điểm đến liên quan →</Link>}
      </section>
      <aside>
        {children}
        <NearbyStrip place={place} summary={summary} />
      </aside>
    </div>
  </>;
}
