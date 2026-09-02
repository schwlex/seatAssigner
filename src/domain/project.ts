import { z } from "zod";

export type TableShape = "round" | "rectangle";
export type ViewMode = "tables" | "seats" | "checklist";

export type BackgroundImage = {
  name: string;
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  dataUrl: string;
  width: number;
  height: number;
};

export type SeatingTable = {
  id: string;
  name: string;
  shape: TableShape;
  capacity: number;
  x: number;
  y: number;
};

export type Guest = {
  id: string;
  name: string;
  tableId: string | null;
  seatIndex: number | null;
  arrived: boolean;
};

export type SeatingProjectV1 = {
  schemaVersion: 1;
  eventName: string;
  viewMode: ViewMode;
  showGuestNames: boolean;
  tableScalePercent: number;
  backgroundImage?: BackgroundImage;
  tableDefaults: {
    shape: TableShape;
    capacity: number;
  };
  tables: SeatingTable[];
  guests: Guest[];
};

export type ProjectResult =
  | { ok: true; project: SeatingProjectV1; message: string }
  | { ok: false; error: string };

const backgroundImageSchema = z
  .object({
    name: z.string().min(1),
    mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]),
    dataUrl: z.string().min(1),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  })
  .strict()
  .superRefine((image, context) => {
    if (!image.dataUrl.startsWith(`data:${image.mimeType};base64,`)) {
      context.addIssue({
        code: "custom",
        path: ["dataUrl"],
        message: "The background image data does not match its file type.",
      });
    }
  });

const tableSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1),
    shape: z.enum(["round", "rectangle"]),
    capacity: z.number().int().positive(),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
  })
  .strict();

const guestSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1),
    tableId: z.string().min(1).nullable(),
    seatIndex: z.number().int().nonnegative().nullable(),
    arrived: z.boolean().default(false),
  })
  .strict();

export const seatingProjectSchema = z
  .object({
    schemaVersion: z.literal(1),
    eventName: z.string().max(200),
    viewMode: z.enum(["tables", "seats", "checklist"]),
    showGuestNames: z.boolean().default(true),
    tableScalePercent: z.number().int().min(50).max(150).default(100),
    backgroundImage: backgroundImageSchema.optional(),
    tableDefaults: z
      .object({
        shape: z.enum(["round", "rectangle"]),
        capacity: z.number().int().positive(),
      })
      .strict(),
    tables: z.array(tableSchema),
    guests: z.array(guestSchema),
  })
  .strict()
  .superRefine((project, context) => {
    const tableIds = new Set<string>();
    project.tables.forEach((table, index) => {
      if (tableIds.has(table.id)) {
        context.addIssue({
          code: "custom",
          path: ["tables", index, "id"],
          message: "Table IDs must be unique.",
        });
      }
      tableIds.add(table.id);
    });

    const guestIds = new Set<string>();
    const occupiedSeats = new Set<string>();
    project.guests.forEach((guest, index) => {
      if (guestIds.has(guest.id)) {
        context.addIssue({
          code: "custom",
          path: ["guests", index, "id"],
          message: "Guest IDs must be unique.",
        });
      }
      guestIds.add(guest.id);

      if (guest.tableId === null && guest.seatIndex !== null) {
        context.addIssue({
          code: "custom",
          path: ["guests", index, "seatIndex"],
          message: "An unassigned guest cannot have a seat.",
        });
        return;
      }

      if (guest.tableId !== null && guest.seatIndex === null) {
        context.addIssue({
          code: "custom",
          path: ["guests", index, "seatIndex"],
          message: "An assigned guest must have a seat.",
        });
        return;
      }

      if (guest.tableId === null || guest.seatIndex === null) {
        return;
      }

      const table = project.tables.find((candidate) => candidate.id === guest.tableId);
      if (!table) {
        context.addIssue({
          code: "custom",
          path: ["guests", index, "tableId"],
          message: "The assigned table does not exist.",
        });
        return;
      }

      if (guest.seatIndex >= table.capacity) {
        context.addIssue({
          code: "custom",
          path: ["guests", index, "seatIndex"],
          message: "The assigned seat is outside the table capacity.",
        });
      }

      const seatKey = `${guest.tableId}:${guest.seatIndex}`;
      if (occupiedSeats.has(seatKey)) {
        context.addIssue({
          code: "custom",
          path: ["guests", index, "seatIndex"],
          message: "Two guests cannot occupy the same seat.",
        });
      }
      occupiedSeats.add(seatKey);
    });
  });

