import { DraftNotice } from "@/components/draft";
export const metadata = { title: "Toimetamisreeglid" };
export default function Rules() {
  return (
    <>
      <h1>Toimetamisreeglid</h1>
      <DraftNotice />
      <h2>Põhimõtted</h2>
      <ul>
        <li><strong>Allikad:</strong> iga oluline väide peab olema kontrollitava allikaga. Kui fakte pole, infot ei avaldata.</li>
        <li><strong>Neutraalsus:</strong> kirjelda fakte, mitte hinnanguid. Vaidlusküsimustes too ära eri seisukohad koos allikatega.</li>
        <li><strong>Autoriõigus:</strong> ära kopeeri teksti teistelt lehtedelt; kirjuta oma sõnadega ja viita allikale.</li>
      </ul>
      <h2>Inimesed ja isikuandmed</h2>
      <ul>
        <li>Avaldada võib ainult asjakohast, kontrollitud ja õiguslikult põhjendatud infot. Eraisikute profiile ei looda.</li>
        <li>Keelatud on: isikukoodid, isiklikud e-posti aadressid ja telefoninumbrid, kodused aadressid, terviseandmed, alaealiste andmed.</li>
        <li><strong>Süüteoandmed:</strong> ESTIC ei koosta süüdimõistetute ega kahtlustatavate nimekirju ega lisa artiklitesse süüteoandmeid ilma õigusnõustaja kirjaliku hinnanguta.</li>
        <li>Kasutajate esitatud süüdistusi ei avaldata.</li>
      </ul>
      <h2>Vaidlustamine</h2>
      <p>Igal artiklil ja otsingutulemusel on teavituslink. Vaidlustatud isikuinfo eemaldatakse otsingust kontrolli ajaks.</p>
    </>
  );
}
