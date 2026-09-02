import { useState } from "react";

import type { Guest, SeatingProjectV1 } from "../domain/project";

export type ChecklistSort = "name" | "table";

type ChecklistViewProps = {
  project: SeatingProjectV1;
  sort: ChecklistSort;
  onSortChange: (sort: ChecklistSort) => void;
  onToggleArrived: (guestId: string, arrived: boolean) => void;
};

function byName(a: Guest, b: Guest): number {
  return a.name.localeCompare(b.name);
}

function tableNameOf(project: SeatingProjectV1, guest: Guest): string {
  if (!guest.tableId) return "Unassigned";
  return project.tables.find((table) => table.id === guest.tableId)?.name ?? "Unassigned";
}

function CheckRow({
  guest,
  project,
  onToggleArrived,
}: {
  guest: Guest;
  project: SeatingProjectV1;
  onToggleArrived: ChecklistViewProps["onToggleArrived"];
}) {
  return (
    <li className={`check-row${guest.arrived ? " is-arrived" : ""}`}>
      <label className="check-label">
        <input
          type="checkbox"
          className="check-input"
          checked={guest.arrived}
          onChange={(event) => onToggleArrived(guest.id, event.target.checked)}
        />
        <span className="check-name">{guest.name}</span>
      </label>
      <span className="check-table">{tableNameOf(project, guest)}</span>
    </li>
  );
}

export function ChecklistView({ project, sort, onSortChange, onToggleArrived }: ChecklistViewProps) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleGuests = project.guests.filter(
    (guest) => !normalizedQuery || guest.name.toLocaleLowerCase().includes(normalizedQuery),
  );
  const arrivedCount = project.guests.filter((guest) => guest.arrived).length;

  return (
    <section className="checklist-panel" aria-label="Guest checklist">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Checklist</p>
          <h2 id="checklist-heading">
            {project.guests.length} {project.guests.length === 1 ? "guest" : "guests"}
          </h2>
        </div>
        {project.guests.length > 0 ? (
          <span className={`count-badge${arrivedCount === project.guests.length ? " is-complete" : ""}`}>
            {arrivedCount} of {project.guests.length} arrived
          </span>
        ) : null}
      </div>

      {project.guests.length === 0 ? (
        <div className="guest-empty">
          <p>No guests yet</p>
          <span>Add guests in the guest list to build a checklist.</span>
        </div>
      ) : (
        <>
          <div className="checklist-tools">
            <label className="guest-search">
              <span className="visually-hidden">Search checklist</span>
              <span className="search-icon" aria-hidden="true">⌕</span>
              <input
                type="search"
                value={query}
                placeholder="Search checklist"
                aria-label="Search checklist"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="segmented-control" role="group" aria-label="Checklist order">
              <button
                type="button"
                className={sort === "name" ? "active" : ""}
                aria-pressed={sort === "name"}
                onClick={() => onSortChange("name")}
              >
                By name
              </button>
              <button
                type="button"
                className={sort === "table" ? "active" : ""}
                aria-pressed={sort === "table"}
                onClick={() => onSortChange("table")}
              >
                By table
              </button>
            </div>
          </div>

          {visibleGuests.length === 0 ? (
            <div className="guest-empty guest-search-empty">
              <p>No matching guests</p>
              <span>Try another name.</span>
            </div>
          ) : sort === "table" ? (
            <div className="checklist-groups">
              {project.tables.map((table) => {
                const guests = visibleGuests
                  .filter((guest) => guest.tableId === table.id)
                  .sort(byName);
                if (guests.length === 0) return null;
                return (
                  <section className="checklist-group" key={table.id}>
                    <h3>{table.name}</h3>
                    <ul className="check-list">
                      {guests.map((guest) => (
                        <CheckRow key={guest.id} guest={guest} project={project} onToggleArrived={onToggleArrived} />
                      ))}
                    </ul>
                  </section>
                );
              })}
              {(() => {
                const guests = visibleGuests
                  .filter((guest) => guest.tableId === null)
                  .sort(byName);
                if (guests.length === 0) return null;
                return (
                  <section className="checklist-group">
                    <h3>Unassigned</h3>
                    <ul className="check-list">
                      {guests.map((guest) => (
                        <CheckRow key={guest.id} guest={guest} project={project} onToggleArrived={onToggleArrived} />
                      ))}
                    </ul>
                  </section>
                );
              })()}
            </div>
          ) : (
            <ul className="check-list check-list-flat">
              {[...visibleGuests].sort(byName).map((guest) => (
                <CheckRow key={guest.id} guest={guest} project={project} onToggleArrived={onToggleArrived} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export function PrintChecklist({ project, sort }: { project: SeatingProjectV1; sort: ChecklistSort }) {
  const guests = [...project.guests].sort(byName);
  const tableGroups = project.tables
    .map((table) => ({
      title: table.name,
      guests: guests.filter((guest) => guest.tableId === table.id),
    }))
    .filter((group) => group.guests.length > 0);
  const unassigned = guests.filter((guest) => guest.tableId === null);
  const sections = sort === "table"
    ? [...tableGroups, ...(unassigned.length > 0 ? [{ title: "Unassigned", guests: unassigned }] : [])]
    : [{ title: null, guests }];

  return (
    <main className="print-layout" data-print-kind="checklist">
      <header className="print-header">
        <p>Seating chart — checklist</p>
        <h1>{project.eventName}</h1>
      </header>
      <div className="print-checklist-body">
        {sections.map((section) => (
          <section
            className={`print-checklist-group${section.title ? " is-grouped" : ""}`}
            key={section.title ?? "all"}
          >
            {section.title ? <h2>{section.title}</h2> : null}
            <div className="print-checklist-rows">
              {section.guests.map((guest) => (
                <div className="print-checklist-row" key={guest.id}>
                  <span className="print-check-box" aria-hidden="true" />
                  <span className="print-check-name">{guest.name}</span>
                  {sort === "name" ? (
                    <span className="print-check-table">{tableNameOf(project, guest)}</span>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
