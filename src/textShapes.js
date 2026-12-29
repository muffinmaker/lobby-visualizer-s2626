// Lines of text along a shape: an arch, a circle, a wave. Works out where each letter goes.

export const TEXT_SHAPES = {
  Straight: 'none',
  Arch: 'arch',
  Smile: 'smile',
  Circle: 'circle',
  Wave: 'wave',
  Uphill: 'uphill',
  'Film credits (leaning back)': 'credits',
};

/** Shapes that move single letters. Film credits tilts the whole block instead. */
export const LETTER_SHAPES = new Set(['arch', 'smile', 'circle', 'wave', 'uphill']);

/**
 * spots: the middle of each letter from the middle of the text, with its width and height (px).
 * Returns how far each letter moves and turns, and how big the whole thing becomes.
 */
export function shapeText(shape, amount, spots, em) {
  const bend = amount / 100;
  let width = em;
  for (const s of spots) width = Math.max(width, (Math.abs(s.x) + s.w / 2) * 2);
  const place = {
    arch({ x, y }) {
      const R = width / Math.max(0.03, bend * Math.PI);
      const r = Math.max(em * 0.3, R - y);
      return [r * Math.sin(x / R), R - r * Math.cos(x / R), x / R];
    },
    smile({ x, y }) {
      const R = width / Math.max(0.03, bend * Math.PI);
      const r = Math.max(em * 0.3, R + y);
      return [r * Math.sin(x / R), r * Math.cos(x / R) - R, -x / R];
    },
    circle({ x, y }) {
      const around = width + em * 0.7;
      const R = (around / (Math.PI * 2)) * (0.75 + bend * 0.5);
      const r = Math.max(em * 0.3, R - y);
      const turn = (x / around) * Math.PI * 2;
      return [r * Math.sin(turn), R - r * Math.cos(turn), turn];
    },
    wave({ x, y }) {
      const high = bend * em * 1.3;
      const k = (Math.PI * 2) / Math.max(width / 1.5, em * 4);
      return [x, y + high * Math.sin(k * x), Math.atan(high * k * Math.cos(k * x))];
    },
    uphill({ x, y }) {
      return [x, y - x * bend * 0.6, 0];
    },
  }[shape];
  const placed = spots.map(place);
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  placed.forEach(([x, y, turn], i) => {
    const { w, h } = spots[i];
    const halfW = (Math.abs(Math.cos(turn)) * w + Math.abs(Math.sin(turn)) * h) / 2;
    const halfH = (Math.abs(Math.sin(turn)) * w + Math.abs(Math.cos(turn)) * h) / 2;
    x0 = Math.min(x0, x - halfW);
    x1 = Math.max(x1, x + halfW);
    y0 = Math.min(y0, y - halfH);
    y1 = Math.max(y1, y + halfH);
  });
  const midX = (x0 + x1) / 2;
  const midY = (y0 + y1) / 2;
  return {
    width: x1 - x0,
    height: y1 - y0,
    letters: placed.map(([x, y, turn], i) => ({ x: x - midX - spots[i].x, y: y - midY - spots[i].y, rot: (turn * 180) / Math.PI })),
  };
}
