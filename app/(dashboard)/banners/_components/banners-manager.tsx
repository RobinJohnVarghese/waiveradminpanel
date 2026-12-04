"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  ImagePlus,
  Loader2,
  MapPin,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppBannerType, Location } from "@/lib/types";
import { formatImageUrl } from "@/utils/helper";

interface BannersManagerProps {
  initialBanners: AppBannerType[];
  locations: Location[];
}

interface BannerSectionPanelProps {
  section: "A" | "B";
  title: string;
  subtitle: string;
  locations: Location[];
  banners: AppBannerType[];
  onRefresh: () => Promise<void>;
}

const SLOTS = [1, 2, 3] as const;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function BannerSectionPanel({
  section,
  title,
  subtitle,
  locations,
  banners,
  onRefresh,
}: BannerSectionPanelProps) {
  const { data: session } = useSession();
  const [selectedLocation, setSelectedLocation] = useState<string>(
    locations.length > 0 ? String(locations[0].id) : ""
  );
  const [pendingFiles, setPendingFiles] = useState<Record<number, File | null>>({});
  const [previewUrls, setPreviewUrls] = useState<Record<number, string>>({});
  const [busySlot, setBusySlot] = useState<number | null>(null);
  const [isSavingAll, setIsSavingAll] = useState<boolean>(false);

  useEffect(() => {
    if (!selectedLocation && locations.length > 0) {
      setSelectedLocation(String(locations[0].id));
    }
  }, [locations, selectedLocation]);

  useEffect(() => {
    return () => {
      Object.values(previewUrls).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [previewUrls]);

  const handleLocationChange = (locId: string) => {
    Object.values(previewUrls).forEach((url) => {
      if (url) URL.revokeObjectURL(url);
    });
    setPendingFiles({});
    setPreviewUrls({});
    setSelectedLocation(locId);
  };

  const sectionBanners = banners.filter(
    (b) => String(b.location) === selectedLocation && b.section === section
  );

  const getBannerForSlot = (slot: number) =>
    sectionBanners.find((b) => b.slot === slot);

  const handleFileSelect = (slot: number, file?: File) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error("Please select a valid image (JPG, PNG, WEBP, or GIF).");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error("Image size must be 10 MB or smaller.");
      return;
    }
    if (previewUrls[slot]) {
      URL.revokeObjectURL(previewUrls[slot]);
    }
    const nextUrl = URL.createObjectURL(file);
    setPendingFiles((prev) => ({ ...prev, [slot]: file }));
    setPreviewUrls((prev) => ({ ...prev, [slot]: nextUrl }));
  };

  const clearPendingSlot = (slot: number) => {
    if (previewUrls[slot]) {
      URL.revokeObjectURL(previewUrls[slot]);
    }
    setPendingFiles((prev) => ({ ...prev, [slot]: null }));
    setPreviewUrls((prev) => {
      const copy = { ...prev };
      delete copy[slot];
      return copy;
    });
  };

  const uploadSlot = async (slot: number) => {
    const file = pendingFiles[slot];
    if (!file || !selectedLocation) return;

    const formData = new FormData();
    formData.append("location", selectedLocation);
    formData.append("section", section);
    formData.append("slot", String(slot));
    formData.append("image", file);
    formData.append("is_active", "true");

    await axios.post(
      `${process.env.BACKEND_URL}/api/v1/staff/app-banner/`,
      formData,
      {
        headers: {
          Authorization: `Bearer ${session?.accessToken}`,
        },
      }
    );
  };

  const handleSaveSlot = async (slot: number) => {
    if (!pendingFiles[slot]) return;
    setBusySlot(slot);
    try {
      await uploadSlot(slot);
      clearPendingSlot(slot);
      await onRefresh();
      toast.success(`Section ${section} - Photo ${slot} saved`);
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        "Failed to upload banner";
      toast.error(msg);
    } finally {
      setBusySlot(null);
    }
  };

  const handleSaveAllPending = async () => {
    const slotsToUpload = SLOTS.filter((slot) => Boolean(pendingFiles[slot]));
    if (slotsToUpload.length === 0) return;

    setIsSavingAll(true);
    try {
      for (const slot of slotsToUpload) {
        await uploadSlot(slot);
        clearPendingSlot(slot);
      }
      await onRefresh();
      toast.success(
        `Saved ${slotsToUpload.length} photo${slotsToUpload.length > 1 ? "s" : ""} for Section ${section}`
      );
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        "Failed to upload one or more banners";
      toast.error(msg);
    } finally {
      setIsSavingAll(false);
    }
  };

  const handleDeleteSlot = async (banner: AppBannerType) => {
    setBusySlot(banner.slot);
    try {
      await axios.delete(
        `${process.env.BACKEND_URL}/api/v1/staff/app-banner/?id=${banner.id}`,
        {
          headers: {
            Authorization: `Bearer ${session?.accessToken}`,
          },
        }
      );
      clearPendingSlot(banner.slot);
      await onRefresh();
      toast.success(`Section ${section} - Photo ${banner.slot} removed`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to remove banner");
    } finally {
      setBusySlot(null);
    }
  };

  const pendingCount = SLOTS.filter((s) => Boolean(pendingFiles[s])).length;
  const uploadedCount = sectionBanners.length;

  return (
    <section className="border rounded-lg p-5 bg-card shadow-sm space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-lg font-semibold">{title}</h3>
            <Badge variant="secondary">{uploadedCount} / 3 Photos</Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-60">
            <Select
              value={selectedLocation}
              onValueChange={handleLocationChange}
            >
              <SelectTrigger>
                <div className="flex items-center gap-2 truncate">
                  <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                  <SelectValue placeholder="Select location" />
                </div>
              </SelectTrigger>
              <SelectContent>
                {locations.map((loc) => (
                  <SelectItem key={loc.id} value={String(loc.id)}>
                    {loc.name}
                    {loc.status === "BCD" ? " (Blocked)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {pendingCount > 0 && (
            <Button
              type="button"
              onClick={handleSaveAllPending}
              disabled={isSavingAll || busySlot !== null}
            >
              {isSavingAll ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-2" />
              )}
              Save All ({pendingCount})
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {SLOTS.map((slot) => {
          const existingBanner = getBannerForSlot(slot);
          const pendingFile = pendingFiles[slot];
          const previewSrc =
            previewUrls[slot] ||
            (existingBanner
              ? existingBanner.image_url || formatImageUrl(existingBanner.image)
              : "");
          const isBusy = busySlot === slot || isSavingAll;

          return (
            <div
              key={slot}
              className="border rounded-lg p-3 flex flex-col gap-3 bg-muted/20"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Photo Slot {slot}</span>
                {pendingFile ? (
                  <Badge className="bg-amber-500 text-white hover:bg-amber-500">
                    Unsaved
                  </Badge>
                ) : existingBanner ? (
                  <Badge className="bg-green-600 text-white hover:bg-green-600">
                    Uploaded
                  </Badge>
                ) : (
                  <Badge variant="outline">Empty</Badge>
                )}
              </div>

              <label className="relative flex flex-col items-center justify-center w-full h-44 rounded-md border border-dashed border-gray-300 bg-white overflow-hidden cursor-pointer hover:border-primary transition-colors">
                {previewSrc ? (
                  <Image
                    src={previewSrc}
                    alt={`Section ${section} Slot ${slot}`}
                    fill
                    className="object-contain p-1"
                    unoptimized
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-muted-foreground p-4 text-center">
                    <ImagePlus className="h-9 w-9 mb-2 text-gray-400" />
                    <span className="text-xs font-medium">
                      Click to choose photo {slot}
                    </span>
                    <span className="text-[11px] text-gray-400 mt-1">
                      JPG, PNG, WEBP (max 10 MB)
                    </span>
                  </div>
                )}

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  disabled={isBusy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    handleFileSelect(slot, file);
                    e.target.value = "";
                  }}
                />
              </label>

              <div className="flex items-center justify-between gap-2">
                {pendingFile ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleSaveSlot(slot)}
                      disabled={isBusy}
                    >
                      {busySlot === slot ? (
                        <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4 mr-1" />
                      )}
                      Upload
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => clearPendingSlot(slot)}
                      disabled={isBusy}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </>
                ) : existingBanner ? (
                  <>
                    <label className="flex-1">
                      <span className="inline-flex items-center justify-center w-full h-9 px-3 text-xs font-medium rounded-md border bg-background hover:bg-accent cursor-pointer">
                        Replace Photo
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="hidden"
                        disabled={isBusy}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          handleFileSelect(slot, file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDeleteSlot(existingBanner)}
                      disabled={isBusy}
                    >
                      {busySlot === slot ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </>
                ) : (
                  <label className="w-full">
                    <span className="inline-flex items-center justify-center w-full h-9 px-3 text-xs font-medium rounded-md border bg-background hover:bg-accent cursor-pointer">
                      <ImagePlus className="h-4 w-4 mr-1.5" />
                      Select Image
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      disabled={isBusy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        handleFileSelect(slot, file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function BannersManager({
  initialBanners,
  locations,
}: BannersManagerProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const [banners, setBanners] = useState<AppBannerType[]>(initialBanners);

  useEffect(() => {
    setBanners(initialBanners);
  }, [initialBanners]);

  const refreshBanners = async () => {
    try {
      const res = await axios.get(
        `${process.env.BACKEND_URL}/api/v1/staff/app-banners/`,
        {
          headers: {
            Authorization: `Bearer ${session?.accessToken}`,
          },
        }
      );
      if (Array.isArray(res.data?.data)) {
        setBanners(res.data.data);
      }
      router.refresh();
    } catch {
      router.refresh();
    }
  };

  if (!locations || locations.length === 0) {
    return (
      <div className="border rounded-lg p-8 text-center space-y-3 bg-muted/20">
        <p className="text-base font-medium">No locations found</p>
        <p className="text-sm text-muted-foreground">
          Please add at least one location before uploading Section A and Section B banners.
        </p>
        <Link
          href="/location/new"
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Add Location
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-muted/30 border">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mr-2">
          Location Summary:
        </span>
        {locations.map((loc) => {
          const countA = banners.filter(
            (b) => String(b.location) === String(loc.id) && b.section === "A"
          ).length;
          const countB = banners.filter(
            (b) => String(b.location) === String(loc.id) && b.section === "B"
          ).length;
          return (
            <Badge key={loc.id} variant="outline" className="bg-white py-1 px-2.5">
              {loc.name}: A ({countA}/3) · B ({countB}/3)
            </Badge>
          );
        })}
      </div>

      <BannerSectionPanel
        section="A"
        title="Section A — Home Page Banners"
        subtitle="Shown on the Home page carousel in the user's mobile app for the selected location."
        locations={locations}
        banners={banners}
        onRefresh={refreshBanners}
      />

      <BannerSectionPanel
        section="B"
        title="Section B — Other Page Banners"
        subtitle="Shown on the secondary page in the user's mobile app for the selected location."
        locations={locations}
        banners={banners}
        onRefresh={refreshBanners}
      />
    </div>
  );
}
