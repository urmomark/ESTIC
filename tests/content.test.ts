import { describe, expect, it } from "vitest";
import { guardContent, isValidIsikukood, renderArticle } from "../lib/content";

describe("renderArticle", () => {
  it("eemaldab skriptid ja ohtlikud lingid", () => {
    const { html } = renderArticle(`Tere <script>alert(1)</script> [x](javascript:alert(1)) <img src=x onerror=alert(1)>`, 0);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("onerror=\"");
  });
  it("loob sisukorra ja viitemärgid", () => {
    const { html, toc } = renderArticle(`## Ajalugu\n\nFakt[^1].\n\n### Kool\n\nTekst[^9].`, 1);
    expect(toc.map((t) => t.id)).toEqual(["ajalugu", "kool"]);
    expect(html).toContain('href="#viide-1"');
    expect(html).not.toContain("#viide-9");
  });
  it("lisab välislinkidele rel=nofollow", () => {
    expect(renderArticle("[a](https://example.org)", 0).html).toContain('rel="nofollow ugc noopener"');
  });
});

describe("guardContent", () => {
  it("tunneb ära kehtiva isikukoodi", () => {
    expect(isValidIsikukood("37605030299")).toBe(true);
    expect(isValidIsikukood("37605030290")).toBe(false);
    expect(guardContent("Isik 37605030299 elab").blocked.length).toBe(1);
  });
  it("blokeerib e-posti ja mobiilinumbri", () => {
    expect(guardContent("kiri: mari@example.com").blocked.length).toBe(1);
    expect(guardContent("helista +372 5123 4567").blocked.length).toBe(1);
  });
  it("märgib tundlikud märksõnad", () => {
    expect(guardContent("Ta on süüdi mõistetud").flagged).toContain("süüdi mõistetud");
    expect(guardContent("Kuusesaare küla ajalugu").flagged).toEqual([]);
  });
});
