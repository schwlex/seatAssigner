import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { useDraggable } from "@dnd-kit/core";

import type { Guest, SeatingProjectV1 } from "../domain/project";

type GuestSidebarProps = {
  project: SeatingProjectV1;
  onAddGuest: (name: string) => boolean;
  onRenameGuest: (guestId: string, name: string) => boolean;
  onRemoveGuest: (guest: Guest) => void;
  onAssignTable: (guestId: string, tableId: string | null) => void;
  onAssignSeat: (guestId: string, tableId: string, seatIndex: number) => void;
};

function GuestRow({
  guest,
  project,
  onRenameGuest,
  onRemoveGuest,
  onAssignTable,
  onAssignSeat,
}: Omit<GuestSidebarProps, "onAddGuest"> & { guest: Guest }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(guest.name);
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `guest-row:${guest.id}`,
    data: { kind: "guest", guestId: guest.id },
  });
  const table = project.tables.find((candidate) => candidate.id === guest.tableId);
  const style: CSSProperties = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
  };

  useEffect(() => setDraftName(guest.name), [guest.name]);

  const finishRename = () => {
    if (onRenameGuest(guest.id, draftName)) setIsEditing(false);
  };

  return (
    <li ref={setNodeRef} style={style} className={`guest-row${isDragging ? " is-dragging" : ""}`}>
      <div className="guest-name-line">
        <button
          className="drag-handle"
          type="button"
          aria-label={`Drag ${guest.name}`}
          title="Drag guest"
          {...listeners}
          {...attributes}
        >
          <span aria-hidden="true">⠿</span>
        </button>
        {isEditing ? (
          <input
            className="guest-name-edit"
            aria-label={`Rename ${guest.name}`}
            value={draftName}
            autoFocus
            onChange={(event) => setDraftName(event.target.value)}
            onBlur={finishRename}
            onKeyDown={(event) => {
              if (event.key === "Enter") finishRename();
              if (event.key === "Escape") {
                setDraftName(guest.name);
                setIsEditing(false);
              }
            }}
          />
        ) : (
          <span className="guest-name" title={guest.name}>{guest.name}</span>
        )}
        <button className="icon-button" type="button" onClick={() => setIsEditing(true)} aria-label={`Rename ${guest.name}`}>
          Edit
        </button>
        <button className="icon-button danger" type="button" onClick={() => onRemoveGuest(guest)} aria-label={`Remove ${guest.name}`}>
          Remove
        </button>
      </div>

      <div className="assignment-fields">
        <label>
          <span className="visually-hidden">Table for {guest.name}</span>
          <select
            aria-label={`Table for ${guest.name}`}
            value={guest.tableId ?? ""}
            onChange={(event) => onAssignTable(guest.id, event.target.value || null)}
          >
            <option value="">Unassigned</option>
            {project.tables.map((candidate) => {
              const occupancy = project.guests.filter((item) => item.tableId === candidate.id).length;
              return (
                <option key={candidate.id} value={candidate.id} disabled={occupancy >= candidate.capacity && guest.tableId !== candidate.id}>
                  {candidate.name} ({occupancy}/{candidate.capacity})
                </option>
              );
            })}
          </select>
        </label>

        {project.viewMode === "seats" && table && guest.seatIndex !== null ? (
          <label className="seat-select-label">
            <span>Seat</span>
            <select
              aria-label={`Seat for ${guest.name}`}
              value={guest.seatIndex}
              onChange={(event) => onAssignSeat(guest.id, table.id, Number(event.target.value))}
            >
              {Array.from({ length: table.capacity }, (_, seatIndex) => {
                const occupant = project.guests.find(
                  (candidate) => candidate.id !== guest.id && candidate.tableId === table.id && candidate.seatIndex === seatIndex,
                );
                return (
                  <option key={seatIndex} value={seatIndex}>
                    {seatIndex + 1}{occupant ? ` — ${occupant.name}` : ""}
                  </option>
                );
              })}
            </select>
          </label>
        ) : null}
      </div>
    </li>
  );
}

export function GuestSidebar({
  project,
  onAddGuest,
  onRenameGuest,
  onRemoveGuest,
  onAssignTable,
  onAssignSeat,
}: GuestSidebarProps) {
  const [newGuestName, setNewGuestName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [guestFilter, setGuestFilter] = useState("all");
  const unassignedCount = project.guests.filter((guest) => guest.tableId === null).length;
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const selectedTableFilter = guestFilter.startsWith("table:") ? guestFilter.slice(6) : null;
  const activeFilter = selectedTableFilter && !project.tables.some((table) => table.id === selectedTableFilter)
    ? "all"
    : guestFilter;
  const visibleGuests = project.guests.filter((guest) => {
    const matchesSearch = !normalizedSearch || guest.name.toLocaleLowerCase().includes(normalizedSearch);
    const matchesFilter = activeFilter === "all"
      || (activeFilter === "assigned" && guest.tableId !== null)
      || (activeFilter === "unassigned" && guest.tableId === null)
      || (activeFilter.startsWith("table:") && guest.tableId === activeFilter.slice(6));
    return matchesSearch && matchesFilter;
  });

  const submitGuest = (event: FormEvent) => {
    event.preventDefault();
    if (onAddGuest(newGuestName)) setNewGuestName("");
  };

  return (
    <section className="guest-panel" aria-labelledby="guest-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Guest list</p>
          <h2 id="guest-heading">
            {project.guests.length} {project.guests.length === 1 ? "guest" : "guests"}
          </h2>
        </div>
        <span className={`count-badge${unassignedCount === 0 ? " is-complete" : ""}`}>
          {unassignedCount} unassigned
        </span>
      </div>

      <form className="add-guest-form" onSubmit={submitGuest}>
        <label className="visually-hidden" htmlFor="new-guest">Guest name</label>
        <input
          id="new-guest"
          value={newGuestName}
          placeholder="Add a guest"
          onChange={(event) => setNewGuestName(event.target.value)}
        />
        <button className="button button-secondary" type="submit">Add</button>
      </form>

      {project.guests.length > 0 ? (
        <div className="guest-tools">
          <label className="guest-search">
            <span className="visually-hidden">Search guests</span>
            <span className="search-icon" aria-hidden="true">⌕</span>
            <input
              type="search"
              value={searchQuery}
              placeholder="Search guests"
              aria-label="Search guests"
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>
          <label>
            <span className="visually-hidden">Filter guests</span>
            <select
              aria-label="Filter guests"
              value={activeFilter}
              onChange={(event) => setGuestFilter(event.target.value)}
            >
              <option value="all">All guests</option>
              <option value="unassigned">Unassigned</option>
              <option value="assigned">Assigned</option>
              {project.tables.length > 0 ? (
                <optgroup label="By table">
                  {project.tables.map((table) => (
                    <option key={table.id} value={`table:${table.id}`}>{table.name}</option>
                  ))}
                </optgroup>
              ) : null}
            </select>
          </label>
        </div>
      ) : null}

      {project.guests.length === 0 ? (
        <div className="guest-empty">
          <p>No guests yet</p>
          <span>Import a CSV above or add someone by name.</span>
        </div>
      ) : visibleGuests.length === 0 ? (
        <div className="guest-empty guest-search-empty">
          <p>No matching guests</p>
          <span>Try another name or filter.</span>
        </div>
      ) : (
        <ul className="guest-list">
          {visibleGuests.map((guest) => (
            <GuestRow
              key={guest.id}
              guest={guest}
              project={project}
              onRenameGuest={onRenameGuest}
              onRemoveGuest={onRemoveGuest}
              onAssignTable={onAssignTable}
              onAssignSeat={onAssignSeat}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
