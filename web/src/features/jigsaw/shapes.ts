/** The poster is cut into 4 by 5 squares. Posters are 4:5, like a portrait post on Instagram. */
export const COLS = 4, ROWS = 5;
/** Room around a piece for its knobs, in pieces. */
export const ROOM = 0.26;

// The knob of the logo: most of a circle that sits on the edge
const KNOB = 0.15, OUT = 0.055, CORNER = 0.07;
const HALF = Math.sqrt(KNOB ** 2 - OUT ** 2);

/** 1: a knob. -1: a hole. 0: the straight edge of the poster. */
type Side = -1 | 0 | 1;
export interface Piece { col: number; row: number; sides: [top: Side, right: Side, bottom: Side, left: Side] }

const turn = (side: Side) => (side === 0 ? 0 : -side) as Side;
/** Neighbours always match. The pattern is fixed, so the poster is cut the same way every time. */
const across = (col: number, row: number): Side => ((col * 3 + row * 5) % 2 === 0 ? 1 : -1);
const down = (col: number, row: number): Side => ((col + row * 2) % 3 === 0 ? -1 : 1);

export const PIECES: Piece[] = Array.from({ length: COLS * ROWS }, (_, i) => {
  const col = i % COLS, row = Math.floor(i / COLS);
  return { col, row, sides: [
    row === 0 ? 0 : turn(down(col, row - 1)),
    col === COLS - 1 ? 0 : across(col, row),
    row === ROWS - 1 ? 0 : down(col, row),
    col === 0 ? 0 : turn(across(col - 1, row)),
  ] };
});

/** The outline of a piece of the given size, with its top left corner at 0, 0. */
export function outline({ sides }: Piece, size: number): Path2D {
  const path = new Path2D(), round = CORNER * size;
  const corners = [[0, 0], [size, 0], [size, size], [0, size]] as const;
  path.moveTo(round, 0);
  sides.forEach((side, i) => {
    const [x, y] = corners[i]!, [nextX, nextY] = corners[(i + 1) % 4]!, [afterX, afterY] = corners[(i + 2) % 4]!;
    const along = [Math.sign(nextX - x), Math.sign(nextY - y)] as const, outward = [along[1], -along[0]] as const;
    if (side !== 0) {
      const middle = [(x + nextX) / 2, (y + nextY) / 2] as const;
      const centre = [middle[0] + outward[0] * OUT * size * side, middle[1] + outward[1] * OUT * size * side] as const;
      const angle = (sign: 1 | -1) => Math.atan2(middle[1] + along[1] * HALF * size * sign - centre[1], middle[0] + along[0] * HALF * size * sign - centre[0]);
      path.arc(centre[0], centre[1], KNOB * size, angle(-1), angle(1), side === -1);
    }
    path.arcTo(nextX, nextY, afterX, afterY, round);
  });
  path.closePath();
  return path;
}
