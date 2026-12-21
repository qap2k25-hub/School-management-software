// Homepage — server-rendered with data (2026-12-21, Rakibul's
// approval): the server fetches this institution's homepage data
// (name/logo/slogan/cards/notices/events/results/banner, 2-minute
// cache, per-domain) and passes it to the client homepage, so the
// first HTML is complete instead of blank while client fetches
// run. The client still re-fetches and refreshes every value.
import HomeClient from './HomeClient';
import { fetchHomepageData } from '@/lib/homepageData';

export default async function PublicHomePage() {
  const initial = await fetchHomepageData();
  return <HomeClient initial={initial} />;
}
