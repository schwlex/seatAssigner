import type { Guest, SeatingProjectV1, SeatingTable } from "../domain/project";
import { getSeatPosition, getTableScale } from "./seatLayout";

function PrintableTable({
  table,
  guests,
  showGuestNames,
  tableScalePercent,
}: {
  table: SeatingTable;
  guests: Guest[];
  showGuestNames: boolean;
  tableScalePercent: number;
}) {
  return (
    <div
      className="print-table-node"
      style={{
        left: `${table.x * 100}%`,
        top: `${table.y * 100}%`,
        transform: `translate(-50%, -50%) scale(var(--print-node-scale, ${tableScalePercent / 100}))`,
      }}
    >
      {showGuestNames
        ? Array.from({ length: table.capacity }, (_, seatIndex) => {
            const position = getSeatPosition(seatIndex, table.capacity, table.shape);
            const guest = guests.find((candidate) => candidate.seatIndex === seatIndex);
            return (
              <div
                className={`print-seat${guest ? " occupied" : ""}`}
                key={seatIndex}
                style={{ left: `${position.left}%`, top: `${position.top}%` }}
              >
                <span>{seatIndex + 1}</span>
                {guest ? <strong>{guest.name}</strong> : null}
              </div>
            );
          })
        : null}
      <div
        className={`print-table-surface ${table.shape}`}
        style={{ transform: `translate(-50%, -50%) scale(${getTableScale(guests.length)})` }}
      >
        <strong>{table.name}</strong>
      </div>
    </div>
  );
}

export function PrintView({ project }: { project: SeatingProjectV1 }) {
  const unassigned = project.guests.filter((guest) => guest.tableId === null);
  const aspectRatio = project.backgroundImage
    ? `${project.backgroundImage.width} / ${project.backgroundImage.height}`
    : "4 / 3";

  return (
    <main className="print-layout" data-print-kind="chart">
      <header className="print-header">
        <p>Seating chart</p>
        <h1>{project.eventName}</h1>
      </header>
      <div className="print-chart-wrap">
        <div className="print-canvas" style={{ aspectRatio }}>
          {project.backgroundImage ? (
            <img src={project.backgroundImage.dataUrl} alt="" />
          ) : null}
          {project.tables.map((table) => (
            <PrintableTable
              key={table.id}
              table={table}
              guests={project.guests.filter((guest) => guest.tableId === table.id)}
              showGuestNames={project.showGuestNames}
              tableScalePercent={project.tableScalePercent}
            />
          ))}
        </div>
      </div>
      {unassigned.length > 0 && project.showGuestNames ? (
        <section className="print-unassigned">
          <h2>Unassigned guests</h2>
          <p>{unassigned.map((guest) => guest.name).join(" · ")}</p>
        </section>
      ) : null}
    </main>
  );
}
