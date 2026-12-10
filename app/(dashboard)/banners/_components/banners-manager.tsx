"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AppBannerType,
  BannerConflictType,
  BannerLocationMetaType,
  BannerLocationType,
  BannerPlaceSuggestionType,
  Location,
} from "@/lib/types";
import { formatImageUrl } from "@/utils/helper";

interface BannersManagerProps {
  initialBanners: AppBannerType[];
  locations: Location[];
  initialBannerLocations: BannerLocationType[];
  bannerMeta: BannerLocationMetaType;
}

type TargetOption = {
  key: string; // "geo:<uuid>" | "loc:<id>"
  kind: "geo" | "legacy";
  id: string;
  label: string;
  subLabel?: string;
  radiusKm?: number;
};

interface BannerSectionPanelProps {
  section: "A" | "B";
  title: string;
  subtitle: string;
  targetOptions: TargetOption[];
  activeTargetKey: string;
  onTargetChange: (nextKey: string) => void;
  banners: AppBannerType[];
  onRefresh: () => Promise<void>;
}

const SLOTS = [1, 2, 3] as const;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function getApiBaseUrl() {
  return (process.env.BACKEND_URL || "").replace(/\/$/, "");
}

function BannerSectionPanel({
  section,
  title,
  subtitle,
  targetOptions,
  activeTargetKey,
  onTargetChange,
  banners,
  onRefresh,
}: BannerSectionPanelProps) {
  const { data: session } = useSession();
  const [pendingFiles, setPendingFiles] = useState<Record<number, File | null>>({});
  const [previewUrls, setPreviewUrls] = useState<Record<number, string>>({});
  const [slotLinks, setSlotLinks] = useState<Record<number, string>>({});
  const [busySlot, setBusySlot] = useState<number | null>(null);
  const [savingLinkSlot, setSavingLinkSlot] = useState<number | null>(null);
  const [isSavingAll, setIsSavingAll] = useState<boolean>(false);
  const [uploadConflicts, setUploadConflicts] = useState<BannerConflictType[]>([]);
  const [confirmOverlapUpload, setConfirmOverlapUpload] = useState<boolean>(false);

  const selectedOption = useMemo(
    () => targetOptions.find((opt) => opt.key === activeTargetKey) || null,
    [targetOptions, activeTargetKey]
  );

  const sectionBanners = useMemo(
    () =>
      banners.filter((b) => {
        if (b.section !== section) return false;
        if (!selectedOption) return false;
        if (selectedOption.kind === "geo") {
          return String(b.banner_location || "") === selectedOption.id;
        }
        return String(b.location || "") === selectedOption.id && !b.banner_location;
      }),
    [banners, section, selectedOption]
  );

  useEffect(() => {
    const nextLinks: Record<number, string> = {};
    for (const s of SLOTS) {
      const existing = sectionBanners.find((b) => b.slot === s);
      nextLinks[s] = existing?.redirect_url || "";
    }
    setSlotLinks(nextLinks);
  }, [sectionBanners, activeTargetKey]);

  useEffect(() => {
    return () => {
      Object.values(previewUrls).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [previewUrls]);

  const handleTargetChange = (nextKey: string) => {
    Object.values(previewUrls).forEach((url) => {
      if (url) URL.revokeObjectURL(url);
    });
    setPendingFiles({});
    setPreviewUrls({});
    setSlotLinks({});
    setUploadConflicts([]);
    setConfirmOverlapUpload(false);
    onTargetChange(nextKey);
  };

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
    if (!file || !selectedOption) return;

    const formData = new FormData();
    if (selectedOption.kind === "geo") {
      formData.append("banner_location", selectedOption.id);
    } else {
      formData.append("location", selectedOption.id);
    }
    formData.append("section", section);
    formData.append("slot", String(slot));
    formData.append("image", file);
    const rawUrl = (slotLinks[slot] || "").trim();
    const normalizedUrl =
      rawUrl && !/^https?:\/\//i.test(rawUrl) && !rawUrl.includes("://")
        ? `https://${rawUrl}`
        : rawUrl;
    formData.append("redirect_url", normalizedUrl);
    formData.append("is_active", "true");
    if (confirmOverlapUpload) {
      formData.append("confirm_overlap", "true");
    }

    await axios.post(
      `${getApiBaseUrl()}/api/v1/staff/app-banner/`,
      formData,
      {
        headers: {
          Authorization: `Bearer ${session?.accessToken}`,
        },
      }
    );
  };

  const handleUploadError = (error: any, fallback: string) => {
    const respData = error?.response?.data;
    const conflicts = respData?.error?.conflicts;
    if (error?.response?.status === 409 && Array.isArray(conflicts)) {
      setUploadConflicts(conflicts);
    }
    const msg =
      respData?.message ||
      (typeof respData?.error === "string" ? respData.error : "") ||
      fallback;
    toast.error(msg);
  };

  const handleSaveSlot = async (slot: number) => {
    if (!pendingFiles[slot]) return;
    setBusySlot(slot);
    setUploadConflicts([]);
    try {
      await uploadSlot(slot);
      clearPendingSlot(slot);
      setConfirmOverlapUpload(false);
      await onRefresh();
      toast.success(`Section ${section} - Photo ${slot} saved`);
    } catch (error: any) {
      handleUploadError(error, "Failed to upload banner");
    } finally {
      setBusySlot(null);
    }
  };

  const handleSaveAllPending = async () => {
    const slotsToUpload = SLOTS.filter((slot) => Boolean(pendingFiles[slot]));
    if (slotsToUpload.length === 0) return;

    setIsSavingAll(true);
    setUploadConflicts([]);
    try {
      for (const slot of slotsToUpload) {
        await uploadSlot(slot);
        clearPendingSlot(slot);
      }
      setConfirmOverlapUpload(false);
      await onRefresh();
      toast.success(
        `Saved ${slotsToUpload.length} photo${slotsToUpload.length > 1 ? "s" : ""} for Section ${section}`
      );
    } catch (error: any) {
      handleUploadError(error, "Failed to upload one or more banners");
    } finally {
      setIsSavingAll(false);
    }
  };

  const handleSaveSlotLink = async (banner: AppBannerType) => {
    const rawUrl = (slotLinks[banner.slot] || "").trim();
    const nextUrl =
      rawUrl && !/^https?:\/\//i.test(rawUrl) && !rawUrl.includes("://")
        ? `https://${rawUrl}`
        : rawUrl;
    if (nextUrl) {
      try {
        const parsed = new URL(nextUrl);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          throw new Error("Invalid protocol");
        }
      } catch {
        toast.error("Please enter a valid external URL (e.g. https://example.com)");
        return;
      }
    }
    setSavingLinkSlot(banner.slot);
    try {
      await axios.put(
        `${getApiBaseUrl()}/api/v1/staff/app-banner/`,
        {
          id: banner.id,
          redirect_url: nextUrl,
        },
        {
          headers: {
            Authorization: `Bearer ${session?.accessToken}`,
          },
        }
      );
      await onRefresh();
      toast.success(
        nextUrl
          ? `Section ${section} - Slot ${banner.slot} redirect link saved`
          : `Section ${section} - Slot ${banner.slot} redirect link cleared`
      );
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Failed to save redirect link"
      );
    } finally {
      setSavingLinkSlot(null);
    }
  };

  const handleDeleteSlot = async (banner: AppBannerType) => {
    setBusySlot(banner.slot);
    try {
      await axios.delete(
        `${getApiBaseUrl()}/api/v1/staff/app-banner/?id=${banner.id}`,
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
          <div className="w-72">
            <Select
              value={activeTargetKey}
              onValueChange={handleTargetChange}
            >
              <SelectTrigger>
                <div className="flex items-center gap-2 truncate">
                  <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                  <SelectValue placeholder="Select location" />
                </div>
              </SelectTrigger>
              <SelectContent>
                {targetOptions.map((opt) => (
                  <SelectItem key={opt.key} value={opt.key}>
                    {opt.label}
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

      {uploadConflicts.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-2 text-sm text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>Radius Conflict: Another location already has banner images in this area</span>
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs">
            {uploadConflicts.map((c) => (
              <li key={c.id}>{c.message}</li>
            ))}
          </ul>
          <label className="flex items-center gap-2 pt-1 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={confirmOverlapUpload}
              onChange={(e) => setConfirmOverlapUpload(e.target.checked)}
              className="rounded border-amber-500"
            />
            Upload anyway (allow overlapping radius banners)
          </label>
        </div>
      )}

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

              {/* Redirect Link Input for this Photo Slot */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1">
                    <Link2 className="h-3 w-3" />
                    External Site Link (opens on tap)
                  </Label>
                  {existingBanner?.redirect_url && (
                    <a
                      href={existingBanner.redirect_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-primary hover:underline inline-flex items-center gap-0.5"
                    >
                      Open
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="text"
                    inputMode="url"
                    value={slotLinks[slot] ?? ""}
                    onChange={(e) =>
                      setSlotLinks((prev) => ({
                        ...prev,
                        [slot]: e.target.value,
                      }))
                    }
                    placeholder="https://example.com/offer"
                    className="h-8 text-xs bg-white"
                    disabled={isBusy || savingLinkSlot === slot}
                  />
                  {existingBanner &&
                    !pendingFile &&
                    (slotLinks[slot] ?? "") !==
                      (existingBanner.redirect_url || "") && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-8 px-2.5 text-xs shrink-0"
                        onClick={() => handleSaveSlotLink(existingBanner)}
                        disabled={savingLinkSlot === slot}
                      >
                        {savingLinkSlot === slot ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <>
                            <Save className="h-3.5 w-3.5 mr-1" />
                            Save
                          </>
                        )}
                      </Button>
                    )}
                </div>
              </div>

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
  initialBannerLocations,
  bannerMeta,
}: BannersManagerProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const [banners, setBanners] = useState<AppBannerType[]>(initialBanners);
  const [bannerLocations, setBannerLocations] = useState<BannerLocationType[]>(
    initialBannerLocations
  );

  // Add Geo Location form state
  const [showAddZone, setShowAddZone] = useState<boolean>(false);
  const [selectedState, setSelectedState] = useState<string>(
    bannerMeta.states[0]?.name || "Kerala"
  );
  const [selectedDistrict, setSelectedDistrict] = useState<string>("");
  const [subDistrict, setSubDistrict] = useState<string>("");
  const [placeName, setPlaceName] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [suggestions, setSuggestions] = useState<BannerPlaceSuggestionType[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [googlePlaceId, setGooglePlaceId] = useState<string>("");
  const [formattedAddress, setFormattedAddress] = useState<string>("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [radiusKm, setRadiusKm] = useState<string>("20");
  const [conflicts, setConflicts] = useState<BannerConflictType[]>([]);
  const [hasImageConflict, setHasImageConflict] = useState<boolean>(false);
  const [confirmOverlap, setConfirmOverlap] = useState<boolean>(false);
  const [isCheckingConflict, setIsCheckingConflict] = useState<boolean>(false);
  const [isCreatingZone, setIsCreatingZone] = useState<boolean>(false);
  const [isCreatingTestZone, setIsCreatingTestZone] = useState<boolean>(false);
  const [deletingZoneId, setDeletingZoneId] = useState<string | null>(null);

  const hasAbuDhabiTestZone = useMemo(
    () =>
      bannerLocations.some(
        (z) =>
          z.is_test_zone &&
          z.place_name.toLowerCase().includes("abu dhabi")
      ),
    [bannerLocations]
  );

  const targetOptions = useMemo<TargetOption[]>(() => {
    const geoOpts: TargetOption[] = bannerLocations.map((z) => ({
      key: `geo:${z.id}`,
      kind: "geo",
      id: z.id,
      label: `${z.is_test_zone ? "🧪 [Test] " : "📍 "}${z.place_name}${z.sub_district && z.sub_district.toLowerCase() !== z.place_name.toLowerCase() ? `, ${z.sub_district}` : ""}, ${z.district} (${z.radius_km} km)`,
      subLabel: `${z.state} · ${z.country}`,
      radiusKm: z.radius_km,
    }));
    const legacyOpts: TargetOption[] = locations.map((loc) => ({
      key: `loc:${loc.id}`,
      kind: "legacy",
      id: String(loc.id),
      label: `${loc.name}${loc.status === "BCD" ? " (Blocked)" : ""}`,
    }));
    return [...geoOpts, ...legacyOpts];
  }, [bannerLocations, locations]);

  const [sectionATargetKey, setSectionATargetKey] = useState<string>(
    targetOptions[0]?.key || ""
  );
  const [sectionBTargetKey, setSectionBTargetKey] = useState<string>(
    targetOptions[0]?.key || ""
  );

  useEffect(() => {
    setBanners(initialBanners);
  }, [initialBanners]);

  useEffect(() => {
    setBannerLocations(initialBannerLocations);
  }, [initialBannerLocations]);

  useEffect(() => {
    if (!sectionATargetKey && targetOptions.length > 0) {
      setSectionATargetKey(targetOptions[0].key);
    }
    if (!sectionBTargetKey && targetOptions.length > 0) {
      setSectionBTargetKey(targetOptions[0].key);
    }
  }, [targetOptions, sectionATargetKey, sectionBTargetKey]);

  const districtsForSelectedState = useMemo(() => {
    const match = bannerMeta.states.find((s) => s.name === selectedState);
    return match?.districts || [];
  }, [bannerMeta.states, selectedState]);

  // Debounced place suggestions search constrained to India + 5 states
  useEffect(() => {
    if (!showAddZone || !session?.accessToken) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await axios.get(
          `${getApiBaseUrl()}/api/v1/staff/banner-locations/search/`,
          {
            params: {
              q: trimmed,
              state: selectedState,
              district: selectedDistrict || undefined,
              sub_district: subDistrict || undefined,
            },
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }
        );
        setSuggestions(res.data?.data?.suggestions || []);
      } catch {
        setSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [
    searchQuery,
    selectedState,
    selectedDistrict,
    subDistrict,
    showAddZone,
    session?.accessToken,
  ]);

  // Debounced live radius conflict check
  const runConflictCheck = useCallback(
    async (
      latVal: number | null,
      lngVal: number | null,
      placeText: string,
      placeIdVal: string,
      radVal: string
    ) => {
      const parsedRadius = Number(radVal);
      if (
        !session?.accessToken ||
        !Number.isFinite(parsedRadius) ||
        parsedRadius < bannerMeta.min_radius_km ||
        parsedRadius > bannerMeta.max_radius_km
      ) {
        setConflicts([]);
        setHasImageConflict(false);
        return;
      }

      if ((latVal === null || lngVal === null) && !placeIdVal && !placeText) {
        return;
      }

      setIsCheckingConflict(true);
      try {
        const payload: Record<string, any> = {
          radius_km: parsedRadius,
          state: selectedState,
        };
        if (latVal !== null && lngVal !== null) {
          payload.latitude = latVal;
          payload.longitude = lngVal;
        } else if (placeIdVal) {
          payload.google_place_id = placeIdVal;
        } else {
          payload.address = placeText;
        }

        const res = await axios.post(
          `${getApiBaseUrl()}/api/v1/staff/banner-locations/check-conflict/`,
          payload,
          {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }
        );
        const data = res.data?.data;
        setConflicts(data?.conflicts || []);
        setHasImageConflict(Boolean(data?.has_image_conflict));
      } catch {
        // Ignore transient lookup error while typing
      } finally {
        setIsCheckingConflict(false);
      }
    },
    [
      session?.accessToken,
      selectedState,
      bannerMeta.min_radius_km,
      bannerMeta.max_radius_km,
    ]
  );

  useEffect(() => {
    if (!showAddZone) return;
    if (latitude === null || longitude === null) return;
    const timer = setTimeout(() => {
      runConflictCheck(
        latitude,
        longitude,
        placeName,
        googlePlaceId,
        radiusKm
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [
    showAddZone,
    latitude,
    longitude,
    radiusKm,
    placeName,
    googlePlaceId,
    runConflictCheck,
  ]);

  const handleSelectSuggestion = async (item: BannerPlaceSuggestionType) => {
    setSuggestions([]);
    setSearchQuery(item.description || item.place_name);
    setConfirmOverlap(false);

    if (item.state) {
      setSelectedState(item.state);
    }

    if (item.place_id && session?.accessToken) {
      try {
        const res = await axios.get(
          `${getApiBaseUrl()}/api/v1/staff/banner-locations/search/`,
          {
            params: { place_id: item.place_id, state: item.state || selectedState },
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }
        );
        const details = res.data?.data;
        if (details) {
          if (details.state) setSelectedState(details.state);
          if (details.district) setSelectedDistrict(details.district);
          if (details.sub_district) setSubDistrict(details.sub_district);
          setPlaceName(details.place_name || item.place_name);
          setFormattedAddress(details.formatted_address || item.description);
          setGooglePlaceId(details.google_place_id || item.place_id);
          setLatitude(details.latitude);
          setLongitude(details.longitude);
          return;
        }
      } catch {
        // Fallback to prediction values below
      }
    }

    if (item.district) setSelectedDistrict(item.district);
    if (item.sub_district) setSubDistrict(item.sub_district);
    setPlaceName(item.place_name);
    setFormattedAddress(item.description || "");
    setGooglePlaceId(item.place_id || "");
    setLatitude(item.latitude);
    setLongitude(item.longitude);
  };

  const refreshAll = async () => {
    try {
      const [bannersRes, zonesRes] = await Promise.all([
        axios.get(`${getApiBaseUrl()}/api/v1/staff/app-banners/`, {
          headers: { Authorization: `Bearer ${session?.accessToken}` },
        }),
        axios.get(`${getApiBaseUrl()}/api/v1/staff/banner-locations/`, {
          headers: { Authorization: `Bearer ${session?.accessToken}` },
        }),
      ]);
      if (Array.isArray(bannersRes.data?.data)) {
        setBanners(bannersRes.data.data);
      }
      if (Array.isArray(zonesRes.data?.data)) {
        setBannerLocations(zonesRes.data.data);
      }
      router.refresh();
    } catch {
      router.refresh();
    }
  };

  const resetZoneForm = () => {
    setSelectedDistrict("");
    setSubDistrict("");
    setPlaceName("");
    setSearchQuery("");
    setSuggestions([]);
    setGooglePlaceId("");
    setFormattedAddress("");
    setLatitude(null);
    setLongitude(null);
    setRadiusKm("20");
    setConflicts([]);
    setHasImageConflict(false);
    setConfirmOverlap(false);
  };

  const handleCreateGeoZone = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedRadius = Number(radiusKm);
    if (
      !Number.isInteger(parsedRadius) ||
      parsedRadius < bannerMeta.min_radius_km ||
      parsedRadius > bannerMeta.max_radius_km
    ) {
      toast.error(
        `Radius must be a whole number between ${bannerMeta.min_radius_km} and ${bannerMeta.max_radius_km} km.`
      );
      return;
    }
    if (!selectedDistrict.trim()) {
      toast.error("Please select or enter a district.");
      return;
    }
    const finalPlace = (placeName || subDistrict || searchQuery || selectedDistrict).trim();
    if (!finalPlace) {
      toast.error("Please search or enter a place / sub-district.");
      return;
    }

    setIsCreatingZone(true);
    try {
      const res = await axios.post(
        `${getApiBaseUrl()}/api/v1/staff/banner-locations/`,
        {
          country: "India",
          state: selectedState,
          district: selectedDistrict.trim(),
          sub_district: subDistrict.trim(),
          place_name: finalPlace,
          formatted_address: formattedAddress,
          google_place_id: googlePlaceId,
          latitude,
          longitude,
          radius_km: parsedRadius,
          confirm_overlap: confirmOverlap,
        },
        {
          headers: { Authorization: `Bearer ${session?.accessToken}` },
        }
      );
      const created: BannerLocationType | undefined = res.data?.data;
      await refreshAll();
      if (created?.id) {
        const nextKey = `geo:${created.id}`;
        setSectionATargetKey(nextKey);
        setSectionBTargetKey(nextKey);
      }
      resetZoneForm();
      setShowAddZone(false);
      toast.success(
        `Added ${created?.place_name || finalPlace} (${parsedRadius} km radius)`
      );
    } catch (error: any) {
      const respData = error?.response?.data;
      const respConflicts = respData?.error?.conflicts;
      if (error?.response?.status === 409 && Array.isArray(respConflicts)) {
        setConflicts(respConflicts);
        setHasImageConflict(true);
      }
      toast.error(respData?.message || "Failed to create banner location");
    } finally {
      setIsCreatingZone(false);
    }
  };

  const handleCreateAbuDhabiTestZone = async () => {
    setIsCreatingTestZone(true);
    try {
      const res = await axios.post(
        `${getApiBaseUrl()}/api/v1/staff/banner-locations/`,
        {
          is_test_zone: true,
          country: "United Arab Emirates",
          state: "Abu Dhabi",
          district: "Abu Dhabi",
          sub_district: "Developer Test",
          place_name: "Abu Dhabi (Flutter Test)",
          formatted_address: "24°27'45.1\"N 54°23'07.4\"E, Abu Dhabi, UAE",
          latitude: 24.4625246,
          longitude: 54.3853836,
          radius_km: 100,
          confirm_overlap: true,
        },
        {
          headers: { Authorization: `Bearer ${session?.accessToken}` },
        }
      );
      const created: BannerLocationType | undefined = res.data?.data;
      await refreshAll();
      if (created?.id) {
        const nextKey = `geo:${created.id}`;
        setSectionATargetKey(nextKey);
        setSectionBTargetKey(nextKey);
      }
      toast.success(
        "Added temporary Abu Dhabi test zone (100 km radius). Delete it anytime after testing."
      );
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Failed to add Abu Dhabi test zone"
      );
    } finally {
      setIsCreatingTestZone(false);
    }
  };

  const handleDeleteGeoZone = async (zone: BannerLocationType) => {
    setDeletingZoneId(zone.id);
    try {
      await axios.delete(
        `${getApiBaseUrl()}/api/v1/staff/banner-locations/?id=${zone.id}`,
        {
          headers: { Authorization: `Bearer ${session?.accessToken}` },
        }
      );
      await refreshAll();
      if (sectionATargetKey === `geo:${zone.id}`) {
        setSectionATargetKey("");
      }
      if (sectionBTargetKey === `geo:${zone.id}`) {
        setSectionBTargetKey("");
      }
      toast.success(`Deleted ${zone.place_name}`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to delete zone");
    } finally {
      setDeletingZoneId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Geo-fenced Location Setup & Summary */}
      <div className="border rounded-lg p-4 bg-muted/20 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">
              Geo-Fenced Banner Zones (India · 5 States · up to 100 km)
            </h3>
            <p className="text-xs text-muted-foreground">
              Add a state, district, sub-district/taluk, and radius in km. Banners are served only to mobile users inside that radius, and overlapping image zones trigger a conflict alert.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={hasAbuDhabiTestZone || isCreatingTestZone}
              onClick={handleCreateAbuDhabiTestZone}
              title="Temporary 100 km geo zone at 24.4625246, 54.3853836 for Flutter developer testing"
            >
              {isCreatingTestZone ? (
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-1.5" />
              )}
              {hasAbuDhabiTestZone
                ? "Abu Dhabi Test Zone Active"
                : "Add Abu Dhabi Test Zone (100 km)"}
            </Button>
            <Button
              type="button"
              variant={showAddZone ? "outline" : "default"}
              onClick={() => setShowAddZone((prev) => !prev)}
            >
              {showAddZone ? (
                <>
                  <X className="h-4 w-4 mr-1.5" />
                  Close Form
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-1.5" />
                  Add Banner Zone
                </>
              )}
            </Button>
          </div>
        </div>

        {showAddZone && (
          <form
            onSubmit={handleCreateGeoZone}
            className="border rounded-lg bg-white p-4 space-y-4 shadow-sm"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* 1. Country (Locked to India) */}
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  Country
                  <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                </Label>
                <Input value={bannerMeta.country || "India"} disabled readOnly />
              </div>

              {/* 2. State (Strictly 5 States) */}
              <div className="space-y-1.5">
                <Label>State (5 Allowed)</Label>
                <Select
                  value={selectedState}
                  onValueChange={(val) => {
                    setSelectedState(val);
                    setSelectedDistrict("");
                    setSuggestions([]);
                    setConflicts([]);
                    setHasImageConflict(false);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {bannerMeta.states.map((st) => (
                      <SelectItem key={st.name} value={st.name}>
                        {st.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* 3. District */}
              <div className="space-y-1.5">
                <Label>District</Label>
                {districtsForSelectedState.length > 0 ? (
                  <Select
                    value={selectedDistrict}
                    onValueChange={(val) => {
                      setSelectedDistrict(val);
                      setConfirmOverlap(false);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select district (e.g. Palakkad)" />
                    </SelectTrigger>
                    <SelectContent>
                      {districtsForSelectedState.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={selectedDistrict}
                    onChange={(e) => setSelectedDistrict(e.target.value)}
                    placeholder="e.g. Palakkad"
                  />
                )}
              </div>

              {/* 4. Sub-district / Taluk */}
              <div className="space-y-1.5">
                <Label>Sub-district / Taluk</Label>
                <Input
                  value={subDistrict}
                  onChange={(e) => setSubDistrict(e.target.value)}
                  placeholder="e.g. Taluk / Kalamassery"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Place Search Box with Autocomplete Suggestions */}
              <div className="md:col-span-2 space-y-1.5 relative">
                <Label>Search Place / Area (within 5 States)</Label>
                <div className="relative">
                  <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-3" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPlaceName(e.target.value);
                      setLatitude(null);
                      setLongitude(null);
                      setGooglePlaceId("");
                      setConflicts([]);
                      setHasImageConflict(false);
                    }}
                    placeholder={`Type place in ${selectedState} (e.g. Kalamassery, Edappally, Palakkad)...`}
                    className="pl-9 pr-9"
                  />
                  {isSearching && (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground absolute right-3 top-3" />
                  )}
                </div>

                {suggestions.length > 0 && (
                  <div className="absolute z-30 w-full mt-1 max-h-60 overflow-y-auto rounded-md border bg-white shadow-lg divide-y">
                    {suggestions.map((item, idx) => (
                      <button
                        key={`${item.place_id || item.description}-${idx}`}
                        type="button"
                        onClick={() => handleSelectSuggestion(item)}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-muted/60 flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="font-medium">{item.place_name}</div>
                          <div className="text-xs text-muted-foreground">
                            {item.description}
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          {item.state}
                        </Badge>
                      </button>
                    ))}
                  </div>
                )}

                {latitude !== null && longitude !== null && (
                  <p className="text-[11px] text-green-700 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Coordinates locked: {latitude.toFixed(4)}, {longitude.toFixed(4)}
                  </p>
                )}
              </div>

              {/* Radius (1 to 100 km) */}
              <div className="space-y-1.5">
                <Label>Radius (km, max 100)</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={bannerMeta.min_radius_km}
                    max={bannerMeta.max_radius_km}
                    value={radiusKm}
                    onChange={(e) => {
                      setRadiusKm(e.target.value);
                      setConfirmOverlap(false);
                    }}
                    placeholder="20"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      runConflictCheck(
                        latitude,
                        longitude,
                        [
                          placeName || searchQuery,
                          subDistrict,
                          selectedDistrict,
                          selectedState,
                        ]
                          .filter(Boolean)
                          .join(", "),
                        googlePlaceId,
                        radiusKm
                      )
                    }
                    disabled={isCheckingConflict}
                  >
                    {isCheckingConflict ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Check"
                    )}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Banners show only within {radiusKm || 0} km of this place.
                </p>
              </div>
            </div>

            {conflicts.length > 0 && (
              <div
                className={`rounded-lg border p-3 space-y-2 text-sm ${
                  hasImageConflict
                    ? "border-red-300 bg-red-50 text-red-900"
                    : "border-amber-300 bg-amber-50 text-amber-900"
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {hasImageConflict
                      ? "Conflict: Existing banner images found inside this radius!"
                      : "Overlap Notice: Radius overlaps another configured zone"}
                  </span>
                </div>
                <ul className="list-disc pl-5 space-y-1 text-xs">
                  {conflicts.map((c) => (
                    <li key={c.id}>{c.message}</li>
                  ))}
                </ul>
                {hasImageConflict && (
                  <label className="flex items-center gap-2 pt-1 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmOverlap}
                      onChange={(e) => setConfirmOverlap(e.target.checked)}
                    />
                    I understand — add this overlapping zone anyway
                  </label>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={resetZoneForm}>
                Reset
              </Button>
              <Button type="submit" disabled={isCreatingZone}>
                {isCreatingZone && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Save Banner Zone
              </Button>
            </div>
          </form>
        )}

        {/* Geo Zones List */}
        {bannerLocations.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mr-1">
              Geo Zones:
            </span>
            {bannerLocations.map((z) => {
              const countA = banners.filter(
                (b) => String(b.banner_location || "") === z.id && b.section === "A"
              ).length;
              const countB = banners.filter(
                (b) => String(b.banner_location || "") === z.id && b.section === "B"
              ).length;
              const key = `geo:${z.id}`;
              const isSelected = sectionATargetKey === key || sectionBTargetKey === key;
              return (
                <div
                  key={z.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                    z.is_test_zone ? "bg-amber-50 border-amber-300" : "bg-white"
                  } ${
                    isSelected ? "border-primary ring-1 ring-primary/30" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSectionATargetKey(key);
                      setSectionBTargetKey(key);
                    }}
                    className="font-medium hover:underline text-left flex items-center gap-1.5"
                  >
                    {z.is_test_zone ? (
                      <span className="rounded bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-900">
                        Test
                      </span>
                    ) : (
                      <span>📍</span>
                    )}
                    <span>
                      {z.place_name}, {z.district} ({z.radius_km} km) · A ({countA}/3) · B ({countB}/3)
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteGeoZone(z)}
                    disabled={deletingZoneId === z.id}
                    className="text-red-500 hover:text-red-700 ml-1"
                    title="Delete geo zone"
                  >
                    {deletingZoneId === z.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <X className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Legacy Locations Summary */}
        {locations.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mr-1">
              Location Summary:
            </span>
            {locations.map((loc) => {
              const countA = banners.filter(
                (b) =>
                  String(b.location || "") === String(loc.id) &&
                  !b.banner_location &&
                  b.section === "A"
              ).length;
              const countB = banners.filter(
                (b) =>
                  String(b.location || "") === String(loc.id) &&
                  !b.banner_location &&
                  b.section === "B"
              ).length;
              const key = `loc:${loc.id}`;
              return (
                <Badge
                  key={loc.id}
                  variant="outline"
                  className="bg-white py-1 px-2.5 cursor-pointer hover:bg-muted/40"
                  onClick={() => {
                    setSectionATargetKey(key);
                    setSectionBTargetKey(key);
                  }}
                >
                  {loc.name}: A ({countA}/3) · B ({countB}/3)
                </Badge>
              );
            })}
          </div>
        )}
      </div>

      {targetOptions.length === 0 ? (
        <div className="border rounded-lg p-8 text-center space-y-3 bg-muted/20">
          <p className="text-base font-medium">No banner locations found</p>
          <p className="text-sm text-muted-foreground">
            Click &ldquo;Add Banner Zone&rdquo; above to create an India geo-fenced banner location, or add a service location.
          </p>
          <Link
            href="/location/new"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Add Location
          </Link>
        </div>
      ) : (
        <>
          <BannerSectionPanel
            section="A"
            title="Section A — Home Page Banners"
            subtitle="Shown on the Home page carousel in the user's mobile app for the selected location / radius."
            targetOptions={targetOptions}
            activeTargetKey={sectionATargetKey}
            onTargetChange={setSectionATargetKey}
            banners={banners}
            onRefresh={refreshAll}
          />

          <BannerSectionPanel
            section="B"
            title="Section B — Other Page Banners"
            subtitle="Shown on the secondary page in the user's mobile app for the selected location / radius."
            targetOptions={targetOptions}
            activeTargetKey={sectionBTargetKey}
            onTargetChange={setSectionBTargetKey}
            banners={banners}
            onRefresh={refreshAll}
          />
        </>
      )}
    </div>
  );
}
