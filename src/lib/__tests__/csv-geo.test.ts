import { describe, expect, it } from "vitest";

import { CSV_BOM, csvCell, toCsv } from "../csv";
import { compassSector, NEXT_DOOR, pointAtOffsetKm } from "../geo";

describe("csv", () => {
  it("quotes cells with commas, quotes or line breaks", () => {
    expect(csvCell("Shanker, Lazimpat")).toBe('"Shanker, Lazimpat"');
    expect(csvCell('The "big" shop')).toBe('"The ""big"" shop"');
    expect(csvCell("Line one\nline two")).toBe('"Line one\nline two"');
  });

  it("keeps text a spreadsheet would run as a formula as plain text", () => {
    expect(csvCell("=SUM(A1:A9)")).toBe("'=SUM(A1:A9)");
    expect(csvCell("+977 1 4410000")).toBe("'+977 1 4410000");
    expect(csvCell("@owner")).toBe("'@owner");
  });

  it("writes numbers plainly and leaves missing values empty", () => {
    expect(csvCell(12500.5)).toBe("12500.5");
    expect(csvCell(null)).toBe("");
    expect(csvCell(Number.NaN)).toBe("");
  });

  it("starts with a byte order mark and ends rows with CRLF", () => {
    expect(toCsv([["Date", "Lead"], ["2027-01-04", "Hotel Shanker"]])).toBe(`${CSV_BOM}Date,Lead\r\n2027-01-04,Hotel Shanker\r\n`);
  });
});

describe("compassSector", () => {
  const office = { lat: 27.7117, lng: 85.3405 };
  const at = (eastKm: number, northKm: number) => compassSector(office, pointAtOffsetKm(office, { eastKm, northKm }));

  it("names the eight directions", () => {
    expect([at(0, 2), at(2, 2), at(2, 0), at(2, -2), at(0, -2), at(-2, -2), at(-2, 0), at(-2, 2)]).toEqual([
      "North",
      "North-east",
      "East",
      "South-east",
      "South",
      "South-west",
      "West",
      "North-west",
    ]);
  });

  it("keeps a point just west of north in the north sector", () => {
    expect(at(-0.3, 2)).toBe("North");
  });

  it("calls a point within 100 m next to the office", () => {
    expect(at(0.05, 0.05)).toBe(NEXT_DOOR);
  });
});
