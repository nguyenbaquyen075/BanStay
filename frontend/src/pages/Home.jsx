import HomestayList from './HomestayList';
import { destinationApi, experienceApi, homestayApi, offerApi, tourApi } from '../api/client';
import useResource from '../api/useResource';
import {
  Section, AreaGrid, DestinationMosaic, PlaceTicker, SeasonCalendar, ExperienceRail, TourGrid, OfferGrid, BookingBanner, maxDiscount, useStoredList,
} from '../components/HomeHighlights';

const destinations = signal => destinationApi.list({ sort: 'featured', limit: 20 }, signal);
const experiences = signal => experienceApi.list({ limit: 20 }, signal);
const tours = signal => tourApi.list({ limit: 4 }, signal);
const offers = signal => offerApi.list({ sort: 'discount', limit: 4 }, signal);
const homes = signal => homestayApi.list({ limit: 50 }, signal);
const areaList = signal => homestayApi.areas(signal);

export default function Home({ saved, toggle, offerFavorites, toggleOffer }) {
  const places = useResource(destinations);
  const activities = useResource(experiences);
  const routes = useResource(tours);
  const deals = useResource(offers);
  const stays = useResource(homes);
  const areas = useResource(areaList);
  const [expSaved, toggleExp] = useStoredList('hagiang-exp-favorites');
  const areaState = areas.loading || stays.loading ? { loading: true } :
    areas.error || stays.error ? { error: true, retry: () => { areas.retry(); stays.retry(); } } : { data: areas.data };
  const discount = maxDiscount(deals.data?.data);
  return <>
    <HomestayList saved={saved} toggle={toggle} more="/homestay" />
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
        <SeasonCalendar places={places.data?.data || []} />
      </Section>
      <Section title={<>Trải nghiệm <mark>Hà Giang</mark></>} label="Trải nghiệm Hà Giang" description="Hoạt động cho những ngày khám phá: thiên nhiên, văn hóa, ẩm thực." to="/trai-nghiem" resource={activities}>
        <ExperienceRail items={activities.data?.data || []} saved={expSaved} toggle={toggleExp} />
      </Section>
      <Section title={<>Tour <mark>gợi ý</mark></>} label="Tour gợi ý" description="Lịch trình sắp sẵn theo số ngày và các điểm dừng." to="/trai-nghiem?view=tours" more="Xem tất cả tour" resource={routes}>
        <TourGrid items={routes.data?.data || []} saved={expSaved} toggle={toggleExp} />
      </Section>
      <Section id="uu-dai-noi-bat" className="hl-band" title={<>Ưu đãi <mark>homestay & tour</mark></>} label="Ưu đãi homestay & tour"
        description={discount ? `Giảm đến ${discount}% cho gói nghỉ và trải nghiệm.` : 'Gói nghỉ và trải nghiệm đang giảm giá.'}
        to="/uu-dai" more="Xem tất cả ưu đãi" resource={deals}>
        <OfferGrid items={deals.data?.data || []} saved={offerFavorites} toggle={toggleOffer} />
      </Section>
      <BookingBanner areas={areas.data || []} />
    </div>
  </>;
}
