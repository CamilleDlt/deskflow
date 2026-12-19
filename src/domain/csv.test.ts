import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("csvCell", () => {
  it.each([
    ["simple", "simple"],
    [42, "42"],
    [null, ""],
    ["a;b", '"a;b"'],
    ['dit "bonjour"', '"dit ""bonjour"""'],
    ["ligne\nsuivante", '"ligne\nsuivante"'],
  ] as const)("%j → %s", (value, expected) => {
    expect(csvCell(value)).toBe(expected);
  });

  it.each(["=1+1", "+33 6", "-2", "@SUM(A1)", "=HYPERLINK(\"x\")"])("neutralise la formule %s", (value) => {
    expect(csvCell(value).replace(/^"/, "")).toMatch(/^'/);
  });

  it("ne touche pas aux nombres négatifs", () => {
    expect(csvCell(-2)).toBe("-2");
  });
});

describe("toCsv", () => {
  it("BOM, séparateur ; et CRLF", () => {
    expect(toCsv(["N°", "Titre"], [[1, "Imprimante"]])).toBe("\uFEFFN°;Titre\r\n1;Imprimante\r\n");
  });
});
