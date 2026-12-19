import { describe, expect, it } from "vitest";
import { formatDay, formatDayTime, formatRelativeDate } from "./format-date";

// 15 janvier 2027, 14 h à Paris (13 h UTC).
const now = new Date("2027-01-15T13:00:00Z");
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

describe("formatRelativeDate", () => {
  it.each([
    [0, "à l'instant"],
    [12, "il y a 12 min"],
    [59, "il y a 59 min"],
    [60, "il y a 1 h"],
    [125, "il y a 2 h"],
  ])("il y a %i min → %s", (minutes, expected) => {
    expect(formatRelativeDate(ago(minutes), now)).toBe(expected);
  });

  it("affiche « hier » pour la veille, même à moins de 24 h", () => {
    // 14 janvier, 23 h à Paris : la veille, 15 h plus tôt.
    expect(formatRelativeDate(new Date("2027-01-14T22:00:00Z"), now)).toBe("hier");
  });

  it("raisonne en jours de Paris, pas en UTC", () => {
    // 15 janvier, 0 h 30 à Paris = 14 janvier 23 h 30 UTC : c'est aujourd'hui.
    expect(formatRelativeDate(new Date("2027-01-14T23:30:00Z"), now)).toBe("il y a 13 h");
  });

  it("affiche la date courte au-delà, avec l'année si elle diffère", () => {
    expect(formatRelativeDate(new Date("2027-01-12T10:00:00Z"), now)).toBe("12 janv.");
    expect(formatRelativeDate(new Date("2026-12-05T10:00:00Z"), now)).toBe("5 déc. 2026");
  });
});

describe("formatDayTime", () => {
  it.each([
    ["2027-01-15T07:47:00Z", "08:47"],
    ["2027-01-14T08:14:00Z", "hier 09:14"],
    ["2027-01-12T08:14:00Z", "12 janv. 09:14"],
    ["2026-12-18T08:14:00Z", "18 déc. 2026 09:14"],
  ])("%s → %s", (iso, expected) => {
    expect(formatDayTime(new Date(iso), now)).toBe(expected);
  });
});

it("formatDay donne le jour avec l'année", () => {
  expect(formatDay(new Date("2026-12-18T10:00:00Z"))).toBe("18 déc. 2026");
});
