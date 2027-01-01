import { COLS, outline, type Piece, PIECES, ROOM, ROWS } from "./shapes";

/** Where a piece is, in pixels of the page. x and y are the middle of the piece. */
interface Moving { piece: Piece; x: number; y: number; angle: number; lift: number; flip: number; loose: boolean; waits: number; spot: number }

export interface JigsawEvents { left(count: number): void; done(): void }
export interface Jigsaw {
  show(picture: HTMLImageElement): void;
  solve(): void;
  place(): void;
  /** Takes hold of the loose piece at this point, if there is one. */
  grab(x: number, y: number): boolean;
  isLooseAt(x: number, y: number): boolean;
  drag(x: number, y: number): void;
  drop(): void;
  stop(): void;
}

// The pieces that come loose, and where they lie around the board, counted in pieces from its top left corner
const LOOSE = [5, 14, 11, 16];
const BESIDE = [[-0.62, 1.15, -14], [4.66, 3.95, 11], [4.62, 1.25, 17], [-0.66, 3.7, 9]] as const;
// On a phone the board fills the width, and they lie in a row below it
const BELOW = [[3.5, 5.95, 8], [0.45, 6, -7], [1.5, 5.9, 6], [2.48, 6.02, -5]] as const;
const SNAP = 0.42;

