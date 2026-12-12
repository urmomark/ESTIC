import Link from "next/link";

const LINKS = [
  ["/haldus", "Ülevaade"], ["/haldus/ettepanekud", "Ettepanekud"], ["/haldus/teated", "Teated"],
  ["/haldus/artiklid", "Artiklid"], ["/haldus/kategooriad", "Kategooriad"], ["/haldus/domeenid", "Roomik ja domeenid"],
  ["/haldus/allikad", "Allikad, poed, uudisvood"], ["/haldus/kasutajad", "Kasutajad"], ["/haldus/audit", "Auditilogi"],
] as const;

export function AdminNav({ active }: { active: string }) {
  return (
    <nav className="admin-nav" aria-label="Haldusmenüü">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={active === href ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
