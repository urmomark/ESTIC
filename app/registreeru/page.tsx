import Link from "next/link";
import { Flash, type SP } from "@/components/ui";
import { registerAction } from "@/app/actions/auth";

export const metadata = { title: "Registreeru", robots: { index: false } };

export default async function Register({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return (
    <div className="card">
      <h1>Loo konto</h1>
      <p className="muted small">Kontot on vaja muudatusettepanekute tegemiseks. Lugemiseks ja otsimiseks kontot vaja pole.</p>
      <Flash sp={sp} />
      <form action={registerAction}>
        <label htmlFor="displayName">Avalik kasutajanimi</label>
        <p className="hint">Kuvatakse muudatuste ajaloos. Võid kasutada pseudonüümi.</p>
        <input id="displayName" name="displayName" type="text" required minLength={3} maxLength={40} autoComplete="nickname" />
        <label htmlFor="email">E-post (ei avaldata)</label>
        <input id="email" name="email" type="email" required autoComplete="email" />
        <label htmlFor="password">Parool (vähemalt 12 märki)</label>
        <input id="password" name="password" type="password" required minLength={12} autoComplete="new-password" />
        <label className="checks"><input type="checkbox" name="noustun" value="jah" required /> Olen lugenud <Link href="/reeglid">toimetamisreegleid</Link> ja <Link href="/privaatsus">privaatsusteavet</Link>.</label>
        <p><button type="submit">Loo konto</button></p>
      </form>
    </div>
  );
}
