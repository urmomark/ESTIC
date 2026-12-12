/**
 * Fiktiivne testveebileht roomiku kohalikuks katsetamiseks (localhost:4010).
 *   npx tsx scripts/fixture-site.ts
 *   CRAWL_ALLOW_LOCAL=true npm run crawl -- --seed http://localhost:4010/
 */
import { createServer } from "node:http";

const lorem = "Kuusejärve ümbruses on palju matkaradu ja vaatamisväärsusi. Piirkonna kogukond korraldab igal suvel laulupeo ning külapäevi. Kohalik raamatukogu pakub e-teenuste kasutamise õpetust ja avalikku internetipunkti. ".repeat(3);
const pages: Record<string, string> = {
  "/": `<html lang="et"><head><title>Näidisvalla uudised</title><meta name="description" content="Fiktiivse Näidisvalla uudisteportaal"></head><body><main><h1>Näidisvalla uudised</h1><p>${lorem}</p><a href="/matkarada">Kuusejärve matkarada</a> <a href="/pagarid">Põhjatäht Pagarid avas uue poe</a> <a href="/privaatne/">Privaatne</a> <a href="/logi-sisse">Logi sisse</a> <a href="/noindex">Mitteindekseeritav</a> <a href="/duplikaat">Koopia</a></main></body></html>`,
  "/matkarada": `<html lang="et"><head><title>Kuusejärve matkarada avati</title></head><body><main><p>Kuusejärve matkarada on 7 km pikk ja sobib peredele. ${lorem}</p></main></body></html>`,
  "/pagarid": `<html lang="et"><head><title>Põhjatäht Pagarid avas uue poe</title></head><body><main><p>Fiktiivne pagariettevõte Põhjatäht Pagarid avas Fiktiivlinnas uue kaupluse, kus müüakse rukkileiba. ${lorem}</p></main></body></html>`,
  "/privaatne/": `<html><head><title>Ei tohi lugeda</title></head><body>${lorem}</body></html>`,
  "/noindex": `<html><head><title>Noindex</title><meta name="robots" content="noindex"></head><body>${lorem}</body></html>`,
  "/duplikaat": `<html lang="et"><head><title>Kuusejärve matkarada avati</title></head><body><main><p>Kuusejärve matkarada on 7 km pikk ja sobib peredele. ${lorem}</p></main></body></html>`,
};

createServer((req, res) => {
  if (req.url === "/robots.txt") {
    res.writeHead(200, { "content-type": "text/plain" });
    return res.end("User-agent: *\nDisallow: /privaatne/\nCrawl-delay: 0\n");
  }
  const body = pages[req.url ?? "/"];
  if (!body) { res.writeHead(404); return res.end("404"); }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(body);
}).listen(Number(process.env.PORT ?? 4010), () => console.log("Testveeb: http://localhost:4010/"));
