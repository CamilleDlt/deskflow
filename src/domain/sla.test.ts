import { describe, expect, it } from "vitest";
import { computeSlaDueAt, formatDuration, formatRemaining, isLate, slaDueAfterPause, slaState } from "./sla";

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
    [30 * 60, "Reste 30 h"],
    [120 * 60 - 1, "Reste 4 j"],
    [-3 * 24 * 60 - 10, "En retard de 3 j"],
  ])("%i min → %s", (minutes, expected) => {
    expect(formatRemaining(minutes)).toBe(expected);
  });
});

describe("pause du délai (ticket en attente)", () => {
  const createdAt = new Date("2027-01-04T08:00:00Z");
  const slaDueAt = new Date("2027-01-04T16:00:00Z");
  const pausedAt = new Date("2027-01-04T10:00:00Z");

  it("slaState fige le temps restant au début de la pause", () => {
    const later = new Date("2027-01-05T09:00:00Z");
    expect(slaState({ createdAt, slaDueAt, resolvedAt: null, slaPausedAt: pausedAt }, later)).toEqual({
      kind: "paused",
      ratio: 0.25,
      remainingMinutes: 360,
    });
  });

  it("la reprise repousse l'échéance de la durée de la pause", () => {
    const resumed = new Date("2027-01-04T13:30:00Z"); // 3 h 30 de pause
    expect(slaDueAfterPause(slaDueAt, pausedAt, resumed).toISOString()).toBe("2027-01-04T19:30:00.000Z");
  });

  it("une horloge incohérente ne raccourcit jamais l'échéance", () => {
    expect(slaDueAfterPause(slaDueAt, pausedAt, new Date("2027-01-04T09:00:00Z"))).toEqual(slaDueAt);
  });
});

describe("isLate", () => {
  const now = new Date("2027-01-04T17:00:00Z");
  const past = new Date("2027-01-04T16:00:00Z");
  const future = new Date("2027-01-04T18:00:00Z");

  it("échéance passée sur un ticket ouvert : en retard", () => {
    expect(isLate({ status: "EN_COURS", slaDueAt: past, slaPausedAt: null }, now)).toBe(true);
    expect(isLate({ status: "NOUVEAU", slaDueAt: past, slaPausedAt: null }, now)).toBe(true);
  });

  it("pas en retard : échéance à venir, délai en pause, ticket résolu ou clôturé", () => {
    expect(isLate({ status: "EN_COURS", slaDueAt: future, slaPausedAt: null }, now)).toBe(false);
    expect(isLate({ status: "EN_ATTENTE", slaDueAt: past, slaPausedAt: past }, now)).toBe(false);
    expect(isLate({ status: "RESOLU", slaDueAt: past, slaPausedAt: null }, now)).toBe(false);
    expect(isLate({ status: "CLOTURE", slaDueAt: past, slaPausedAt: null }, now)).toBe(false);
  });
});
