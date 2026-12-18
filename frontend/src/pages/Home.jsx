import HomestayList from './HomestayList';
import { destinationApi, experienceApi, homestayApi } from '../api/client';
import useResource from '../api/useResource';
import {
  Section, AreaGrid, DestinationMosaic, PlaceTicker, SeasonCalendar, ExperienceRail, BookingBanner, useStoredList,
} from '../components/HomeHighlights';

const destinations = signal => destinationApi.list({ sort: 'featured', limit: 20 }, signal);
const experiences = signal => experienceApi.list({ limit: 20 }, signal);
const homes = signal => homestayApi.list({ limit: 50 }, signal);
const areaList = signal => homestayApi.areas(signal);

export default function Home({ saved, toggle }) {
  const places = useResource(destinations);
  const activities = useResource(experiences);
  const stays = useResource(homes);
  const areas = useResource(areaList);
  const [expSaved, toggleExp] = useStoredList('hagiang-exp-favorites');
  const areaState = areas.loading || stays.loading ? { loading: true } :
    areas.error || stays.error ? { error: true, retry: () => { areas.retry(); stays.retry(); } } : { data: areas.data };
  return <>
    <HomestayList saved={saved} toggle={toggle} isHome />
    <div className="home-highlights">
      <Section title={<>Khám phá theo <mark>khu vực</mark></>} label="Khám phá theo khu vực" description="Chọn vùng bạn sẽ dừng chân và xem các homestay ở đó." to="/homestay"
        more="Xem tất cả homestay" resource={areaState}>
        <AreaGrid areas={areas.data || []} homes={stays.data?.data || []} />
      </Section>
      <PlaceTicker items={places.data?.data || []} />
      <Section title={<>Điểm đến <mark>nổi bật</mark></>} label="Điểm đến nổi bật" description="Núi đèo, sông suối và bản làng nên ghé trên cung đường Hà Giang." to="/diem-den" resource={places}>
        <DestinationMosaic items={places.data?.data || []} />
      </Section>
      <Section title={<>Hà Giang <mark>theo mùa</mark></>} label="Hà Giang theo mùa"
        description="Mỗi mùa cung đường mang một màu khác. Chọn mùa để xem nên đi đâu.">
        <SeasonCalendar places={places.data?.data || []} homes={stays.data?.data} activities={activities.data?.data} />
      </Section>
      <Section className="hl-experiences" title={<>Trải nghiệm <mark>Hà Giang</mark></>} label="Trải nghiệm Hà Giang"
        description="Dạo chợ phiên Đồng Văn, đi thuyền trên sông Nho Quế hay đi bộ lên Lũng Cú?" to="/trai-nghiem" resource={activities}>
        <ExperienceRail items={activities.data?.data || []} saved={expSaved} toggle={toggleExp} />
      </Section>
      <BookingBanner areas={areas.data || []} />
    </div>
  </>;
}
