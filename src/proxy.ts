import { NextResponse, type NextRequest } from "next/server";
import { canOpen } from "@/lib/access";
import { CUSTOMER_COOKIE, readCustomerSession } from "@/lib/customer-session";
import { readSession, SESSION_COOKIE } from "@/lib/session";
import { readSysAdminSession, SYSADMIN_COOKIE } from "@/lib/sysadmin-session";

/**
 * The app opens on the sign-in page: every page needs a session, and sessions end at 12 AM India time. Each role only
 * opens its own pages (lib/access.ts); anything else goes to Home. Runs before any page renders; the app layout checks
 * the session again. Sys Admin (`/sysadmin/login` -> `/sysadmin`) has its own hidden session with full app access.
 */
export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const read = readSession(token);
  // Drivers no longer sign in; a session one still has from before ends here.
  const session = read && read.role !== "driver" ? read : null;
  const sysadminToken = request.cookies.get(SYSADMIN_COOKIE)?.value;
  const sysadmin = readSysAdminSession(sysadminToken);
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));

  // Hidden System Admin area: completely separate session; regular staff & customers cannot open it.
  if (pathname === "/sysadmin/login") {
    if (searchParams.get("reason") === "midnight") return clearCookie(NextResponse.next(), sysadminToken, SYSADMIN_COOKIE);
    return sysadmin ? to("/sysadmin") : NextResponse.next();
  }
  if (pathname === "/sysadmin" || pathname.startsWith("/sysadmin/")) {
    return sysadmin ? NextResponse.next() : clearCookie(NextResponse.redirect(new URL("/sysadmin/login", request.url)), sysadminToken, SYSADMIN_COOKIE);
  }

  // The customer portal has its own sign-in and session (lib/customer-session.ts); a staff session doesn't open it.
  const customer = readCustomerSession(request.cookies.get(CUSTOMER_COOKIE)?.value);
  if (pathname === "/portal/login") return customer ? to("/portal") : NextResponse.next();
  if (pathname === "/portal" || pathname.startsWith("/portal/")) return customer ? NextResponse.next() : to("/portal/login");

  if (pathname === "/login") {
    // An open app sends itself here at midnight; that always ends the session, even if this device's clock runs fast.
    if (searchParams.get("reason") === "midnight") return clearCookie(NextResponse.next(), token, SESSION_COOKIE);
    return session ? to("/") : NextResponse.next();
  }
  if (session) return canOpen(session.role, pathname) ? NextResponse.next() : to("/");
  if (sysadmin) return NextResponse.next();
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
  // Everything except build files, icons, the manifest, the service worker, robots/sitemap, the share image and the offline page.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|sw.js|robots.txt|sitemap.xml|opengraph-image|offline|.*\\..*).*)",
  ],
};
