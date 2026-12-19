import { describe, expect, it } from "vitest";
import { computeSlaDueAt, formatDuration, formatRemaining, slaState } from "./sla";

describe("computeSlaDueAt", () => {
  const created = new Date("2027-01-04T09:00:00Z");

  // Délais de résolution du seed : critique 4 h, haute 8 h, normale 2 j, basse 5 j.
  it.each([
    ["CRITIQUE", 240, "2027-01-04T13:00:00.000Z"],
    ["HAUTE", 480, "2027-01-04T17:00:00.000Z"],
    ["NORMALE", 2880, "2027-01-06T09:00:00.000Z"],
    ["BASSE", 7200, "2027-01-09T09:00:00.000Z"],
  ])("priorité %s : création + %i min", (_priority, minutes, expected) => {
    expect(computeSlaDueAt(created, minutes).toISOString()).toBe(expected);
  });

  it("compte les heures pleines, week-end compris", () => {
    const friday = new Date("2027-01-08T16:00:00Z");
    expect(computeSlaDueAt(friday, 2880).toISOString()).toBe("2027-01-10T16:00:00.000Z");
  });
});

describe("formatDuration", () => {
  it.each([
    [15, "15 min"],
    [60, "1 h"],
    [90, "1 h 30"],
    [480, "8 h"],
    [1440, "24 h"],
    [2880, "2 j"],
    [7200, "5 j"],
    [1800, "30 h"],
  ])("%i min → %s", (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });
});

describe("slaState", () => {
  const createdAt = new Date("2027-01-04T08:00:00Z");
  const slaDueAt = new Date("2027-01-04T16:00:00Z"); // 8 h
  const at = (iso: string) => new Date(iso);

  it("ticket ouvert : part du délai consommée et temps restant", () => {
    expect(slaState({ createdAt, slaDueAt, resolvedAt: null }, at("2027-01-04T12:40:00Z"))).toEqual({
      kind: "running",
      ratio: 0.5833333333333334,
      remainingMinutes: 200,
    });
  });

  it("ticket en retard : barre pleine, temps restant négatif", () => {
    expect(slaState({ createdAt, slaDueAt, resolvedAt: null }, at("2027-01-04T17:05:00Z"))).toEqual({
      kind: "running",
      ratio: 1,
      remainingMinutes: -65,
    });
  });

  it("ticket résolu : délai tenu ou dépassé", () => {
    expect(slaState({ createdAt, slaDueAt, resolvedAt: at("2027-01-04T15:00:00Z") })).toEqual({ kind: "done", met: true });
    expect(slaState({ createdAt, slaDueAt, resolvedAt: at("2027-01-04T16:30:00Z") })).toEqual({ kind: "done", met: false });
  });
});

describe("formatRemaining", () => {
  it.each([
    [200, "Reste 3 h 20"],
    [12, "Reste 12 min"],
    [-65, "En retard de 1 h 05"],
  ])("%i min → %s", (minutes, expected) => {
    expect(formatRemaining(minutes)).toBe(expected);
  });
});
