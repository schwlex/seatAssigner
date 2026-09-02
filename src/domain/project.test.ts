import { describe, expect, it } from "vitest";

import {
  addGuest,
  assignGuestToSeat,
  assignGuestToTable,
  createEmptyProject,
  createLayout,
  deleteTable,
  parseProject,
  replaceGuests,
  setGuestArrived,
  updateTable,
} from "./project";

function projectWithGuests(capacity = 2) {
  return replaceGuests(createLayout(createEmptyProject(), 1, capacity, "round"), ["Alex", "Blair"]);
}

describe("project operations", () => {
  it("adds guests with deterministic IDs without browser crypto APIs", () => {
    const project = replaceGuests(createEmptyProject(), ["Alex"]);
    const result = addGuest(project, "Blair");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.project.guests.map((guest) => guest.id)).toEqual(["guest-1", "guest-2"]);
  });

  it("creates a layout and preserves duplicate guests as separate records", () => {
    const project = replaceGuests(createLayout(createEmptyProject(), 2, 8, "rectangle"), ["Alex", "Alex"]);

    expect(project.tables).toHaveLength(2);
    expect(project.tables[0]).toMatchObject({ name: "Table 1", shape: "rectangle", capacity: 8 });
    expect(project.guests.map((guest) => guest.name)).toEqual(["Alex", "Alex"]);
    expect(project.guests[0]?.id).not.toBe(project.guests[1]?.id);
  });

  it("alternates selected shapes when creating a mixed layout", () => {
    const project = createLayout(createEmptyProject(), 4, 8, ["round", "rectangle"]);

    expect(project.tables.map((table) => table.shape)).toEqual([
      "round",
      "rectangle",
      "round",
      "rectangle",
    ]);
  });

  it("auto-assigns the first open seat and rejects a full table", () => {
    const project = projectWithGuests(1);
    const tableId = project.tables[0]!.id;
    const first = assignGuestToTable(project, project.guests[0]!.id, tableId);
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    expect(first.project.guests[0]).toMatchObject({ tableId, seatIndex: 0 });
    expect(assignGuestToTable(first.project, first.project.guests[1]!.id, tableId)).toEqual({
      ok: false,
      error: "Table 1 is full.",
    });
  });

  it("swaps two assigned guests when an occupied seat is selected", () => {
    const project = projectWithGuests();
    const tableId = project.tables[0]!.id;
    const first = assignGuestToTable(project, project.guests[0]!.id, tableId);
    if (!first.ok) throw new Error(first.error);
    const second = assignGuestToTable(first.project, first.project.guests[1]!.id, tableId);
    if (!second.ok) throw new Error(second.error);

    const swapped = assignGuestToSeat(second.project, second.project.guests[0]!.id, tableId, 1);
    expect(swapped.ok).toBe(true);
    if (!swapped.ok) return;
    expect(swapped.project.guests.map((guest) => guest.seatIndex)).toEqual([1, 0]);
  });

  it("does not evict an assigned guest when an unassigned guest targets an occupied seat", () => {
    const project = projectWithGuests();
    const tableId = project.tables[0]!.id;
    const assigned = assignGuestToTable(project, project.guests[0]!.id, tableId);
    if (!assigned.ok) throw new Error(assigned.error);

    expect(assignGuestToSeat(assigned.project, assigned.project.guests[1]!.id, tableId, 0)).toEqual({
      ok: false,
      error: "Seat 1 is occupied by Alex.",
    });
  });

  it("blocks capacity reductions that would remove an occupied seat", () => {
    const project = projectWithGuests();
    const tableId = project.tables[0]!.id;
    const first = assignGuestToTable(project, project.guests[0]!.id, tableId);
    if (!first.ok) throw new Error(first.error);
    const second = assignGuestToTable(first.project, first.project.guests[1]!.id, tableId);
    if (!second.ok) throw new Error(second.error);

    expect(updateTable(second.project, tableId, { capacity: 1 })).toEqual({
      ok: false,
      error: "Move Blair from seat 2 before reducing capacity.",
    });
  });

  it("returns guests to the unassigned list when their table is deleted", () => {
    const project = projectWithGuests();
    const tableId = project.tables[0]!.id;
    const assigned = assignGuestToTable(project, project.guests[0]!.id, tableId);
    if (!assigned.ok) throw new Error(assigned.error);
    const deleted = deleteTable(assigned.project, tableId);
    if (!deleted.ok) throw new Error(deleted.error);

    expect(deleted.project.tables).toHaveLength(0);
    expect(deleted.project.guests[0]).toMatchObject({ tableId: null, seatIndex: null });
  });
});