export function createEmptyProject(): SeatingProjectV1 {
  return {
    schemaVersion: 1,
    eventName: "Untitled event",
    viewMode: "tables",
    showGuestNames: true,
    tableScalePercent: 100,
    tableDefaults: {
      shape: "round",
      capacity: 8,
    },
    tables: [],
    guests: [],
  };
}

function createId(prefix: string, existingIds: Iterable<string>): string {
  const existing = new Set(existingIds);
  let index = 1;
  while (existing.has(`${prefix}-${index}`)) index += 1;
  return `${prefix}-${index}`;
}

function tablePosition(index: number, total: number): { x: number; y: number } {
  const columns = Math.max(1, Math.ceil(Math.sqrt((total * 4) / 3)));
  const rows = Math.max(1, Math.ceil(total / columns));
  const column = index % columns;
  const row = Math.floor(index / columns);

  return {
    x: (column + 0.5) / columns,
    y: (row + 0.5) / rows,
  };
}

function findOpenTablePosition(tables: SeatingTable[]): { x: number; y: number } {
  const candidates: Array<{ x: number; y: number }> = [];
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      candidates.push({ x: 0.1 + column * 0.2, y: 0.13 + row * 0.245 });
    }
  }

  return candidates.reduce(
    (best, candidate) => {
      const nearestDistance = tables.reduce((nearest, table) => {
        const distance = Math.hypot(candidate.x - table.x, candidate.y - table.y);
        return Math.min(nearest, distance);
      }, Number.POSITIVE_INFINITY);
      return nearestDistance > best.distance
        ? { position: candidate, distance: nearestDistance }
        : best;
    },
    { position: { x: 0.5, y: 0.5 }, distance: -1 },
  ).position;
}

export function createLayout(
  project: SeatingProjectV1,
  count: number,
  capacity: number,
  shapes: TableShape | readonly TableShape[],
): SeatingProjectV1 {
  const normalizedCount = Math.max(1, Math.floor(count));
  const normalizedCapacity = Math.max(1, Math.floor(capacity));
  const selectedShapes = typeof shapes === "string" ? [shapes] : shapes;
  const layoutShapes = selectedShapes.length > 0 ? selectedShapes : [project.tableDefaults.shape];
  const tables = Array.from({ length: normalizedCount }, (_, index) => ({
    id: `table-${index + 1}`,
    name: `Table ${index + 1}`,
    shape: layoutShapes[index % layoutShapes.length]!,
    capacity: normalizedCapacity,
    ...tablePosition(index, normalizedCount),
  }));

  return {
    ...project,
    tableDefaults: { shape: layoutShapes[0]!, capacity: normalizedCapacity },
    tables,
    guests: project.guests.map((guest) => ({
      ...guest,
      tableId: null,
      seatIndex: null,
    })),
  };
}

export function addTable(
  project: SeatingProjectV1,
  shape: TableShape = project.tableDefaults.shape,
): SeatingProjectV1 {
  const position = findOpenTablePosition(project.tables);
  const tableNumber = project.tables.length + 1;
  return {
    ...project,
    tables: [
      ...project.tables,
      {
        id: createId("table", project.tables.map((table) => table.id)),
        name: `Table ${tableNumber}`,
        shape,
        capacity: project.tableDefaults.capacity,
        ...position,
      },
    ],
  };
}

export function replaceGuests(project: SeatingProjectV1, names: string[]): SeatingProjectV1 {
  return {
    ...project,
    guests: names.map((name, index) => ({
      id: `guest-${index + 1}`,
      name: name.trim(),
      tableId: null,
      seatIndex: null,
      arrived: false,
    })),
  };
}

