import { describe, expect, it } from "vitest";
import { getClientIp, isSameOrigin, readBearerToken, safeRedirectPath } from "./request";

const post = (headers: Record<string, string>) =>
  new Request("http://app.test/api/auth/login", { method: "POST", headers });

describe("getClientIp", () => {
  it("prend la première adresse de X-Forwarded-For", () => {
    expect(getClientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.2" }))).toBe("203.0.113.7");
  });

  it("renvoie null sans l'en-tête", () => {
    expect(getClientIp(new Headers())).toBeNull();
  });
});

describe("isSameOrigin", () => {
  it("laisse passer les lectures (GET)", () => {
    expect(isSameOrigin(new Request("http://app.test/api/auth/me"))).toBe(true);
  });

  it("accepte un POST venant du même site", () => {
    expect(isSameOrigin(post({ origin: "http://app.test", host: "app.test" }))).toBe(true);
  });

  it("refuse un POST venant d'un autre site", () => {
    expect(isSameOrigin(post({ origin: "https://evil.example", host: "app.test" }))).toBe(false);
  });

  it("refuse un POST sans en-tête Origin", () => {
    expect(isSameOrigin(post({ host: "app.test" }))).toBe(false);
  });

  it("refuse un Origin illisible", () => {
    expect(isSameOrigin(post({ origin: "null", host: "app.test" }))).toBe(false);
  });

  it("utilise X-Forwarded-Host derrière un proxy", () => {
    const request = post({ origin: "https://deskflow.fr", host: "web:3000", "x-forwarded-host": "deskflow.fr" });
    expect(isSameOrigin(request)).toBe(true);
  });
});

describe("jeton API", () => {
  const auth = (authorization: string) => readBearerToken(new Headers({ authorization }));

  it("lit le jeton de l'en-tête Authorization", () => {
    expect(auth("Bearer dfk_a.b")).toBe("dfk_a.b");
    expect(auth("bearer dfk_a.b")).toBe("dfk_a.b");
  });

  it("distingue un jeton vide (refusé ensuite) d'un en-tête absent", () => {
    expect(auth("Bearer")).toBe("");
    expect(readBearerToken(new Headers())).toBeNull();
    expect(auth("Basic abc")).toBeNull();
  });

  it("accepte un POST sans Origin avec un jeton, pas avec un autre en-tête", () => {
    expect(isSameOrigin(post({ host: "app.test", authorization: "Bearer dfk_a.b" }))).toBe(true);
    expect(isSameOrigin(post({ host: "app.test", authorization: "Basic abc" }))).toBe(false);
  });
});

describe("safeRedirectPath", () => {
  it("garde un chemin interne", () => {
    expect(safeRedirectPath("/tickets?status=NOUVEAU")).toBe("/tickets?status=NOUVEAU");
  });

  it.each([null, undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "tickets"])(
    "renvoie / pour %j",
    (next) => {
      expect(safeRedirectPath(next)).toBe("/");
    },
  );
});
