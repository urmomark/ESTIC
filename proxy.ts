import { NextResponse, type NextRequest } from "next/server";

/** Iga päringu jaoks uus CSP nonce. Väliseid skripte, reklaami- ega analüütikapiksleid ei lubata. */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const csp = `
    default-src 'self';
    script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""};
    style-src 'self'${isDev ? " 'unsafe-inline'" : ""};
    img-src 'self' data:;
    font-src 'self';
    connect-src 'self';
    object-src 'none';
    base-uri 'self';
    form-action 'self';
    frame-ancestors 'none';
    ${process.env.COOKIE_SECURE === "true" ? "upgrade-insecure-requests;" : ""}
  `.replace(/\s{2,}/g, " ").trim();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  // estfirm.ee: sama rakendus, avaleheks on firmaotsing
  const host = (request.headers.get("host") ?? "").toLowerCase();
  const estfirm = /(^|\.)estfirm\.ee(:\d+)?$|^estfirm\.localhost(:\d+)?$/.test(host);
  const response =
    estfirm && request.nextUrl.pathname === "/"
      ? NextResponse.rewrite(new URL(`/ettevotted${request.nextUrl.search}`, request.url), { request: { headers: requestHeaders } })
      : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
