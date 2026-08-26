import { useEffect, useState } from "react";

import type { Guest, SeatingTable, TableShape } from "../domain/project";

type TableInspectorProps = {
  table: SeatingTable;
  guests: Guest[];
  occupancy: number;
  onUpdate: (patch: Partial<Pick<SeatingTable, "name" | "shape" | "capacity">>) => boolean;
  onDelete: () => void;
  onClose: () => void;
};

export function TableInspector({ table, guests, occupancy, onUpdate, onDelete, onClose }: TableInspectorProps) {
  const [capacity, setCapacity] = useState(String(table.capacity));

  useEffect(() => setCapacity(String(table.capacity)), [table.capacity, table.id]);

  const commitCapacity = () => {
    const nextCapacity = Number(capacity);
    if (!onUpdate({ capacity: nextCapacity })) setCapacity(String(table.capacity));
  };

  const adjustCapacity = (change: number) => {
    const nextCapacity = table.capacity + change;
    setCapacity(String(nextCapacity));
    if (!onUpdate({ capacity: nextCapacity })) setCapacity(String(table.capacity));
  };

  return (
    <aside className="table-inspector" aria-label={`Table details for ${table.name}`}>
      <div className="inspector-header">
        <div>
          <p className="eyebrow">Table details</p>
          <h2>{table.name}</h2>
        </div>
        <button className="panel-close" type="button" onClick={onClose} aria-label="Close table details">
          ×
        </button>
      </div>
      <div className="inspector-fields">
        <label className="name-field">
          <span>Name</span>
          <input
            value={table.name}
            onChange={(event) => onUpdate({ name: event.target.value })}
            onBlur={(event) => {
              if (!event.target.value.trim()) onUpdate({ name: table.name });
            }}
          />
        </label>
        <div className="inspector-shape-field">
          <span id={`table-shape-${table.id}`}>Shape</span>
          <div className="table-shape-options" role="group" aria-labelledby={`table-shape-${table.id}`}>
            {(["round", "rectangle"] as const satisfies readonly TableShape[]).map((shape) => (
              <button
                key={shape}
                type="button"
                aria-pressed={table.shape === shape}
                onClick={() => onUpdate({ shape })}
              >
                {shape === "round" ? "Round" : "Rectangle"}
              </button>
            ))}
          </div>
        </div>
        <div className="capacity-field">
          <span id={`table-capacity-${table.id}`}>Seats</span>
          <div className="capacity-stepper">
            <button
              type="button"
              aria-label={`Remove a seat from ${table.name}`}
              disabled={table.capacity <= 1}
              onClick={() => adjustCapacity(-1)}
            >
              −
            </button>
            <input
              type="number"
              min="1"
              aria-labelledby={`table-capacity-${table.id}`}
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              onBlur={commitCapacity}
              onKeyDown={(event) => {
                if (event.key === "Enter") commitCapacity();
              }}
            />
            <button
              type="button"
              aria-label={`Add a seat to ${table.name}`}
              onClick={() => adjustCapacity(1)}
            >
              +
            </button>
          </div>
        </div>
      </div>

      <section className="inspector-guests" aria-labelledby={`guest-list-${table.id}`}>
        <div className="inspector-guests-heading">
          <h3 id={`guest-list-${table.id}`}>Seated guests</h3>
          <span>{occupancy}/{table.capacity}</span>
        </div>
        {guests.length === 0 ? (
          <p>No one is seated here yet.</p>
        ) : (
          <ol>
            {[...guests]
              .sort((first, second) => (first.seatIndex ?? 0) - (second.seatIndex ?? 0))
              .map((guest) => (
                <li key={guest.id}>
                  <span title={guest.name}>{guest.name}</span>
                  <strong>Seat {(guest.seatIndex ?? 0) + 1}</strong>
                </li>
              ))}
          </ol>
        )}
      </section>

      <button className="button button-danger inspector-delete" type="button" onClick={onDelete}>
        Delete table
      </button>
    </aside>
  );
}