export function addGuest(project: SeatingProjectV1, name: string): ProjectResult {
  const normalizedName = name.trim();
  if (!normalizedName) {
    return { ok: false, error: "Enter a guest name first." };
  }

  return {
    ok: true,
    message: `${normalizedName} was added.`,
    project: {
      ...project,
      guests: [
        ...project.guests,
        {
          id: createId("guest", project.guests.map((guest) => guest.id)),
          name: normalizedName,
          tableId: null,
          seatIndex: null,
          arrived: false,
        },
      ],
    },
  };
}

export function renameGuest(
  project: SeatingProjectV1,
  guestId: string,
  name: string,
): ProjectResult {
  const normalizedName = name.trim();
  if (!normalizedName) {
    return { ok: false, error: "Guest names cannot be empty." };
  }

  const guest = project.guests.find((candidate) => candidate.id === guestId);
  if (!guest) {
    return { ok: false, error: "That guest no longer exists." };
  }

  return {
    ok: true,
    message: `Renamed ${guest.name} to ${normalizedName}.`,
    project: {
      ...project,
      guests: project.guests.map((candidate) =>
        candidate.id === guestId ? { ...candidate, name: normalizedName } : candidate,
      ),
    },
  };
}

export function setGuestArrived(
  project: SeatingProjectV1,
  guestId: string,
  arrived: boolean,
): SeatingProjectV1 {
  return {
    ...project,
    guests: project.guests.map((guest) =>
      guest.id === guestId ? { ...guest, arrived } : guest,
    ),
  };
}

export function removeGuest(project: SeatingProjectV1, guestId: string): ProjectResult {
  const guest = project.guests.find((candidate) => candidate.id === guestId);
  if (!guest) {
    return { ok: false, error: "That guest no longer exists." };
  }

  return {
    ok: true,
    message: `${guest.name} was removed.`,
    project: {
      ...project,
      guests: project.guests.filter((candidate) => candidate.id !== guestId),
    },
  };
}

export function updateTable(
  project: SeatingProjectV1,
  tableId: string,
  patch: Partial<Pick<SeatingTable, "name" | "shape" | "capacity">>,
): ProjectResult {
  const table = project.tables.find((candidate) => candidate.id === tableId);
  if (!table) {
    return { ok: false, error: "That table no longer exists." };
  }

  if (patch.name !== undefined && !patch.name.trim()) {
    return { ok: false, error: "Table names cannot be empty." };
  }

  if (patch.capacity !== undefined) {
    if (!Number.isInteger(patch.capacity) || patch.capacity < 1) {
      return { ok: false, error: "A table must have at least one seat." };
    }
    const blockedGuest = project.guests.find(
      (guest) => guest.tableId === tableId && (guest.seatIndex ?? -1) >= patch.capacity!,
    );
    if (blockedGuest) {
      return {
        ok: false,
        error: `Move ${blockedGuest.name} from seat ${(blockedGuest.seatIndex ?? 0) + 1} before reducing capacity.`,
      };
    }
  }

  return {
    ok: true,
    message: `${table.name} was updated.`,
    project: {
      ...project,
      tables: project.tables.map((candidate) =>
        candidate.id === tableId
          ? {
              ...candidate,
              ...patch,
              ...(patch.name === undefined ? {} : { name: patch.name.trim() }),
            }
          : candidate,
      ),
    },
  };
}

export function deleteTable(project: SeatingProjectV1, tableId: string): ProjectResult {
  const table = project.tables.find((candidate) => candidate.id === tableId);
  if (!table) {
    return { ok: false, error: "That table no longer exists." };
  }

  return {
    ok: true,
    message: `${table.name} was deleted.`,
    project: {
      ...project,
      tables: project.tables.filter((candidate) => candidate.id !== tableId),
      guests: project.guests.map((guest) =>
        guest.tableId === tableId ? { ...guest, tableId: null, seatIndex: null } : guest,
      ),
    },
  };
}

