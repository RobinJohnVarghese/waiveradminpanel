import { getToken } from "next-auth/jwt";
import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { getFirstAllowedPath, hasRouteAccess } from "@/lib/permissions";

export default withAuth(
  async function middleware(req) {
    const pathname = req.nextUrl.pathname;
    if (
      pathname.startsWith("/_next") ||
      pathname.startsWith("/api") ||
      pathname.startsWith("/images") ||
      pathname === "/favicon.ico"
    ) {
      return NextResponse.next();
    }

    const token = await getToken({ req });
    const isAuth = !!token && !token.error;
    const isAuthPage = pathname.startsWith("/login");
    const hasClearSession = req.nextUrl.searchParams.get("clearSession") === "true";
    const permissions = (token?.permissions as any) || null;
    const isAdmin = Boolean(token?.isAdmin);

    if (isAuthPage) {
      if (hasClearSession || token?.error) {
        const response = NextResponse.next();
        for (const cookie of req.cookies.getAll()) {
          if (cookie.name.includes("next-auth")) {
            response.cookies.delete(cookie.name);
            response.cookies.set(cookie.name, "", {
              maxAge: 0,
              path: "/",
              expires: new Date(0),
            });
          }
        }
        return response;
      }

      if (isAuth) {
        const target = getFirstAllowedPath(permissions, isAdmin);
        return NextResponse.redirect(new URL(target, req.url));
      }
      return null;
    }

    if (!isAuth) {
      let from = pathname;
      if (req.nextUrl.search) {
        from += req.nextUrl.search;
      }

      return NextResponse.redirect(
        new URL(`/login?from=${encodeURIComponent(from)}`, req.url)
      );
    }

    if (!hasRouteAccess(pathname, permissions, isAdmin)) {
      if (pathname === "/") {
        const fallbackPath = getFirstAllowedPath(permissions, isAdmin);
        return NextResponse.redirect(new URL(fallbackPath, req.url));
      }
      return NextResponse.redirect(new URL("/unauthorized", req.url));
    }
  },
  {
    callbacks: {
      async authorized() {
        return true;
      },
    },
  }
);

export const config = {
  matcher: [
    "/:path*",
    "/login",
  ],
};