/** Draws the jigsaw on a canvas that lies over the whole top of the page. The board is as large as `stage` allows. */
export function createJigsaw(canvas: HTMLCanvasElement, stage: HTMLElement, calm: boolean, events: JigsawEvents): Jigsaw {
  const ctx = canvas.getContext("2d")!;
  let spots: typeof BESIDE | typeof BELOW = BESIDE;
  let size = 0, left = 0, top = 0, width = 0, height = 0, scale = 1;
  let sprites: HTMLCanvasElement[] = [], shadows: HTMLCanvasElement[] = [], coming: HTMLCanvasElement[] | null = null, picture: HTMLImageElement | null = null;
  let pieces: Moving[] = [], held: Moving | null = null, holdX = 0, holdY = 0;
  let frame = 0, last = 0, wave = -1, seams = 1, started = false;

  const homeOf = ({ col, row }: Piece) => ({ x: left + (col + 0.5) * size, y: top + (row + 0.5) * size });
  const spotOf = (i: number) => { const [x, y] = spots[i % spots.length]!; return { x: left + x * size, y: top + y * size }; };
  const looseCount = () => pieces.filter(p => p.loose).length;

  /** Cuts a picture into pieces once, so that moving them costs very little. */
  function cut(image: HTMLImageElement): HTMLCanvasElement[] {
    const px = size * scale, room = ROOM * px;
    return PIECES.map(piece => {
      const sprite = document.createElement("canvas");
      sprite.width = sprite.height = Math.ceil(px + room * 2);
      const c = sprite.getContext("2d")!, shape = outline(piece, px);
      c.translate(room, room);
      c.save(); c.clip(shape);
      // Fills 4:5 and cuts off what doesn't fit, for pictures of another shape
      const fit = Math.max((px * COLS) / image.naturalWidth, (px * ROWS) / image.naturalHeight), w = image.naturalWidth * fit, h = image.naturalHeight * fit;
      c.drawImage(image, -piece.col * px + (px * COLS - w) / 2, -piece.row * px + (px * ROWS - h) / 2, w, h);
      // Light from the top left, like thick cardboard
      c.lineWidth = Math.max(1.5, px * 0.018);
      c.translate(c.lineWidth * 0.4, c.lineWidth * 0.4); c.strokeStyle = "rgb(255 255 255 / 0.38)"; c.stroke(shape);
      c.translate(-c.lineWidth * 0.8, -c.lineWidth * 0.8); c.strokeStyle = "rgb(0 0 0 / 0.3)"; c.stroke(shape);
      c.restore();
      return sprite;
    });
  }

  /** A blurred shape per piece. Blurring it once is far quicker than letting the canvas do it in every frame. */
  function castShadows(): HTMLCanvasElement[] {
    const px = Math.ceil(size / 2), room = ROOM * 2 * px;
    return PIECES.map(piece => {
      const shadow = document.createElement("canvas");
      shadow.width = shadow.height = Math.ceil(px + room * 2);
      const c = shadow.getContext("2d")!, away = shadow.width * 2;
      // The piece itself is drawn outside the canvas, so that only its shadow is left
      c.shadowColor = "rgb(14 16 54 / 0.55)"; c.shadowBlur = px * 0.16; c.shadowOffsetX = away;
      c.translate(room - away, room); c.fill(outline(piece, px));
      return shadow;
    });
  }

  function place() {
    const box = canvas.getBoundingClientRect(), room = stage.getBoundingClientRect();
    if (box.width === 0 || room.width === 0) return;
    const before = { size, left, top };
    width = box.width; height = box.height; scale = Math.min(2, devicePixelRatio || 1);
    const phone = room.width < room.height * 0.8, rows = phone ? ROWS + 1.65 : ROWS;
    spots = phone ? BELOW : BESIDE;
    size = Math.floor(Math.min(room.width / (phone ? COLS + 0.1 : COLS + 1.75), room.height / (rows + 0.2)));
    left = Math.round(room.left - box.left + (room.width - size * COLS) / 2);
    top = Math.round(room.top - box.top + (room.height - size * rows) / 2);
    canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
    if (before.size !== size) shadows = castShadows();
    if (picture && before.size !== size) { sprites = cut(picture); coming = null; for (const p of pieces) p.flip = 0; }
    if (before.size > 0) for (const p of pieces) {
      p.x = left + ((p.x - before.left) / before.size) * size;
      p.y = top + ((p.y - before.top) / before.size) * size;
    }
    draw();
  }

  function drawPiece(p: Moving, i: number) {
    const turned = p.flip >= 0.5, sprite = (turned && coming ? coming : sprites)[i];
    if (!sprite) return;
    // In the row on a phone they are a little smaller, until a finger picks one up
    const rest = p.loose && spots === BELOW ? 0.84 + Math.min(1, p.lift) * 0.16 : 1, grow = rest * (1 + p.lift * 0.09), side = (size + ROOM * 2 * size) * grow;
    ctx.save();
    ctx.translate(p.x, p.y - p.lift * size * 0.1); ctx.rotate(p.angle); ctx.scale(Math.max(0.02, Math.abs(Math.cos(p.flip * Math.PI))), 1);
    const shadow = shadows[i];
    if (shadow && (p.loose || p.lift > 0.02)) {
      const wide = size * (1 + ROOM * 4) * (1 + p.lift * 0.12) * rest, fall = size * (0.04 + p.lift * 0.14);
      ctx.globalAlpha = p.loose ? 1 : Math.min(1, p.lift * 3);
      ctx.save(); ctx.rotate(-p.angle); ctx.translate(0, fall); ctx.rotate(p.angle); ctx.drawImage(shadow, -wide / 2, -wide / 2, wide, wide); ctx.restore();
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(sprite, -side / 2, -side / 2, side, side);
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!picture) return;
    // The empty places
    ctx.fillStyle = "#2b3080";
    for (const { piece, loose, waits, flip } of pieces) if (loose || waits > 0 || flip > 0 || !started) {
      const home = homeOf(piece);
      ctx.save(); ctx.translate(home.x - size / 2, home.y - size / 2); ctx.fill(outline(piece, size)); ctx.restore();
    }
    const order = pieces.map((p, i) => ({ p, i })).sort((a, b) => Number(a.p.loose) - Number(b.p.loose) || Number(a.p === held) - Number(b.p === held) || a.p.lift - b.p.lift);
    for (const { p, i } of order) drawPiece(p, i);
    if (seams < 1) {
      const w = size * COLS, h = size * ROWS, fit = Math.max(w / picture.naturalWidth, h / picture.naturalHeight);
      const sw = w / fit, sh = h / fit;
      ctx.globalAlpha = 1 - seams;
      ctx.drawImage(picture, (picture.naturalWidth - sw) / 2, (picture.naturalHeight - sh) / 2, sw, sh, left, top, w, h);
      ctx.globalAlpha = 1;
    }
  }

  /** Moves everything a little towards where it belongs. Returns false when all is still. */
  function step(seconds: number): boolean {
    let busy = held !== null;
    const ease = 1 - Math.exp(-seconds * 9);
    if (wave >= 0) wave += seconds;
    for (const p of pieces) {
      if (p.waits > 0) { p.waits -= seconds; busy = true; continue; }
      const goal = p.loose ? spotOf(p.spot) : homeOf(p.piece), angle = p.loose ? (spots[p.spot]![2] * Math.PI) / 180 : 0;
      let lift = p === held ? 1 : 0;
      if (wave >= 0) {
        // "Then make it move": a wave runs through the finished poster from the top left
        const time = (wave - (p.piece.col + p.piece.row) * 0.07) / 0.55;
        if (time > 0 && time < 1) lift = Math.sin(time * Math.PI) * 1.5;
        if (time < 1) busy = true;
      }
      if (p !== held && !(p.loose && p.spot < 0)) {
        p.x += (goal.x - p.x) * ease; p.y += (goal.y - p.y) * ease;
        if (Math.abs(goal.x - p.x) + Math.abs(goal.y - p.y) > 0.3) busy = true; else { p.x = goal.x; p.y = goal.y; }
      }
      const wanted = p === held ? 0 : angle;
      p.angle += (wanted - p.angle) * ease; p.lift += (lift - p.lift) * (1 - Math.exp(-seconds * 16));
      if (Math.abs(wanted - p.angle) > 0.002 || Math.abs(lift - p.lift) > 0.005) busy = true;
      if (coming) { p.flip = Math.min(1, p.flip + seconds / 0.45); if (p.flip < 1) busy = true; }
    }
    if (coming && pieces.every(p => p.flip >= 1)) { sprites = coming; coming = null; for (const p of pieces) p.flip = 0; loosen(); busy = true; }
    const whole = wave > 1.25 ? 0 : 1;
    if (seams !== whole) { seams = Math.min(1, Math.max(0, seams + (whole > seams ? 1 : -1) * seconds * 4)); busy = true; }
    if (wave > 1.6) wave = wave > 9 ? 9 : wave;
    return busy || (wave >= 0 && wave < 1.6);
  }

  function run(now: number) {
    const seconds = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now;
    const busy = step(seconds);
    draw();
    frame = busy ? requestAnimationFrame(run) : 0;
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(run); } }

  function loosen() {
    wave = -1; seams = 1;
    LOOSE.forEach((at, spot) => { const p = pieces[at]; if (p) { p.loose = true; p.spot = spot; } });
    events.left(looseCount());
  }

  function settle(p: Moving) {
    p.loose = false;
    const count = looseCount();
    events.left(count);
    if (count === 0) { events.done(); wave = calm ? 9 : 0; if (calm) seams = 0; }
  }

  const looseAt = (x: number, y: number) => [...pieces].reverse().find(p => p.loose && p.waits <= 0 && Math.abs(p.x - x) < size * 0.62 && Math.abs(p.y - y) < size * 0.62) ?? null;

  return {
    place() { place(); wake(); },
    show(next) {
      const first = picture === null;
      picture = next;
      if (first) {
        place(); sprites = cut(next); started = true;
        pieces = PIECES.map((piece, i) => {
          const home = homeOf(piece), from = (i * 2.4) % (Math.PI * 2);
          // They fly in from all around, one after the other
          return { piece, x: home.x + (calm ? 0 : Math.cos(from) * width * 0.6), y: home.y + (calm ? 0 : Math.sin(from) * height * 0.8), angle: calm ? 0 : from - 3, lift: calm ? 0 : 1, flip: 0, loose: false, waits: calm ? 0 : 0.1 + ((i * 7) % PIECES.length) * 0.035, spot: -1 };
        });
        loosen();
        if (calm) for (const p of pieces) if (p.loose) Object.assign(p, spotOf(p.spot));
      } else {
        for (const p of pieces) { p.loose = false; p.waits = calm ? 0 : (p.piece.col + p.piece.row) * 0.06; }
        if (calm) { sprites = cut(next); loosen(); } else { coming = cut(next); wave = -1; seams = 1; }
      }
      wake();
    },
    solve() { held = null; for (const p of pieces.filter(p => p.loose)) settle(p); wake(); },
    isLooseAt: (x, y) => looseAt(x, y) !== null,
    grab(x, y) {
      held = looseAt(x, y);
      if (!held) return false;
      holdX = held.x - x; holdY = held.y - y;
      wake();
      return true;
    },
    drag(x, y) {
      if (!held) return;
      held.x = Math.min(width - size * 0.3, Math.max(size * 0.3, x + holdX));
      held.y = Math.min(height - size * 0.3, Math.max(size * 0.3, y + holdY));
      wake();
    },
    drop() {
      const p = held;
      held = null;
      if (!p) return;
      const home = homeOf(p.piece);
      if (Math.hypot(home.x - p.x, home.y - p.y) < size * SNAP) settle(p);
      wake();
    },
    stop() { cancelAnimationFrame(frame); frame = 0; },
  };
}
