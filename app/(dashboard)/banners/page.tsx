import {
  getAppBanners,
  getBannerLocations,
  getBannerLocationsMeta,
} from "@/actions/banners";
import {
  AppBannerType,
  BannerLocationMetaType,
  BannerLocationType,
} from "@/lib/types";
import { BannersManager } from "./_components/banners-manager";

export const dynamic = "force-dynamic";

export default async function AppBannersPage() {
  const [banners, bannerLocations, bannerMeta]: [
    AppBannerType[],
    BannerLocationType[],
    BannerLocationMetaType,
  ] = await Promise.all([
    getAppBanners(),
    getBannerLocations(),
    getBannerLocationsMeta(),
  ]);

  return (
    <div className="bg-white min-h-full p-4 md:p-6 rounded-md">
      <div className="border-b pb-4 mb-6">
        <h2 className="text-2xl font-semibold">App Banners</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Manage geo-fenced (India · 5 States · up to 100 km radius) mobile app banner images for Section A (Home Page) and Section B (Other Page). Maximum 3 photos per section for each zone.
        </p>
      </div>
      <BannersManager
        initialBanners={banners}
        initialBannerLocations={bannerLocations}
        bannerMeta={bannerMeta}
      />
    </div>
  );
}
