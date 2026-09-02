import type { CSSProperties, RefObject } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";

import type { Guest, SeatingProjectV1, SeatingTable } from "../domain/project";
import { getSeatPosition, getTableScale } from "./seatLayout";

type SeatingCanvasProps = {
  project: SeatingProjectV1;
  canvasScale: number;
  selectedTableId: string | null;
  canvasRef: RefObject<HTMLDivElement | null>;
  onSelectTable: (tableId: string) => void;
};

function Seat({
  table,
  seatIndex,
  guest,
  showGuestNames,
}: {
  table: SeatingTable;
  seatIndex: number;
  guest?: Guest;
  showGuestNames: boolean;
}) {
  const position = getSeatPosition(seatIndex, table.capacity, table.shape);
  const droppable = useDroppable({
    id: `seat:${table.id}:${seatIndex}`,
    data: { kind: "seat", tableId: table.id, seatIndex },
  });
  const draggable = useDraggable({
    id: `seat-guest:${guest?.id ?? `${table.id}-${seatIndex}`}`,
    disabled: !guest,
    data: { kind: "guest", guestId: guest?.id },
  });
  const guestStyle: CSSProperties = {
    transform: draggable.transform
      ? `translate3d(${draggable.transform.x}px, ${draggable.transform.y}px, 0)`
      : undefined,
  };

  return (
    <div
      ref={droppable.setNodeRef}
      className={`seat${guest ? " is-occupied" : ""}${droppable.isOver ? " is-over" : ""}`}
      style={{ left: `${position.left}%`, top: `${position.top}%` }}
      aria-label={`${table.name}, seat ${seatIndex + 1}${guest ? `, ${guest.name}` : ", empty"}`}
    >
      <span className="seat-number">{seatIndex + 1}</span>
      {guest ? (
        <button
          ref={draggable.setNodeRef}
          className={`seat-guest${draggable.isDragging ? " is-dragging" : ""}${showGuestNames ? "" : " names-hidden"}`}
          style={guestStyle}
          type="button"
          title={`${guest.name} — drag to another seat`}
          {...draggable.listeners}
          {...draggable.attributes}
        >
          {showGuestNames ? guest.name : null}
        </button>
      ) : (
        <span className="empty-seat">Empty</span>
      )}
    </div>
  );
}

function AssignedSeat({ table, guest }: { table: SeatingTable; guest: Guest }) {
  if (guest.seatIndex === null) return null;
  const position = getSeatPosition(guest.seatIndex, table.capacity, table.shape);

  return (
    <div
      className="assigned-seat"
      style={{ left: `${position.left}%`, top: `${position.top}%` }}
      aria-label={`${guest.name}, seat ${guest.seatIndex + 1} at ${table.name}`}
    >
      <span className="assigned-seat-number">{guest.seatIndex + 1}</span>
      <span className="assigned-seat-name" title={guest.name}>{guest.name}</span>
    </div>
  );
}

function TableNode({
  table,
  project,
  canvasScale,
  selected,
  onSelect,
}: {
  table: SeatingTable;
  project: SeatingProjectV1;
  canvasScale: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const draggable = useDraggable({
    id: `table-drag:${table.id}`,
    data: { kind: "table", tableId: table.id },
  });
  const droppable = useDroppable({
    id: `table-drop:${table.id}`,
    data: { kind: "table-drop", tableId: table.id },
  });
  const assignedGuests = project.guests.filter((guest) => guest.tableId === table.id);
  const tableScale = project.tableScalePercent / 100;
  const setRefs = (node: HTMLDivElement | null) => {
    draggable.setNodeRef(node);
    droppable.setNodeRef(node);
  };
  const style: CSSProperties = {
    left: `${table.x * 100}%`,
    top: `${table.y * 100}%`,
    transform: `translate(-50%, -50%) translate3d(${draggable.transform?.x ?? 0}px, ${draggable.transform?.y ?? 0}px, 0) scale(${canvasScale * tableScale})`,
    zIndex: draggable.isDragging || selected ? 5 : 1,
  };

  return (
    <div
      ref={setRefs}
      className={`table-node ${project.viewMode}-mode${selected ? " is-selected" : ""}${droppable.isOver ? " is-over" : ""}`}
      style={style}
      onMouseDown={onSelect}
      data-testid={`table-${table.name}`}
    >
      {project.viewMode === "seats"
        ? Array.from({ length: table.capacity }, (_, seatIndex) => (
            <Seat
              key={seatIndex}
              table={table}
              seatIndex={seatIndex}
              guest={assignedGuests.find((guest) => guest.seatIndex === seatIndex)}
              showGuestNames={project.showGuestNames}
            />
          ))
        : project.showGuestNames
          ? assignedGuests.map((guest) => (
              <AssignedSeat key={guest.id} table={table} guest={guest} />
            ))
          : null}

      <div
        className={`table-surface ${table.shape}`}
        style={{ transform: `scale(${getTableScale(assignedGuests.length)})` }}
      >
        <button
          className="table-drag-handle"
          type="button"
          aria-label={`Move ${table.name}`}
          title="Drag to move table"
          onClick={(event) => {
            event.stopPropagation();
            onSelect();
          }}
          {...draggable.listeners}
          {...draggable.attributes}
        >
          <span className="table-name">{table.name}</span>
          <span className="table-occupancy">{assignedGuests.length} / {table.capacity}</span>
        </button>
      </div>
    </div>
  );
}

export function SeatingCanvas({ project, canvasScale, selectedTableId, canvasRef, onSelectTable }: SeatingCanvasProps) {
  const aspectRatio = project.backgroundImage
    ? `${project.backgroundImage.width} / ${project.backgroundImage.height}`
    : "4 / 3";

  return (
    <div
      ref={canvasRef}
      className={`seating-canvas ${project.backgroundImage ? "has-background" : ""}`}
      style={{ aspectRatio }}
      onMouseDown={(event) => {
        if (!(event.target as HTMLElement).closest(".table-node")) onSelectTable("");
      }}
      aria-label="Seating chart canvas"
    >
      {project.backgroundImage ? (
        <img className="canvas-background" src={project.backgroundImage.dataUrl} alt="Uploaded room layout" />
      ) : null}
      <div className="canvas-grid" aria-hidden="true" />
      {project.tables.map((table) => (
        <TableNode
          key={table.id}
          table={table}
          project={project}
          canvasScale={canvasScale}
          selected={selectedTableId === table.id}
          onSelect={() => onSelectTable(table.id)}
        />
      ))}
      {project.tables.length === 0 ? (
        <div
          className="canvas-empty"
          style={{ transform: `translate(-50%, -50%) scale(${canvasScale})` }}
        >
          <div className="empty-table-illustration" aria-hidden="true">
            <span /><span /><span /><span />
          </div>
          <h2>Your room is ready</h2>
          <p>Use “Set up your chart” to add tables, then drag them into place.</p>
        </div>
      ) : null}
    </div>
  );
}
