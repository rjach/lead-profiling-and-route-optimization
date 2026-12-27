import { afterEach, describe, expect, it, vi } from "vitest";

import { readAuthSecret, safeNextPath } from "../config";
import { createRateLimiter } from "../rate-limit";
import { signInSchema, signUpSchema } from "../validation";

afterEach(() => vi.unstubAllEnvs());

describe("safeNextPath", () => {
  it("keeps same-site app paths", () => {
    expect(safeNextPath("/plans")).toBe("/plans");
    expect(safeNextPath("/leads?band=HIGH")).toBe("/leads?band=HIGH");
  });

  it("sends anything off-site or odd to /", () => {
    for (const next of [null, undefined, 42, "", "plans", "https://evil.test", "//evil.test", "/\\evil.test", "/x\nSet-Cookie:a", "/api/leads", "/welcome", "/login", "/signup?x=1"]) {
      expect(safeNextPath(next)).toBe("/");
    }
  });
});

describe("readAuthSecret", () => {
  it("refuses a missing or short secret", () => {
    vi.stubEnv("AUTH_SECRET", "");
    expect(readAuthSecret()).toBeNull();
    vi.stubEnv("AUTH_SECRET", "short");
    expect(readAuthSecret()).toBeNull();
    vi.stubEnv("AUTH_SECRET", "x".repeat(32));
    expect(readAuthSecret()).toBeInstanceOf(Uint8Array);
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and frees the key when the window passes", () => {
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000 });
    for (let i = 0; i < 3; i++) limiter.hit("a", 1000 + i);
    expect(limiter.retryAfter("a", 2000)).toBeGreaterThan(0);
    expect(limiter.retryAfter("b", 2000)).toBe(0);
    expect(limiter.retryAfter("a", 1000 + 60_000)).toBe(0);
  });

  it("forgets a key on reset", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    limiter.hit("a", 0);
    limiter.reset("a");
    expect(limiter.retryAfter("a", 1)).toBe(0);
  });
});

describe("form validation", () => {
  it("normalises the email on sign-in", () => {
    const parsed = signInSchema.parse({ email: "  Asha@NepaWorks.com ", password: "x" });
    expect(parsed.email).toBe("asha@nepaworks.com");
  });

  it("rejects a bad email and an empty password", () => {
    expect(signInSchema.safeParse({ email: "asha", password: "" }).success).toBe(false);
  });

  it("enforces password length and the email-name rule on sign-up", () => {
    const base = { name: "Asha Gurung", email: "asha@nepaworks.com" };
    expect(signUpSchema.safeParse({ ...base, password: "short" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, password: "Asha-is-my-password" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, password: "kettle on the third shelf" }).success).toBe(true);
    expect(signUpSchema.safeParse({ ...base, password: "x".repeat(129) }).success).toBe(false);
  });
});