function firstAvailableSeat(
  project: SeatingProjectV1,
  table: SeatingTable,
  ignoredGuestId: string,
): number | null {
  const occupied = new Set(
    project.guests
      .filter((guest) => guest.id !== ignoredGuestId && guest.tableId === table.id)
      .map((guest) => guest.seatIndex),
  );
  for (let seatIndex = 0; seatIndex < table.capacity; seatIndex += 1) {
    if (!occupied.has(seatIndex)) {
      return seatIndex;
    }
  }
  return null;
}

export function assignGuestToTable(
  project: SeatingProjectV1,
  guestId: string,
  tableId: string | null,
): ProjectResult {
  const guest = project.guests.find((candidate) => candidate.id === guestId);
  if (!guest) {
    return { ok: false, error: "That guest no longer exists." };
  }

  if (tableId === null) {
    return {
      ok: true,
      message: `${guest.name} is now unassigned.`,
      project: {
        ...project,
        guests: project.guests.map((candidate) =>
          candidate.id === guestId ? { ...candidate, tableId: null, seatIndex: null } : candidate,
        ),
      },
    };
  }

  const table = project.tables.find((candidate) => candidate.id === tableId);
  if (!table) {
    return { ok: false, error: "That table no longer exists." };
  }

  if (guest.tableId === tableId) {
    return { ok: true, project, message: `${guest.name} is already at ${table.name}.` };
  }

  const seatIndex = firstAvailableSeat(project, table, guestId);
  if (seatIndex === null) {
    return { ok: false, error: `${table.name} is full.` };
  }

  return {
    ok: true,
    message: `${guest.name} was assigned to ${table.name}.`,
    project: {
      ...project,
      guests: project.guests.map((candidate) =>
        candidate.id === guestId ? { ...candidate, tableId, seatIndex } : candidate,
      ),
    },
  };
}

export function assignGuestToSeat(
  project: SeatingProjectV1,
  guestId: string,
  tableId: string,
  seatIndex: number,
): ProjectResult {
  const guest = project.guests.find((candidate) => candidate.id === guestId);
  const table = project.tables.find((candidate) => candidate.id === tableId);
  if (!guest || !table) {
    return { ok: false, error: "The guest or table no longer exists." };
  }
  if (!Number.isInteger(seatIndex) || seatIndex < 0 || seatIndex >= table.capacity) {
    return { ok: false, error: "That seat does not exist." };
  }
  if (guest.tableId === tableId && guest.seatIndex === seatIndex) {
    return { ok: true, project, message: `${guest.name} is already in seat ${seatIndex + 1}.` };
  }

  const occupant = project.guests.find(
    (candidate) => candidate.tableId === tableId && candidate.seatIndex === seatIndex,
  );
  if (occupant && guest.tableId === null) {
    return { ok: false, error: `Seat ${seatIndex + 1} is occupied by ${occupant.name}.` };
  }

  const sourceTableId = guest.tableId;
  const sourceSeatIndex = guest.seatIndex;
  const guests = project.guests.map((candidate) => {
    if (candidate.id === guestId) {
      return { ...candidate, tableId, seatIndex };
    }
    if (occupant && candidate.id === occupant.id) {
      return { ...candidate, tableId: sourceTableId, seatIndex: sourceSeatIndex };
    }
    return candidate;
  });

  return {
    ok: true,
    message: occupant
      ? `${guest.name} and ${occupant.name} swapped seats.`
      : `${guest.name} moved to ${table.name}, seat ${seatIndex + 1}.`,
    project: { ...project, guests },
  };
}

export function moveTable(
  project: SeatingProjectV1,
  tableId: string,
  x: number,
  y: number,
): SeatingProjectV1 {
  const clamp = (value: number) => Math.min(0.95, Math.max(0.05, value));
  return {
    ...project,
    tables: project.tables.map((table) =>
      table.id === tableId ? { ...table, x: clamp(x), y: clamp(y) } : table,
    ),
  };
}

export function parseProject(text: string):
  | { ok: true; project: SeatingProjectV1 }
  | { ok: false; error: string } {
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    return { ok: false, error: "This is not a valid JSON project file." };
  }

  const result = seatingProjectSchema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    return {
      ok: false,
      error: issue?.message ?? "This project file is invalid or unsupported.",
    };
  }

  return { ok: true, project: result.data };
}
