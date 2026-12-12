import { DraftNotice } from "@/components/draft";
export const metadata = { title: "Kasutustingimused" };
export default function Terms() {
  return (
    <>
      <h1>Kasutustingimused</h1>
      <DraftNotice />
      <ol>
        <li>Teenuse osutaja: [omaniku andmed].</li>
        <li>Otsingutulemused viitavad kolmandate osapoolte lehtedele; ESTIC ei vastuta nende sisu eest.</li>
        <li>Entsüklopeedia sisu litsents: [omanik valib, nt CC BY-SA 4.0].</li>
        <li>Kasutaja vastutab oma ettepanekute sisu eest ja kinnitab, et sellel pole kolmandate isikute õigusi rikkuvat sisu.</li>
        <li>Hinnad ja ilmaprognoosid on informatiivsed.</li>
        <li>Eemaldamise ja vaidlustamise kord: [täidab omanik].</li>
      </ol>
    </>
  );
}
