import { diffWordsWithSpace } from "diff";
import type { CitationInput } from "./validation";

export type DiffPart = { value: string; added?: boolean; removed?: boolean };

export function revisionText(r: { title: string; intro: string; content: string; citations: CitationInput[] }) {
  const cites = r.citations.map((c, i) => `[${i + 1}] ${c.text}${c.url ? " " + c.url : ""}${c.accessed_on ? " (" + c.accessed_on + ")" : ""}`).join("\n");
  return `# ${r.title}\n\n${r.intro}\n\n${r.content}\n\n## Viited\n${cites}`;
}

export function diffRevisions(a: string, b: string): DiffPart[] {
  return diffWordsWithSpace(a, b).map((p) => ({ value: p.value, added: p.added, removed: p.removed }));
}
