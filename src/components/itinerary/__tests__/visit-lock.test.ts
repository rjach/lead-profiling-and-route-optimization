import { describe, expect, it } from "vitest";

import { lockFor } from "../visit-lock";

describe("lockFor", () => {
  it("opens once notifications are on in settings and on this device", () => {
    expect(lockFor("on", true).status).toBe("open");
  });

  it("locks while this device has notifications off, blocked or unavailable", () => {
    for (const state of ["off", "denied", "needs-install", "unsupported"] as const) {
      expect(lockFor(state, true).status).toBe("locked");
    }
  });

  it("locks when the rep switched notifications off in settings, even with the device on", () => {
    expect(lockFor("on", false)).toMatchObject({ status: "locked", title: "Turn on notifications to record visits" });
  });

  it("never locks on a server without push keys, where notifications cannot be turned on", () => {
    expect(lockFor("unconfigured", false).status).toBe("open");
  });

  it("waits while the device is still being checked", () => {
    expect(lockFor("checking", true).status).toBe("checking");
  });
});
