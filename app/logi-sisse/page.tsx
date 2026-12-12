import Link from "next/link";
import { Flash, first, type SP } from "@/components/ui";
import { loginAction } from "@/app/actions/auth";

export const metadata = { title: "Logi sisse", robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return (
    <div className="card">
      <h1>Logi sisse</h1>
      <Flash sp={sp} />
      <form action={loginAction}>
        <input type="hidden" name="tagasi" value={first(sp.tagasi) || "/"} />
        <label htmlFor="email">E-post</label>
        <input id="email" name="email" type="email" autoComplete="username" required />
        <label htmlFor="password">Parool</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
        <p><button type="submit">Logi sisse</button></p>
      </form>
      <p className="small">Pole kontot? <Link href="/registreeru">Registreeru</Link></p>
    </div>
  );
}