describe("arrival checklist state", () => {
  it("starts every guest unchecked", () => {
    const project = replaceGuests(createEmptyProject(), ["Alex"]);
    expect(project.guests[0]!.arrived).toBe(false);
  });

  it("marks a guest as arrived without touching the rest of the project", () => {
    const project = projectWithGuests();
    const checked = setGuestArrived(project, project.guests[0]!.id, true);
    expect(checked.guests.map((guest) => guest.arrived)).toEqual([true, false]);
    expect(checked.tables).toEqual(project.tables);
    expect(setGuestArrived(project, "missing", true).guests).toEqual(project.guests);
  });

  it("defaults to unchecked for projects saved before arrival tracking", () => {
    const project = projectWithGuests();
    const legacy = JSON.stringify({
      ...project,
      guests: project.guests.map((guest) => ({
        id: guest.id,
        name: guest.name,
        tableId: guest.tableId,
        seatIndex: guest.seatIndex,
      })),
    });
    const result = parseProject(legacy);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.project.guests.map((guest) => guest.arrived)).toEqual([false, false]);
  });

  it("preserves arrival state when serialized", () => {
    const project = setGuestArrived(projectWithGuests(), projectWithGuests().guests[0]!.id, true);
    expect(parseProject(JSON.stringify(project))).toEqual({ ok: true, project });
  });
});

describe("project serialization", () => {
  it("round-trips a valid project", () => {
    const project = projectWithGuests();
    expect(parseProject(JSON.stringify(project))).toEqual({ ok: true, project });
  });

  it("rejects malformed JSON without returning replacement state", () => {
    expect(parseProject("{nope")).toEqual({
      ok: false,
      error: "This is not a valid JSON project file.",
    });
  });

  it("rejects unsupported schema versions", () => {
    const result = parseProject(JSON.stringify({ ...createEmptyProject(), schemaVersion: 2 }));
    expect(result.ok).toBe(false);
  });

  it("rejects conflicting seat assignments", () => {
    const project = projectWithGuests();
    const tableId = project.tables[0]!.id;
    const invalid = {
      ...project,
      guests: project.guests.map((guest) => ({ ...guest, tableId, seatIndex: 0 })),
    };
    const result = parseProject(JSON.stringify(invalid));
    expect(result.ok).toBe(false);
  });

  it("defaults display options on projects saved before they existed", () => {
    const project = projectWithGuests();
    const legacy = JSON.stringify({ ...project, showGuestNames: undefined, tableScalePercent: undefined });
    const result = parseProject(legacy);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.project).toEqual(
      expect.objectContaining({ showGuestNames: true, tableScalePercent: 100 }),
    );
    expect(result.project.tables).toEqual(project.tables);
    expect(result.project.guests).toEqual(project.guests);
  });

  it("rejects out-of-range table scale values", () => {
    const project = projectWithGuests();
    expect(parseProject(JSON.stringify({ ...project, tableScalePercent: 200 })).ok).toBe(false);
    expect(parseProject(JSON.stringify({ ...project, tableScalePercent: 45 })).ok).toBe(false);
    expect(parseProject(JSON.stringify({ ...project, tableScalePercent: 100 })).ok).toBe(true);
  });
});
