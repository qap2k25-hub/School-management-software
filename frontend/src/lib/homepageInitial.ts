// Homepage data fetched on the server (2026-12-21, SSR first paint):
// the server page passes this to the client homepage so the first
// HTML already carries the institution's name/logo/slogan/cards —
// no blank state while client fetches run. Client fetches still run
// afterwards and refresh every value, so nothing here can go stale
// on screen. Any field may be null/empty when the backend was
// unreachable during SSR; the client then loads it as before.
import type {
  BannerSettings,
  GeneratedBannerAdmin,
  PublicBoardResult,
  PublicDirector,
  PublicDivisionInfo,
  PublicDivisionSwitches,
  PublicEvent,
  PublicInfo,
  PublicNotice,
  PublicBanner,
  PublicTestimonial,
} from '@/lib/api';

export interface HomepageInitialData {
  info: PublicInfo | null;
  divisionSwitches: PublicDivisionSwitches | null;
  notices: PublicNotice[] | null;
  testimonials: PublicTestimonial[] | null;
  directors: PublicDirector[] | null;
  events: PublicEvent[] | null;
  divisionInfos: PublicDivisionInfo[] | null;
  boardResults: PublicBoardResult[] | null;
  activeBanner: PublicBanner | null;
  generatedBanner: GeneratedBannerAdmin | null;
  bannerSettings: BannerSettings | null;
}

export const EMPTY_HOMEPAGE_INITIAL: HomepageInitialData = {
  info: null,
  divisionSwitches: null,
  notices: null,
  testimonials: null,
  directors: null,
  events: null,
  divisionInfos: null,
  boardResults: null,
  activeBanner: null,
  generatedBanner: null,
  bannerSettings: null,
};
