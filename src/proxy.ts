import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_2FA_COOKIE, SESSION_COOKIE } from "@/server/auth/constants";

/**
 * This is the Next.js "proxy" (called "middleware" before Next 16).
 * It runs before a page renders, on the edge runtime, and it cannot query the
 * database. So it only checks that cookies exist, which stops obviously
 * unauthorised requests early and keeps the redirect fast and clean.
 *
 * The real checks are requireUser() and requireAdmin() inside each page and
 * action, because a cookie can be fake, expired or belong to a suspended user.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!request.cookies.get(SESSION_COOKIE)?.value) {
    const url = request.nextUrl.clone();
    const next = pathname + request.nextUrl.search;
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", next);
    return NextResponse.redirect(url);
  }

  // /admin/2fa must stay reachable, or the redirect would loop.
  if (pathname.startsWith("/admin") && pathname !== "/admin/2fa") {
    if (!request.cookies.get(ADMIN_2FA_COOKIE)?.value) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/2fa";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/account/:path*", "/dashboard/:path*", "/admin/:path*"],
};
