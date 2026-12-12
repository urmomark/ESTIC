import Link from "next/link";
export const metadata = { title: "Kuidas panustada" };
export default function Contribute() {
  return (
    <>
      <h1>Kuidas ESTICu entsüklopeediasse panustada</h1>
      <ol>
        <li><Link href="/registreeru">Loo konto</Link> (avalik kasutajanimi võib olla pseudonüüm).</li>
        <li>Ava artikkel ja vali <em>Paku parandust</em> või <Link href="/uus-artikkel">paku uut artiklit</Link>.</li>
        <li>Lisa iga olulise väite juurde allikas (<code>[^1]</code>) ja kirjuta lühike muudatuse kokkuvõte.</li>
        <li>Toimetaja vaatab ettepaneku üle: kinnitab, lükkab põhjendusega tagasi või palub täpsustust. Olekut näed lehel <Link href="/minu">Minu ettepanekud</Link>.</li>
      </ol>
      <p>Hea artikkel on neutraalne, lühike ja allikatega. Eelista ametlikke ja avalikke allikaid. Loe ka <Link href="/reeglid">toimetamisreegleid</Link>.</p>
    </>
  );
}
