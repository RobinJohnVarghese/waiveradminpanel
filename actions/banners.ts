import axios from "axios";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { env } from "@/env.mjs";
import { authOptions } from "@/lib/auth";
import {
  AppBannerType,
  BannerLocationMetaType,
  BannerLocationType,
} from "@/lib/types";

const DEFAULT_META: BannerLocationMetaType = {
  country: "India",
  country_locked: true,
  min_radius_km: 1,
  max_radius_km: 100,
  states: [
    { id: null, name: "Kerala", districts: [] },
    { id: null, name: "Tamil Nadu", districts: [] },
    { id: null, name: "Karnataka", districts: [] },
    { id: null, name: "Telangana", districts: [] },
    { id: null, name: "Andhra Pradesh", districts: [] },
  ],
};

function getBackendBaseUrl() {
  return (env.BACKEND_URL || "").replace(/\/$/, "");
}

export async function getAppBanners(
  locationId?: string,
  section?: "A" | "B"
): Promise<AppBannerType[]> {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken || session?.error) {
    redirect("/login?clearSession=true");
  }

  try {
    const params: Record<string, string> = {};
    if (locationId) params.location = locationId;
    if (section) params.section = section;

    const res = await axios.get(
      `${getBackendBaseUrl()}/api/v1/staff/app-banners/`,
      {
        params,
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
        timeout: 8000,
      }
    );
    return (res.data?.data ?? []) as AppBannerType[];
  } catch (error: any) {
    if (error?.response?.status === 401) {
      redirect("/login?clearSession=true");
    }
    return [];
  }
}

export async function getBannerLocations(): Promise<BannerLocationType[]> {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken || session?.error) {
    redirect("/login?clearSession=true");
  }

  try {
    const res = await axios.get(
      `${getBackendBaseUrl()}/api/v1/staff/banner-locations/`,
      {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
        timeout: 8000,
      }
    );
    return (res.data?.data ?? []) as BannerLocationType[];
  } catch (error: any) {
    if (error?.response?.status === 401) {
      redirect("/login?clearSession=true");
    }
    return [];
  }
}

export async function getBannerLocationsMeta(): Promise<BannerLocationMetaType> {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken || session?.error) {
    redirect("/login?clearSession=true");
  }

  try {
    const res = await axios.get(
      `${getBackendBaseUrl()}/api/v1/staff/banner-locations/meta/`,
      {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
        timeout: 8000,
      }
    );
    return (res.data?.data ?? DEFAULT_META) as BannerLocationMetaType;
  } catch (error: any) {
    if (error?.response?.status === 401) {
      redirect("/login?clearSession=true");
    }
    return DEFAULT_META;
  }
}
