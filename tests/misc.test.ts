import { describe, expect, it } from "vitest";
import { parseCitations } from "../lib/validation";
import { parseCsv } from "../lib/csv";
import { isPolitical, parseFeed, positivityScore } from "../lib/news";
import { toTsQuery } from "../lib/search";
import { rateLimit, _resetRateLimits } from "../lib/ratelimit";
import { parseMetNo } from "../lib/weather/providers";

describe("viited", () => {
  it("parsib read ja lükkab tagasi vigase URL-i", () => {
    expect(parseCitations("Allikas | https://example.org | 2026-12-01\nTeine allikas")).toEqual([
      { text: "Allikas", url: "https://example.org/", accessed_on: "2026-12-01" },
      { text: "Teine allikas", url: null, accessed_on: null },
    ]);
    expect(() => parseCitations("Halb | javascript:alert(1)")).toThrow();
  });
});

describe("otsingupäring", () => {
  it("eemaldab tsquery erimärgid", () => {
    expect(toTsQuery("Põhja'täht & | ! :*")).toBe("põhja:* & täht:*");
    expect(toTsQuery("!!!")).toBeNull();
  });
});

describe("CSV", () => {
  it("toetab jutumärke", () => {
    expect(parseCsv('a;b\n"x;y";"z ""q"""\n')).toEqual([["a", "b"], ["x;y", 'z "q"']]);
  });
});

describe("uudised", () => {
  it("parsib RSS-i ja hindab positiivsust ning poliitikat", () => {
    const items = parseFeed(`<rss><channel><item><title><![CDATA[Noored võitsid kulla]]></title><link>https://example.org/1</link><pubDate>Sat, 12 Dec 2026 08:00:00 +0200</pubDate></item></channel></rss>`);
    expect(items[0].url).toBe("https://example.org/1");
    expect(positivityScore(items[0].title)).toBeGreaterThan(0);
    expect(positivityScore("Raske õnnetus maanteel")).toBeLessThan(0);
    expect(isPolitical("Riigikogu arutas eelnõu")).toBe(true);
    expect(isPolitical("Uus matkarada avati")).toBe(false);
  });
});

describe("päringute piiramine", () => {
  it("piirab akna sees", () => {
    _resetRateLimits();
    expect(rateLimit("k", 2, 1000, 0)).toBe(true);
    expect(rateLimit("k", 2, 1000, 1)).toBe(true);
    expect(rateLimit("k", 2, 1000, 2)).toBe(false);
    expect(rateLimit("k", 2, 1000, 1001)).toBe(true);
  });
});

describe("ilm", () => {
  it("parsib MET Norway vastuse", () => {
    const pts = parseMetNo({ properties: { timeseries: [{ time: "2026-12-12T10:00:00Z", data: { instant: { details: { air_temperature: -3.2, wind_speed: 4 } }, next_1_hours: { summary: { symbol_code: "lightsnow" }, details: { precipitation_amount: 0.4 } } } }] } });
    expect(pts[0]).toMatchObject({ tempC: -3.2, windMs: 4, precipMm: 0.4, symbol: "lightsnow" });
  });
});
