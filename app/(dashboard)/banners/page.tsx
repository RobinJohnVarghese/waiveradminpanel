import {
  getAppBanners,
  getBannerLocations,
  getBannerLocationsMeta,
} from "@/actions/banners";
import { getLocations } from "@/actions/ride-cost";
import {
  AppBannerType,
  BannerLocationMetaType,
  BannerLocationType,
  Location,
} from "@/lib/types";
import { BannersManager } from "./_components/banners-manager";

export const dynamic = "force-dynamic";

export default async function AppBannersPage() {
  const [locations, banners, bannerLocations, bannerMeta]: [
    Location[],
    AppBannerType[],
    BannerLocationType[],
    BannerLocationMetaType,
  ] = await Promise.all([
    getLocations(),
    getAppBanners(),
    getBannerLocations(),
    getBannerLocationsMeta(),
  ]);

  return (
    <div className="bg-white min-h-full p-4 md:p-6 rounded-md">
      <div className="border-b pb-4 mb-6">
        <h2 className="text-2xl font-semibold">App Banners</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Manage geo-fenced (India · 5 States · up to 100 km radius) and location-specific mobile app banner images for Section A (Home Page) and Section B (Other Page). Maximum 3 photos per section for each location.
        </p>
      </div>
      <BannersManager
        initialBanners={banners}
        locations={locations}
        initialBannerLocations={bannerLocations}
        bannerMeta={bannerMeta}
      />
    </div>
  );
}
