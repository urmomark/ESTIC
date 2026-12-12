import { describe, expect, it } from "vitest";
import { isAllowed, parseRobots } from "../lib/crawler/robots";
import { extractPage, looksLikeLoginUrl, normalizeUrl } from "../lib/crawler/extract";
import { inScope, configFromEnv } from "../lib/crawler/crawler";

describe("robots.txt", () => {
  const txt = `User-agent: *\nDisallow: /privaatne/\nAllow: /privaatne/avalik\n\nUser-agent: ESTICbot\nDisallow: /esticule-keelatud\nCrawl-delay: 10\n`;
  it("eelistab ESTICboti gruppi", () => {
    const r = parseRobots(txt, "ESTICbot");
    expect(isAllowed(r, "/esticule-keelatud/x")).toBe(false);
    expect(isAllowed(r, "/privaatne/")).toBe(true); // spetsiifiline grupp asendab * grupi
    expect(r.crawlDelayMs).toBe(10000);
  });
  it("pikim vaste võidab, Allow viigi korral", () => {
    const r = parseRobots(txt, "MuuBot");
    expect(isAllowed(r, "/privaatne/salajane")).toBe(false);
    expect(isAllowed(r, "/privaatne/avalik/leht")).toBe(true);
  });
  it("toetab * ja $ metamärke", () => {
    const r = parseRobots("User-agent: *\nDisallow: /*.pdf$\nDisallow: /otsi?*q=", "x");
    expect(isAllowed(r, "/fail.pdf")).toBe(false);
    expect(isAllowed(r, "/fail.pdf?x=1")).toBe(true);
    expect(isAllowed(r, "/otsi?lk=1&q=a")).toBe(false);
  });
});

describe("lehe töötlemine", () => {
  it("võtab välja pealkirja, teksti ja lingid ning austab noindex/nofollow", () => {
    const p = extractPage(`<html lang="et"><head><title>Pealkiri</title><meta name="robots" content="noindex, nofollow"></head><body><nav>menüü</nav><main>Sisu tekst <a href="/a?utm_source=x#y">a</a> <a rel="nofollow" href="/b">b</a></main><script>x()</script></body></html>`, "https://www.example.ee/");
    expect(p.title).toBe("Pealkiri");
    expect(p.text).toContain("Sisu tekst");
    expect(p.text).not.toContain("menüü");
    expect(p.links).toEqual(["https://www.example.ee/a"]);
    expect(p.noindex).toBe(true);
    expect(p.nofollow).toBe(true);
  });
  it("normaliseerib ja filtreerib URL-e", () => {
    expect(normalizeUrl("mailto:a@b.ee", "https://x.ee")).toBeNull();
    expect(normalizeUrl("/pilt.jpg", "https://x.ee")).toBeNull();
    expect(looksLikeLoginUrl("https://x.ee/logi-sisse")).toBe(true);
    expect(looksLikeLoginUrl("https://x.ee/uudised")).toBe(false);
  });
  it("hoiab roomiku .ee ulatuses ja välistab IP-d", () => {
    const cfg = { ...configFromEnv(), allowLocal: false, scopeSuffixes: [".ee"] };
    expect(inScope("https://www.err.ee/", cfg)).toBe(true);
    expect(inScope("https://example.com/", cfg)).toBe(false);
    expect(inScope("http://127.0.0.1/", cfg)).toBe(false);
    expect(inScope("http://localhost:4010/", cfg)).toBe(false);
  });
});
