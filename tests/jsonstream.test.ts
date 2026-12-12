import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { date, num, streamJsonArray } from "../lib/jsonstream";

describe("streamJsonArray", () => {
  it("loeb elemendid ükshaaval, ka sulud ja jutumärgid stringides", async () => {
    const f = "/tmp/estic-test.json";
    writeFileSync(f, `[{"a":1,"s":"x}{\\"y"},{"a":2,"n":[{"b":[1,2]}]}]`);
    const out: unknown[] = [];
    for await (const o of streamJsonArray(f)) out.push(o);
    expect(out).toEqual([{ a: 1, s: 'x}{"y' }, { a: 2, n: [{ b: [1, 2] }] }]);
  });
  it("teisendab numbrid ja kuupäevad", () => {
    expect(num("24 500,50")).toBe(24500.5);
    expect(num("")).toBeNull();
    expect(date("01.03.2015")).toBe("2015-03-01");
  });
});
