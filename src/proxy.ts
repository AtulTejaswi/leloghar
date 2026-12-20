import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_2FA_COOKIE, SESSION_COOKIE } from "@/server/auth/constants";

/**
 * This is the Next.js "proxy" (called "middleware" before Next 16).
 * It runs before a page renders and cannot query the database. So it checks
 * only that cookies exist for protected areas, and gives every request a
 * request id. The id is passed to the route or page and returned in the
 * x-request-id response header so logs and a person's error report can be
 * matched.
 *
 * The real checks are requireUser() and requireAdmin() inside each page and
 * action, because a cookie can be fake, expired or belong to a suspended user.
 */
const requestIdPattern = /^[A-Za-z0-9._-]{8,128}$/;

function requestIdFor(request: NextRequest): string {
  const incoming = request.headers.get("x-request-id");
  if (incoming && requestIdPattern.test(incoming)) return incoming;
  return crypto.randomUUID();
}

function isProtectedPath(pathname: string): boolean {
  return /^\/(account|dashboard|admin)(\/|$)/.test(pathname);
}

export default function proxy(request: NextRequest) {
  const requestId = requestIdFor(request);
  const { pathname, search } = request.nextUrl;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  const finish = (response: NextResponse) => {
    response.headers.set("x-request-id", requestId);
    return response;
  };

  if (isProtectedPath(pathname) && !request.cookies.get(SESSION_COOKIE)?.value) {
    const url = request.nextUrl.clone();
    const next = pathname + search;
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", next);
    return finish(NextResponse.redirect(url));
  }

  // /admin/2fa must stay reachable, or the redirect would loop.
  if (pathname.startsWith("/admin") && pathname !== "/admin/2fa") {
    if (!request.cookies.get(ADMIN_2FA_COOKIE)?.value) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/2fa";
      url.search = "";
      return finish(NextResponse.redirect(url));
    }
  }

  return finish(NextResponse.next({ request: { headers: requestHeaders } }));
}

export const config = {
  // The request id must cover public pages, APIs and health checks too.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
