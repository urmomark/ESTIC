import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { headers } from "next/headers";
import { currentUser, hasRole } from "@/lib/auth";
import { isEstfirmHost } from "@/lib/companies";
import { logoutAction } from "./actions/auth";

export const metadata: Metadata = {
  title: { default: "ESTIC – Eesti otsing ja portaal", template: "%s · ESTIC" },
  description: "ESTIC: Eesti veebi otsing, entsüklopeedia, uudised, ilm ja toiduhinnad ühes kohas.",
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const estfirm = isEstfirmHost((await headers()).get("host"));
  return (
    <html lang="et">
      <body>
        <a className="skip" href="#sisu">Liigu põhisisu juurde</a>
        <header className="site">
          <div className="wrap">
            {estfirm ? (
              <Link href="/" className="logo" aria-label="ESTFIRM avaleht">EST<span>FIRM</span></Link>
            ) : (
              <Link href="/" className="logo" aria-label="ESTIC avaleht">EST<span>IC</span></Link>
            )}
            {estfirm ? (
              <nav aria-label="Peamenüü">
                <Link href="/">Firmaotsing</Link>
                <a href="https://estic.ee">ESTIC otsing</a>
              </nav>
            ) : (
            <nav aria-label="Peamenüü">
              <Link href="/entsuklopeedia">Entsüklopeedia</Link>
              <Link href="/uudised">Uudised</Link>
              <Link href="/ilm">Ilm</Link>
              <Link href="/hinnad">Toiduhinnad</Link>
              {hasRole(user, "toimetaja") && <Link href="/haldus">Haldus</Link>}
              {user ? (
                <>
                  <Link href="/minu">{user.display_name}</Link>
                  <form action={logoutAction} className="inline">
                    <button type="submit" className="secondary small">Logi välja</button>
                  </form>
                </>
              ) : (
                <Link href="/logi-sisse">Logi sisse</Link>
              )}
            </nav>
            )}
          </div>
        </header>
        <main id="sisu" className="wrap">{children}</main>
        <footer className="site">
          <div className="wrap">
            <nav aria-label="Jaluse menüü">
              <Link href="/panusta">Kuidas panustada</Link>
              <Link href="/reeglid">Toimetamisreeglid</Link>
              <Link href="/privaatsus">Privaatsus</Link>
              <Link href="/tingimused">Kasutustingimused</Link>
              <Link href="/teata">Teata probleemist / eemaldustaotlus</Link>
              <Link href="/laste-turvalisus">Laste turvalisus</Link>
              <Link href="/bot">ESTICbot</Link>
              <Link href="/kontakt">Kontakt</Link>
            </nav>
            <p className="small">ESTIC ei kasuta reklaami- ega analüütikapiksleid. Ilmaandmed: MET Norway (CC BY 4.0) ja Keskkonnaagentuur.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
