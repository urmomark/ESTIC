export const metadata = { title: "Laste turvalisus" };
export default function ChildSafety() {
  return (
    <>
      <h1>Laste turvalisus</h1>
      <div className="answer">
        <div className="label">Kui laps on ohus</div>
        <h2>Hädaabi 112</h2>
        <p>Kohese ohu korral helista kohe numbril <strong>112</strong>.</p>
      </div>
      <div className="grid">
        <div className="card">
          <h3>Lasteabi 116 111</h3>
          <p>Ööpäevaringne tasuta nõu ja abi lastele ja täiskasvanutele, kui oled mures lapse pärast. Ka vestlus veebis: <a href="https://www.lasteabi.ee" rel="noopener">lasteabi.ee</a>.</p>
        </div>
        <div className="card">
          <h3>Ohvriabi 116 006</h3>
          <p>Ööpäevaringne kriisitelefon vägivalla ja kuritegude ohvritele: <a href="https://www.palunabi.ee" rel="noopener">palunabi.ee</a>.</p>
        </div>
        <div className="card">
          <h3>Politsei veebikonstaablid</h3>
          <p>Kui last ahistatakse internetis, võid kirjutada politsei veebikonstaablitele: <a href="https://www.politsei.ee" rel="noopener">politsei.ee</a>.</p>
        </div>
      </div>
      <h2>Kuidas kontrollitakse lastega töötavaid inimesi</h2>
      <p>Lastekaitseseaduse § 20 järgi ei tohi lastega töötada isik, keda on karistatud teatud kuritegude eest (sh seksuaalkuriteod lapse vastu). Tööandja, sh huviringide ja laagrite korraldaja, on kohustatud enne lastega töötava inimese tööle võtmist ja ka hiljem kontrollima tema andmeid <strong>karistusregistrist</strong>.</p>
      <ul>
        <li>Lapsevanemana võid huvitegevuse pakkujalt või koolilt küsida, kas nad on töötajate taustakontrolli teinud.</li>
        <li>Karistusandmeid ei avaldata avalikult. Nii hoiab seadus nii lapsi kui ka õigusriigi põhimõtteid.</li>
      </ul>
      <p className="small muted">Allikas: <a href="https://www.riigiteataja.ee/akt/LasteKS" rel="noopener">Lastekaitseseadus (Riigi Teataja)</a>. Kontrolli kehtivat redaktsiooni.</p>
    </>
  );
}
