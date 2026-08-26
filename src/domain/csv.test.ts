import { describe, expect, it } from "vitest";

import { createAssignmentsCsv, parseGuestCsv } from "./csv";
import { assignGuestToTable, createEmptyProject, createLayout, replaceGuests } from "./project";

describe("parseGuestCsv", () => {
  it("reads a case-insensitive Name column and ignores extra data", () => {
    expect(parseGuestCsv("nAmE,Meal\nAda Lovelace,Vegan\nGrace Hopper,Fish\n")).toEqual({
      ok: true,
      names: ["Ada Lovelace", "Grace Hopper"],
    });
  });

  it.each(["Name", "name", "Full Name", "full name", "full_name", "full-name"])(
    "accepts the %s header",
    (header) => {
      expect(parseGuestCsv(`${header}\nAda Lovelace\n`)).toEqual({
        ok: true,
        names: ["Ada Lovelace"],
      });
    },
  );

  it("handles quoted commas, blank rows, and duplicate names", () => {
    expect(parseGuestCsv('Name\n"Smith, Alex"\n\n"Smith, Alex"\n')).toEqual({
      ok: true,
      names: ["Smith, Alex", "Smith, Alex"],
    });
  });

  it("rejects a missing Name column", () => {
    expect(parseGuestCsv("Guest\nAda Lovelace")).toEqual({
      ok: false,
      error: 'The CSV needs a "Name" or "Full Name" column.',
    });
  });

  it("rejects an empty guest list", () => {
    expect(parseGuestCsv("Name\n\n")).toEqual({
      ok: false,
      error: "The name column does not contain any guests.",
    });
  });
});

describe("createAssignmentsCsv", () => {
  it("exports every guest with the current table label", () => {
    const project = replaceGuests(createLayout(createEmptyProject(), 1, 2, "round"), [
      "Rivera, Alex",
      "Morgan Lee",
    ]);
    const assigned = assignGuestToTable(project, project.guests[0]!.id, project.tables[0]!.id);
    if (!assigned.ok) throw new Error(assigned.error);

    expect(createAssignmentsCsv(assigned.project)).toBe(
      'Name,Table\r\n"Rivera, Alex",Table 1\r\nMorgan Lee,Unassigned',
    );
  });

  it("exports headers when the guest list is empty", () => {
    expect(createAssignmentsCsv(createEmptyProject())).toBe("Name,Table");
  });
});
