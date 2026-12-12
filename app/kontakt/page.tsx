import Link from "next/link";
export const metadata = { title: "Kontakt" };
export default function Contact() {
  return (
    <>
      <h1>Kontakt</h1>
      <p>[Omanik lisab ametliku kontakti: ettevõtte nimi, registrikood, e-post.]</p>
      <p>Sisu parandamiseks või eemaldamiseks kasuta <Link href="/teata">teavitusvormi</Link> – nii jõuab taotlus kõige kiiremini haldajateni.</p>
    </>
  );
}
