import { NextResponse, type NextRequest } from "next/server";
import { CUSTOMER_COOKIE, readCustomerSession } from "@/lib/customer-session";
import { readSession, SESSION_COOKIE } from "@/lib/session";
import { readSysAdminSession, SYSADMIN_COOKIE } from "@/lib/sysadmin-session";

/**
 * The app opens on the sign-in page: every page needs a session, and sessions end at 12 AM India time. Live roles
 * and per-user `accessPaths` are verified on the server in AppLayout & route guards (`x-ska-path`).
 */
export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = readSession(token);
  const sysadminToken = request.cookies.get(SYSADMIN_COOKIE)?.value;
  const sysadmin = readSysAdminSession(sysadminToken);
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  const nextWithPath = () => {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-ska-path", pathname);
    return NextResponse.next({ request: { headers: requestHeaders } });
  };

  // External machine endpoints verify their own tokens/secrets inside the route handlers.
  if (pathname === "/api/whatsapp/webhook" || pathname === "/api/whatsapp/cron/reminders") {
    return NextResponse.next();
  }

  // Hidden System Admin area: completely separate session; regular staff & customers cannot open it.
  if (pathname === "/sysadmin/login") {
    if (searchParams.get("reason") === "midnight") return clearCookie(NextResponse.next(), sysadminToken, SYSADMIN_COOKIE);
    return sysadmin ? to("/sysadmin") : NextResponse.next();
  }
  if (pathname === "/sysadmin" || pathname.startsWith("/sysadmin/")) {
    return sysadmin ? NextResponse.next() : clearCookie(NextResponse.redirect(new URL("/sysadmin/login", request.url)), sysadminToken, SYSADMIN_COOKIE);
  }

  // The customer portal storefront (/portal, /portal/about, /portal/faq) can be browsed freely; account data & quotes require sign-in.
  const customer = readCustomerSession(request.cookies.get(CUSTOMER_COOKIE)?.value);
  if (pathname === "/portal/login") return customer ? to("/portal") : NextResponse.next();
  if (pathname === "/portal" || pathname === "/portal/about" || pathname === "/portal/faq") return NextResponse.next();
  if (pathname.startsWith("/portal/")) return customer ? NextResponse.next() : to("/portal/login");

  if (pathname === "/login") {
    // An open app sends itself here at midnight; that always ends the session, even if this device's clock runs fast.
    if (searchParams.get("reason") === "midnight") return clearCookie(NextResponse.next(), token, SESSION_COOKIE);
    return session && session.role !== "driver" ? to("/") : NextResponse.next();
  }
  if (session) return nextWithPath();
  if (sysadmin) return nextWithPath();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  // A signed-in customer who opens a staff page goes back to their own account.
  if (customer) return to("/portal");

  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return clearCookie(NextResponse.redirect(login), token, SESSION_COOKIE);
}

function clearCookie(response: NextResponse, token: string | undefined, name: string) {
  if (token) response.cookies.delete(name);
  return response;
}

export const config = {
  // Everything except build files, icons, the manifest, the service worker, robots/sitemap, the share image, the offline
  // page and the firms' logos (public: they are on the sign-in page and every bill).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|sw.js|robots.txt|sitemap.xml|opengraph-image|offline|firm-logo|.*\\..*).*)",
  ],
};
