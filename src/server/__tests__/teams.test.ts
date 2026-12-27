import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("../session", () => ({ getSessionUser: vi.fn() }));

import { toLeadData } from "@/lib/leads/lead-mapper";
import type { GooglePlace } from "@/lib/leads/google-places";
import { placeDetail, suggestPlaces } from "@/lib/leads/office-places";
import { formatPin } from "@/lib/pin";

import { teamTags } from "../cache-tags";
import { isPlacePick, isSessionToken, parseOfficeInput, parsePlaceQuery } from "../data/office-input";
import { defaultTeamName } from "../data/workspaces";

const TOKEN = "3519edfe-0f75-4a30-bfe4-7cbd89340b2c";

describe("office", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("writes a position the way Google Maps shows one", () => {
    expect(formatPin({ lat: 27.7117214, lng: 85.3405461 })).toBe("27.71172, 85.34055");
  });

  it("checks the office form and reports a missing position on the place search", () => {
    expect(parseOfficeInput({ name: "  Gogo Jutta Ghar ", lat: 27.7, lng: 85.3 })).toEqual({
      ok: true,
      data: { name: "Gogo Jutta Ghar", lat: 27.7, lng: 85.3 },
    });
    expect(parseOfficeInput({ name: "A", lat: 91, lng: 85.3 })).toMatchObject({
      ok: false,
      fieldErrors: { name: expect.any(String), place: expect.any(String) },
    });
  });

  it("only sends Google search text, place IDs and session tokens that look right", () => {
    expect(parsePlaceQuery("  Gogo Jutta Ghar, Ason ")).toBe("Gogo Jutta Ghar, Ason");
    expect(parsePlaceQuery("a")).toBeNull();
    expect(isSessionToken(TOKEN)).toBe(true);
    expect(isSessionToken("not-a-token")).toBe(false);
    expect(isPlacePick("ChIJHSGzi_yAhYARnrPmDWAx9ro", TOKEN)).toBe(true);
    expect(isPlacePick("../places?key=1", TOKEN)).toBe(false);
  });

  it("turns Google suggestions into picker rows", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        suggestions: [
          {
            placePrediction: {
              placeId: "ChIJgogo000001",
              structuredFormat: { mainText: { text: "Gogo Jutta Ghar" }, secondaryText: { text: "Ason, Kathmandu" } },
            },
          },
          { queryPrediction: { text: { text: "gogo shoes" } } },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const rows = await suggestPlaces("key", "gogo jutta", TOKEN, { lat: 27.7, lng: 85.3 });
    expect(rows).toEqual([{ placeId: "ChIJgogo000001", name: "Gogo Jutta Ghar", address: "Ason, Kathmandu" }]);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toMatchObject({ input: "gogo jutta", sessionToken: TOKEN });
    expect(body.locationBias.circle.center).toEqual({ latitude: 27.7, longitude: 85.3 });
  });

  it("reads the picked place's name, address and position, and refuses one without a position", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        Response.json({
          id: "ChIJgogo000001",
          displayName: { text: "Gogo Jutta Ghar" },
          formattedAddress: "P856+3Q9, Ason, Kathmandu 44600, Nepal",
          location: { latitude: 27.7076, longitude: 85.3112 },
        }),
      ).mockResolvedValueOnce(Response.json({ id: "ChIJgogo000001" })),
    );
    await expect(placeDetail("key", "ChIJgogo000001", TOKEN)).resolves.toEqual({
      placeId: "ChIJgogo000001",
      name: "Gogo Jutta Ghar",
      address: "Ason, Kathmandu 44600, Nepal",
      lat: 27.7076,
      lng: 85.3112,
    });
    await expect(placeDetail("key", "ChIJgogo000001", TOKEN)).rejects.toThrow("without a position");
  });
});

describe("teams", () => {
  it("names a new team after its admin", () => {
    expect(defaultTeamName("Asha Shrestha")).toBe("Asha's team");
    expect(defaultTeamName("   ")).toBe("My team");
  });

  it("gives each team its own cache tags", () => {
    expect(teamTags("a").leads).not.toBe(teamTags("b").leads);
    expect(teamTags("a").leads).toBe("leads:a");
  });

  it("adds a lead to the team that searched", () => {
    const place = { id: "p1", location: { latitude: 27.7, longitude: 85.3 }, displayName: { text: "Shop" } } as GooglePlace;
    expect(toLeadData(place, [], "team-1")).toMatchObject({ workspaceId: "team-1", googlePlaceId: "p1" });
  });
});
