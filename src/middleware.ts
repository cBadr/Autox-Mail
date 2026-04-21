import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get("autox_session")?.value;
  const isAuth = pathname.startsWith("/login");
  const isApi = pathname.startsWith("/api");
  const isPublicApi = pathname.startsWith("/api/auth/login");

  if (!token && !isAuth && !isPublicApi && pathname !== "/favicon.ico") {
    if (isApi) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  if (token && isAuth) {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|public).*)"],
};
