import type { TableShape } from "../domain/project";

export type SeatPosition = { left: number; top: number };

export function getTableScale(occupancy: number): number {
  const seatedGuests = Math.max(0, Math.floor(occupancy));
  return 1 + Math.min(seatedGuests, 12) * 0.0125;
}

export function getSeatPosition(
  seatIndex: number,
  capacity: number,
  shape: TableShape,
): SeatPosition {
  if (shape === "round") {
    const angle = -Math.PI / 2 + (seatIndex / capacity) * Math.PI * 2;
    return {
      left: 50 + Math.cos(angle) * 38,
      top: 50 + Math.sin(angle) * 37,
    };
  }

  const halfWidth = 38;
  const halfHeight = 31;
  const perimeter = 4 * (halfWidth + halfHeight);
  let distance = (seatIndex / capacity) * perimeter;

  if (distance <= halfWidth) {
    return { left: 50 + distance, top: 50 - halfHeight };
  }
  distance -= halfWidth;

  if (distance <= halfHeight * 2) {
    return { left: 50 + halfWidth, top: 50 - halfHeight + distance };
  }
  distance -= halfHeight * 2;

  if (distance <= halfWidth * 2) {
    return { left: 50 + halfWidth - distance, top: 50 + halfHeight };
  }
  distance -= halfWidth * 2;

  if (distance <= halfHeight * 2) {
    return { left: 50 - halfWidth, top: 50 + halfHeight - distance };
  }
  distance -= halfHeight * 2;

  return { left: 50 - halfWidth + distance, top: 50 - halfHeight };
}
