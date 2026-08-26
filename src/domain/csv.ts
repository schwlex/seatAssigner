import Papa from "papaparse";

import type { SeatingProjectV1 } from "./project";

export type CsvResult =
  | { ok: true; names: string[] }
  | { ok: false; error: string };

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, "")
    .trim()
    .toLocaleLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

export function parseGuestCsv(text: string): CsvResult {
  const parsed = Papa.parse<string[]>(text, {
    skipEmptyLines: "greedy",
  });

  const fatalError = parsed.errors.find((error) => error.code !== "UndetectableDelimiter");
  if (fatalError) {
    return { ok: false, error: `The CSV could not be read: ${fatalError.message}` };
  }

  if (parsed.data.length === 0) {
    return { ok: false, error: "The CSV is empty." };
  }

  const headers = parsed.data[0]?.map(normalizeHeader) ?? [];
  const nameColumn = headers.findIndex((value) => value === "name" || value === "full name");
  if (nameColumn === -1) {
    return { ok: false, error: 'The CSV needs a "Name" or "Full Name" column.' };
  }

  const names = parsed.data
    .slice(1)
    .map((row) => row[nameColumn]?.trim() ?? "")
    .filter(Boolean);

  if (names.length === 0) {
    return { ok: false, error: "The name column does not contain any guests." };
  }

  return { ok: true, names };
}

export function createAssignmentsCsv(project: SeatingProjectV1): string {
  const tableNames = new Map(project.tables.map((table) => [table.id, table.name]));
  const rows = project.guests.map((guest) => ({
    Name: guest.name,
    Table: guest.tableId ? (tableNames.get(guest.tableId) ?? "Unassigned") : "Unassigned",
  }));

  if (rows.length === 0) return "Name,Table";
  return Papa.unparse(rows, { columns: ["Name", "Table"] });
}
