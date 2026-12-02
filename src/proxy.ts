import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { canVisit, homeFor } from "@/lib/access";
export async function proxy(req: NextRequest) {
  try {
    if (!process.env.SESSION_SECRET) throw Error();
    const { payload } = await jwtVerify(
      req.cookies.get("auth_token")?.value || "",
      new TextEncoder().encode(process.env.SESSION_SECRET),
      { algorithms: ["HS256"], audience: "staff" },
    );
    if (!canVisit(String(payload.role), req.nextUrl.pathname))
      return NextResponse.redirect(
        new URL(homeFor(String(payload.role)), req.url),
      );
    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", req.url));
  }
}
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/quotes/:path*",
    "/conductores/:path*",
    "/finanzas/:path*",
    "/fleet/:path*",
    "/warehouse/:path*",
    "/perfil/:path*",
    "/usuarios/:path*",
    "/personal/:path*",
    "/reports/:path*",
    "/rutas-activas/:path*",
  ],
};
