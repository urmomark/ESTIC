import type { DiffPart } from "@/lib/diff";

export function DiffView({ parts }: { parts: DiffPart[] }) {
  const changed = parts.some((p) => p.added || p.removed);
  return (
    <div className="diff" aria-label="Muudatuste võrdlus">
      {!changed && <em>Muudatusi pole.</em>}
      {parts.map((p, i) =>
        p.added ? <ins key={i}>{p.value}</ins> : p.removed ? <del key={i}>{p.value}</del> : <span key={i}>{p.value}</span>,
      )}
    </div>
  );
}
