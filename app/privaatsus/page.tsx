import { DraftNotice } from "@/components/draft";
export const metadata = { title: "Privaatsus" };
export default function Privacy() {
  return (
    <>
      <h1>Privaatsusteave</h1>
      <DraftNotice />
      <p>Järgnev kirjeldab, mida süsteem tehniliselt teeb. Vastutava töötleja andmed, õiguslikud alused ja säilitustähtajad lisab omanik koos õigusnõustajaga.</p>
      <h2>Mida me kogume</h2>
      <ul>
        <li><strong>Lugejad ja otsijad:</strong> kontot pole vaja. Otsingupäringuid ei seota isikuga ega salvestata andmebaasi. Päringute piiramiseks hoitakse IP-aadressi räsi lühiajaliselt serveri mälus.</li>
        <li><strong>Kontoga kasutajad:</strong> e-post (ei avaldata), avalik kasutajanimi, parooli räsi (argon2id), sessiooniküpsis, muudatusettepanekud.</li>
        <li><strong>Teavitused:</strong> kirjeldus ja valikuline kontakt-e-post. Kontakt-e-post kustutatakse pärast lahendamist.</li>
      </ul>
      <h2>Küpsised</h2>
      <p>Kasutatakse ainult sisselogimise sessiooniküpsist. Reklaami- ja analüütikapiksleid ega kolmandate osapoolte skripte ei kasutata.</p>
      <h2>Mida me ei luba</h2>
      <p>ESTIC ei ole anonüümsusteenus ega luba, et kasutajat ei saa jälgida. Andmeid võidakse väljastada seadusest tulenevatel juhtudel.</p>
      <h2>Sinu õigused</h2>
      <p>[Täidab omanik: juurdepääs, parandamine, kustutamine, kaebuse esitamine Andmekaitse Inspektsioonile.]</p>
    </>
  );
}
