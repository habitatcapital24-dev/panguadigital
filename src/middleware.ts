import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESION, verificarSesion } from "@/lib/auth/session-token";

/** Primera barrera (edge): sesión válida para áreas privadas. Los permisos finos se verifican en servidor y RLS. */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const sesion = await verificarSesion(req.cookies.get(COOKIE_SESION)?.value);

  if (!sesion) {
    const url = req.nextUrl.clone();
    url.pathname = "/ingresar";
    url.search = `?siguiente=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  if (pathname.startsWith("/admin") && sesion.tipo !== "funcionario") {
    const url = req.nextUrl.clone();
    url.pathname = "/mi-pangua";
    url.search = "?aviso=sin-acceso";
    return NextResponse.redirect(url);
  }
  const res = NextResponse.next();
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

export const config = { matcher: ["/mi-pangua/:path*", "/admin/:path*"] };
