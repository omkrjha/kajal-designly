import { expect, test } from "vitest";
import { COLS, PIECES, ROWS } from "../src/features/jigsaw/shapes.ts";

test("every knob meets a hole, and the edge of the poster is straight", () => {
  const at = (col: number, row: number) => PIECES.find(p => p.col === col && p.row === row);
  expect(PIECES).toHaveLength(COLS * ROWS);
  for (const { col, row, sides: [top, right, bottom, left] } of PIECES) {
    const beside = at(col + 1, row), below = at(col, row + 1);
    if (beside) { expect(right).not.toBe(0); expect(right + beside.sides[3]).toBe(0); } else expect(right).toBe(0);
    if (below) { expect(bottom).not.toBe(0); expect(bottom + below.sides[0]).toBe(0); } else expect(bottom).toBe(0);
    if (col === 0) expect(left).toBe(0);
    if (row === 0) expect(top).toBe(0);
  }
});
