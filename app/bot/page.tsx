export const metadata = { title: "ESTICbot" };
export default function Bot() {
  return (
    <>
      <h1>ESTICbot – ESTICu veebiroomik</h1>
      <p>ESTICbot loeb avalikke Eesti veebilehti, et need oleksid ESTICu otsingus leitavad. Kasutajaagent: <code>ESTICbot/0.1 (+{process.env.SITE_URL ?? "https://estic.ee"}/bot)</code>.</p>
      <ul>
        <li>Järgib faili <code>robots.txt</code> (sh <code>Crawl-delay</code>), metasilti <code>robots</code> ja päist <code>X-Robots-Tag</code>.</li>
        <li>Teeb ühe saidi pihta korraga ühe päringu ja vähemalt 5-sekundilise pausi; aeglustab, kui server vastab 429 või 503.</li>
        <li>Ei logi sisse, ei loe parooliga kaitstud lehti ega möödu juurdepääsupiirangutest.</li>
      </ul>
      <h2>Kuidas ESTICbot oma saidilt keelata</h2>
      <pre>User-agent: ESTICbot{"\n"}Disallow: /</pre>
      <p>Üksiku lehe või kogu saidi eemaldamiseks otsingust kasuta ka <a href="/teata?tuup=veebileht">eemaldustaotluse vormi</a>.</p>
    </>
  );
}
