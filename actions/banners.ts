import axios from "axios";
import { getServerSession } from "next-auth";

import { env } from "@/env.mjs";
import { authOptions } from "@/lib/auth";
import { AppBannerType } from "@/lib/types";

export async function getAppBanners(
  locationId?: string,
  section?: "A" | "B"
): Promise<AppBannerType[]> {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return [];
  }

  try {
    const params: Record<string, string> = {};
    if (locationId) params.location = locationId;
    if (section) params.section = section;

    const res = await axios.get(
      `${env.BACKEND_URL}/api/v1/staff/app-banners/`,
      {
        params,
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
        timeout: 8000,
      }
    );
    return (res.data?.data ?? []) as AppBannerType[];
  } catch (error) {
    return [];
  }
}
