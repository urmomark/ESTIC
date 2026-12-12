import { HL_END, HL_START } from "@/lib/search";

/** Näita ts_headline'i esiletõstu ohutult (React escape'ib teksti, <mark> lisatakse ainult märgendite kohale). */
export function Highlight({ text }: { text: string }) {
  const parts = text.split(new RegExp(`(${HL_START}[^${HL_END}]*${HL_END})`, "g"));
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith(HL_START) ? <mark key={i}>{p.slice(1, -1)}</mark> : <span key={i}>{p}</span>,
      )}
    </>
  );
}

export function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const err = typeof sp.viga === "string" ? sp.viga : null;
  const msg = typeof sp.teade === "string" ? sp.teade : null;
  return (
    <>
      {err && <p className="flash flash-err" role="alert">{err.slice(0, 500)}</p>}
      {msg && <p className="flash flash-ok" role="status">{msg.slice(0, 500)}</p>}
    </>
  );
}

const dtf = new Intl.DateTimeFormat("et-EE", { dateStyle: "medium", timeZone: "Europe/Tallinn" });
const dtfLong = new Intl.DateTimeFormat("et-EE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Tallinn" });
export function fmtDate(d: Date | string | null | undefined, withTime = false) {
  if (!d) return "–";
  const dd = typeof d === "string" ? new Date(d) : d;
  return withTime ? dtfLong.format(dd) : dtf.format(dd);
}

export function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

export type SP = Promise<Record<string, string | string[] | undefined>>;
