/**
 * Ilmaandmete pakkujad.
 *  - metno: MET Norway Locationforecast 2.0 (CC BY 4.0, nõuab tuvastatavat User-Agenti ja viidet allikale).
 *  - ilmateenistus: Keskkonnaagentuuri (Riigi Ilmateenistus) Eesti 4 päeva prognoosi XML.
 *    URL määra WEATHER_ILMATEENISTUS_URL kaudu ja kontrolli enne kasutustingimusi (viide allikale on nõutud).
 */
import { parse } from "node-html-parser";

export type ForecastPoint = {
  validFrom: Date; tempC?: number | null; tempMinC?: number | null; tempMaxC?: number | null;
  windMs?: number | null; precipMm?: number | null; symbol?: string | null; text?: string | null;
};

export async function fetchMetNo(lat: number, lon: number, userAgent: string): Promise<ForecastPoint[]> {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
  const res = await fetch(url, { headers: { "User-Agent": userAgent } });
  if (!res.ok) throw new Error(`met.no HTTP ${res.status}`);
  return parseMetNo(await res.json());
}

type MetNo = { properties: { timeseries: { time: string; data: { instant: { details: { air_temperature?: number; wind_speed?: number } }; next_1_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } }; next_6_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } } } }[] } };

export function parseMetNo(json: MetNo): ForecastPoint[] {
  return json.properties.timeseries.slice(0, 72).map((t) => {
    const n = t.data.next_1_hours ?? t.data.next_6_hours;
    return {
      validFrom: new Date(t.time),
      tempC: t.data.instant.details.air_temperature ?? null,
      windMs: t.data.instant.details.wind_speed ?? null,
      precipMm: n?.details?.precipitation_amount ?? null,
      symbol: n?.summary?.symbol_code ?? null,
    };
  });
}

/** Riigi Ilmateenistuse prognoosi XML: <forecasts><forecast date="…"><night>…</night><day>…</day></forecast></forecasts> */
export function parseIlmateenistusXml(xml: string): ForecastPoint[] {
  const root = parse(xml);
  const out: ForecastPoint[] = [];
  for (const f of root.querySelectorAll("forecast")) {
    const date = f.getAttribute("date");
    if (!date) continue;
    for (const part of ["night", "day"] as const) {
      const p = f.querySelector(part);
      if (!p) continue;
      const num = (sel: string) => { const v = p.querySelector(sel)?.text.trim(); return v ? Number(v) : null; };
      out.push({
        validFrom: new Date(`${date}T${part === "night" ? "00" : "12"}:00:00+02:00`),
        tempMinC: num("tempmin"),
        tempMaxC: num("tempmax"),
        symbol: p.querySelector("phenomenon")?.text.trim() ?? null,
        text: p.querySelector("text")?.text.trim() ?? null,
      });
    }
  }
  return out;
}

const SYMBOL_ET: Record<string, string> = {
  clearsky: "selge", fair: "vähene pilvisus", partlycloudy: "vahelduv pilvisus", cloudy: "pilves",
  rain: "vihm", lightrain: "nõrk vihm", heavyrain: "tugev vihm", rainshowers: "hoovihm",
  snow: "lumi", lightsnow: "nõrk lumesadu", heavysnow: "tugev lumesadu", snowshowers: "hooglumi",
  sleet: "lörts", lightsleet: "nõrk lörts", fog: "udu", thunder: "äike",
};
export function symbolToEt(symbol: string | null | undefined): string {
  if (!symbol) return "";
  const base = symbol.replace(/_(day|night|polartwilight)$/, "").replace(/andthunder$/, "");
  return SYMBOL_ET[base] ?? base;
}
