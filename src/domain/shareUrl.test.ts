import { describe, expect, it } from "vitest";

import { parseGuestCsv } from "./csv";
import { buildGuestListCsv, buildGuestListShareUrl, csvFromUrlParam, csvToUrlParam } from "./shareUrl";

describe("guest list share links", () => {
  it("round-trips a plain guest list", () => {
    const csv = "Name\nAda Lovelace\nGrace Hopper";
    expect(csvFromUrlParam(csvToUrlParam(csv))).toBe(csv);
  });

  it("round-trips commas, quotes, and non-Latin names", () => {
    const csv = "Name\n\"Cohen, Sara\"\n\"Ace \"\"AJ\"\" Jones\"\nשרה לוי\nMüller";
    expect(csvFromUrlParam(csvToUrlParam(csv))).toBe(csv);
  });

  it("decodes padded and URL-safe variants of the same payload", () => {
    const csv = "Name\nAda Lovelace\nשרה לוי";
    const unpadded = csvToUrlParam(csv);
    const padded = `${unpadded}${"=".repeat((4 - (unpadded.length % 4)) % 4)}`;
    const classic = padded.replace(/-/g, "+").replace(/_/g, "/");
    expect(csvFromUrlParam(unpadded)).toBe(csv);
    expect(csvFromUrlParam(padded)).toBe(csv);
    expect(csvFromUrlParam(classic)).toBe(csv);
  });

  it("builds a CSV that the guest parser accepts", () => {
    const csv = buildGuestListCsv(["Ada Lovelace", "Cohen, Sara", "שרה לוי"]);
    expect(parseGuestCsv(csv)).toEqual({
      ok: true,
      names: ["Ada Lovelace", "Cohen, Sara", "שרה לוי"],
    });
  });

  it("returns null for malformed parameters", () => {
    expect(csvFromUrlParam("!!!not-base64!!!")).toBeNull();
    expect(csvFromUrlParam("a%")).toBeNull();
  });

  it("builds a share link that loads the guest list back", () => {
    const shareUrl = buildGuestListShareUrl("https://example.com/seating", [
      "Ada Lovelace",
      "Cohen, Sara",
      "שרה לוי",
    ]);
    const encoded = new URL(shareUrl).searchParams.get("csv");
    expect(encoded).not.toBeNull();
    const csv = csvFromUrlParam(encoded!);
    expect(csv).not.toBeNull();
    expect(parseGuestCsv(csv!)).toEqual({
      ok: true,
      names: ["Ada Lovelace", "Cohen, Sara", "שרה לוי"],
    });
  });
});
