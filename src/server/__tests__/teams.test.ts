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

const SHOE_OFFICE = {
  name: "Gogo Jutta Ghar",
  lat: 27.7,
  lng: 85.3,
  radiusKm: 4,
  officeTypes: ["WHOLESALE"],
  categories: ["SHOES"],
  targets: ["shoe store", "sandal slipper shop"],
};

describe("office", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("writes a position the way Google Maps shows one", () => {
    expect(formatPin({ lat: 27.7117214, lng: 85.3405461 })).toBe("27.71172, 85.34055");
  });

  it("checks the office form and reports a missing position on the place search", () => {
    expect(parseOfficeInput({ ...SHOE_OFFICE, name: "  Gogo Jutta Ghar " })).toEqual({
      ok: true,
      data: {
        office: { name: "Gogo Jutta Ghar", lat: 27.7, lng: 85.3 },
        radiusKm: 4,
        profile: { officeTypes: ["WHOLESALE"], categories: ["SHOES"], targets: ["shoe store", "sandal slipper shop"] },
      },
    });
    expect(parseOfficeInput({ ...SHOE_OFFICE, name: "A", lat: 91 })).toMatchObject({
      ok: false,
      fieldErrors: { name: expect.any(String), place: expect.any(String) },
    });
  });

  it("keeps the search radius in range and on half-kilometre steps", () => {
    expect(parseOfficeInput({ ...SHOE_OFFICE, radiusKm: 6.3 })).toMatchObject({ ok: true, data: { radiusKm: 6.5 } });
    expect(parseOfficeInput({ ...SHOE_OFFICE, radiusKm: 0.2 })).toMatchObject({ ok: false, fieldErrors: { radius: expect.any(String) } });
    expect(parseOfficeInput({ ...SHOE_OFFICE, radiusKm: 80 })).toMatchObject({ ok: false, fieldErrors: { radius: expect.any(String) } });
    expect(parseOfficeInput({ ...SHOE_OFFICE, radiusKm: undefined })).toMatchObject({ ok: false, fieldErrors: { radius: expect.any(String) } });
  });

  it("needs an office kind, a product line and business types that belong to those lines", () => {
    expect(parseOfficeInput({ ...SHOE_OFFICE, officeTypes: ["SHOP"] })).toMatchObject({ ok: false, fieldErrors: { officeTypes: expect.any(String) } });
    expect(parseOfficeInput({ ...SHOE_OFFICE, officeTypes: [] })).toMatchObject({ ok: false, fieldErrors: { officeTypes: expect.any(String) } });
    expect(parseOfficeInput({ ...SHOE_OFFICE, officeTypes: ["RETAIL", "CUSTOM:franchise"] })).toMatchObject({
      ok: true,
      data: { profile: { officeTypes: ["RETAIL", "CUSTOM:franchise"] } },
    });
    expect(parseOfficeInput({ ...SHOE_OFFICE, officeTypes: ["CUSTOM:x"] })).toMatchObject({ ok: false, fieldErrors: { officeTypes: expect.any(String) } });
    expect(parseOfficeInput({ ...SHOE_OFFICE, categories: ["PANTRY"] })).toMatchObject({ ok: false, fieldErrors: { categories: expect.any(String) } });
    expect(parseOfficeInput({ ...SHOE_OFFICE, categories: [] })).toMatchObject({ ok: false, fieldErrors: { categories: expect.any(String) } });
    expect(
      parseOfficeInput({
        ...SHOE_OFFICE,
        officeTypes: ["WHOLESALE", "RETAIL"],
        categories: ["SHOES", "CUSTOM:school bags"],
        targets: ["shoe store", "custom:school bags|shop"],
      }),
    ).toMatchObject({ ok: true, data: { profile: { categories: ["SHOES", "CUSTOM:school bags"] } } });
    expect(parseOfficeInput({ ...SHOE_OFFICE, targets: [] })).toMatchObject({ ok: false, fieldErrors: { targets: expect.any(String) } });
    // A cleaning search can never be saved under shoes, even from a stale form.
    expect(parseOfficeInput({ ...SHOE_OFFICE, targets: ["shoe store", "cleaning supplies"] })).toMatchObject({
      ok: false,
      fieldErrors: { targets: expect.any(String) },
    });
    expect(parseOfficeInput({ ...SHOE_OFFICE, targets: ["shoe store", "shoe store"] })).toMatchObject({ ok: false });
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
          types: ["shoe_store", "store", "point_of_interest"],
          primaryType: "shoe_store",
          primaryTypeDisplayName: { text: "Shoe store" },
        }),
      ).mockResolvedValueOnce(Response.json({ id: "ChIJgogo000001" })),
    );
    await expect(placeDetail("key", "ChIJgogo000001", TOKEN)).resolves.toEqual({
      placeId: "ChIJgogo000001",
      name: "Gogo Jutta Ghar",
      address: "Ason, Kathmandu 44600, Nepal",
      lat: 27.7076,
      lng: 85.3112,
      types: ["shoe_store", "store", "point_of_interest"],
      primaryType: "shoe_store",
      primaryTypeLabel: "Shoe store",
      summary: null,
      reviewText: "",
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
