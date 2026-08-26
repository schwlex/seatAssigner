import { describe, expect, it } from "vitest";

import { getTableScale } from "./seatLayout";

describe("getTableScale", () => {
  it("grows tables gradually with occupancy and caps the increase", () => {
    expect(getTableScale(0)).toBe(1);
    expect(getTableScale(8)).toBeCloseTo(1.1);
    expect(getTableScale(20)).toBeCloseTo(1.15);
  });
});
