import { describe, expect, it } from "vitest";
import { compareQueueItems, parseQueueQuery, priorityRank } from "./queue";

describe("parseQueueQuery", () => {
  it("lit le filtre, la catégorie et la page", () => {
    expect(parseQueueQuery({ filter: "mine", category: "2", page: "3" })).toEqual({
      filter: "mine",
      categoryId: 2,
      page: 3,
    });
  });

  it.each([
    [{}, { filter: "all", categoryId: null, page: 1 }],
    [{ filter: "tout", category: "abc", page: "0" }, { filter: "all", categoryId: null, page: 1 }],
    [{ filter: ["late", "mine"], category: "-1" }, { filter: "all", categoryId: null, page: 1 }],
  ])("ignore les valeurs invalides %j", (params, expected) => {
    expect(parseQueueQuery(params)).toEqual(expected);
  });
});

describe("ordre de la file", () => {
  const at = (hour: number) => new Date(Date.UTC(2027, 0, 4, hour));

  it("Critique avant Basse", () => {
    expect(priorityRank("CRITIQUE")).toBeGreaterThan(priorityRank("BASSE"));
  });

  it("retards d'abord, puis priorité, puis échéance la plus proche", () => {
    const items = [
      { id: "basse-proche", priority: "BASSE", slaDueAt: at(9), late: false },
      { id: "haute-loin", priority: "HAUTE", slaDueAt: at(18), late: false },
      { id: "normale-retard", priority: "NORMALE", slaDueAt: at(7), late: true },
      { id: "haute-proche", priority: "HAUTE", slaDueAt: at(12), late: false },
      { id: "critique", priority: "CRITIQUE", slaDueAt: at(20), late: false },
      { id: "critique-retard", priority: "CRITIQUE", slaDueAt: at(8), late: true },
    ] as const;
    expect([...items].sort(compareQueueItems).map((i) => i.id)).toEqual([
      "critique-retard",
      "normale-retard",
      "critique",
      "haute-proche",
      "haute-loin",
      "basse-proche",
    ]);
  });
});
