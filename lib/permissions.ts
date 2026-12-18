import type { Permission } from "@/types/next-auth";

export type PermissionKey = keyof Permission;

export const ALL_PERMISSION_KEYS: PermissionKey[] = [
  "dashboard",
  "users",
  "waiver",
  "booking",
  "location",
  "ride_cost",
  "role",
  "promo",
  "banner",
  "report",
  "subscription",
  "review",
  "push_notification",
];

type RoutePermissionRule = {
  prefix: string;
  exact?: boolean;
  permission: PermissionKey;
};

const ROUTE_PERMISSION_RULES: RoutePermissionRule[] = [
  { prefix: "/", exact: true, permission: "dashboard" },
  { prefix: "/users", permission: "users" },
  { prefix: "/waiver", permission: "waiver" },
  { prefix: "/bookings", permission: "booking" },
  { prefix: "/ride", permission: "ride_cost" },
  { prefix: "/location", permission: "location" },
  { prefix: "/live", permission: "location" },
  { prefix: "/role", permission: "role" },
  { prefix: "/promo", permission: "promo" },
  { prefix: "/banners", permission: "banner" },
  { prefix: "/reports", permission: "report" },
  { prefix: "/ratings", permission: "review" },
  { prefix: "/notification", permission: "push_notification" },
  { prefix: "/subscription", permission: "subscription" },
];

const FIRST_ALLOWED_ROUTE_CANDIDATES: Array<{
  href: string;
  permission: PermissionKey;
}> = [
  { href: "/", permission: "dashboard" },
  { href: "/users", permission: "users" },
  { href: "/waiver/driver", permission: "waiver" },
  { href: "/bookings", permission: "booking" },
  { href: "/ride", permission: "ride_cost" },
  { href: "/location", permission: "location" },
  { href: "/role", permission: "role" },
  { href: "/promo", permission: "promo" },
  { href: "/banners", permission: "banner" },
  { href: "/reports", permission: "report" },
  { href: "/live", permission: "location" },
  { href: "/ratings", permission: "review" },
  { href: "/notification", permission: "push_notification" },
  { href: "/subscription", permission: "subscription" },
];

export function getRequiredPermissionForPath(
  pathname: string
): PermissionKey | null {
  const cleanPath = (pathname || "/").split("?")[0] || "/";
  if (
    cleanPath === "/login" ||
    cleanPath === "/unauthorized" ||
    cleanPath.startsWith("/unauthorized/")
  ) {
    return null;
  }
  for (const rule of ROUTE_PERMISSION_RULES) {
    if (rule.exact) {
      if (cleanPath === rule.prefix) return rule.permission;
    } else if (
      cleanPath === rule.prefix ||
      cleanPath.startsWith(`${rule.prefix}/`)
    ) {
      return rule.permission;
    }
  }
  return null;
}

export function hasRouteAccess(
  pathname: string,
  permissions?: Partial<Permission> | null,
  isAdmin?: boolean
): boolean {
  if (isAdmin) return true;
  const required = getRequiredPermissionForPath(pathname);
  if (!required) return true;
  if (!permissions) return false;
  return Boolean(permissions[required]);
}

export function getFirstAllowedPath(
  permissions?: Partial<Permission> | null,
  isAdmin?: boolean
): string {
  if (isAdmin) return "/";
  if (!permissions) return "/unauthorized";
  for (const candidate of FIRST_ALLOWED_ROUTE_CANDIDATES) {
    if (Boolean(permissions[candidate.permission])) {
      return candidate.href;
    }
  }
  return "/unauthorized";
}
