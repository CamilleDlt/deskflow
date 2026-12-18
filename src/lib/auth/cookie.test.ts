import { afterEach, describe, expect, it, vi } from "vitest";
import {
  readCookie,
  serializeClearedSessionCookie,
  serializeSessionCookie,
} from "./cookie";

afterEach(() => vi.unstubAllEnvs());

describe("serializeSessionCookie", () => {
  const expires = new Date("2027-01-18T10:00:00Z");

  it("pose un cookie HttpOnly, SameSite=Lax, sur tout le site, avec expiration", () => {
    const cookie = serializeSessionCookie("abc.def", expires);
    expect(cookie).toBe(
      "session_token=abc.def; Path=/; HttpOnly; SameSite=Lax; Expires=Mon, 18 Jan 2027 10:00:00 GMT",
    );
  });

  it("ajoute Secure en production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(serializeSessionCookie("abc.def", expires)).toContain("; Secure");
  });

  it("n'ajoute pas Secure en développement (HTTP local)", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(serializeSessionCookie("abc.def", expires)).not.toContain("Secure");
  });
});

describe("serializeClearedSessionCookie", () => {
  it("vide le cookie et le fait expirer immédiatement", () => {
    expect(serializeClearedSessionCookie()).toMatch(/^session_token=; .*Max-Age=0$/);
  });
});

describe("readCookie", () => {
  it("retrouve un cookie parmi d'autres", () => {
    expect(readCookie("theme=dark; session_token=abc.def; x=1", "session_token")).toBe("abc.def");
  });

  it("renvoie null si absent, vide ou sans en-tête", () => {
    expect(readCookie("theme=dark", "session_token")).toBeNull();
    expect(readCookie("session_token=", "session_token")).toBeNull();
    expect(readCookie(null, "session_token")).toBeNull();
  });

  it("ne confond pas un nom qui en contient un autre", () => {
    expect(readCookie("old_session_token=zzz", "session_token")).toBeNull();
  });
});
