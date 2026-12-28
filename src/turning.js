// Turning a picture by hand. Dragging with the scroll wheel pressed turns the picture: the visuals
// listed in TURN_KEYS with their own turn, the others as a whole. A one-finger swipe sets how fast
// and which way every visual keeps turning.

/** Visuals with a turn of their own. x and y: what a sideways and an up/down drag change. */
export const TURN_KEYS = {
  orb: { turn: { x: 'uOrbTurnX', y: 'uOrbTurnY' }, spin: { x: 'uOrbSpinX', y: 'uOrbSpinY' } },
  illusions: { turn: { x: 'uIllusionsTurn' }, spin: { x: 'uIllusionsSpin' } },
};

/** Every other visual turns as a whole picture: Auto spin in Camera & Motion. */
const CAMERA_SPIN = { x: 'uViewSpin' };
const CAMERA_TURN = { x: 'uViewRotate' };

/** Turn slider -> the slider that keeps it turning. */
export const SPIN_OF_TURN = Object.fromEntries(
  Object.values(TURN_KEYS).flatMap(({ turn, spin }) => Object.keys(turn).map((axis) => [turn[axis], spin[axis]])),
);

export const turnKeys = (shaderId) => TURN_KEYS[shaderId]?.turn ?? CAMERA_TURN;
export const spinKeys = (shaderId) => TURN_KEYS[shaderId]?.spin ?? CAMERA_SPIN;

/**
 * Split a drag (pixels, y down) over the sliders. A flat picture can only turn one way or the
 * other, so there right and up are clockwise, left and down the other way.
 */
export function splitDrag(keys, dx, dy) {
  return keys.y ? [[keys.x, dx], [keys.y, -dy]] : [[keys.x, dx - dy]];
}

/** Radians a Turn slider moves for a drag of one screen height, so the picture keeps up with the hand. */
export function turnPerScreen(shaderId, zoom) {
  // The front of the ball is 0.72 across from its middle, seen from 2.4 / zoom away.
  if (shaderId === 'orb') return Math.min(1 / (0.345 * Math.max(zoom, 0.18)), Math.PI * 2);
  return Math.PI;
}

/**
 * Adds up how far things have turned by themselves. After a preset or Reset, whatever no longer
 * turns goes back to upright, so nothing is left over from the look before.
 */
export class TurnClock {
  constructor() {
    this.angles = {};
    this.goingBack = new Set();
  }

  goBack() {
    for (const key of Object.keys(this.angles)) if (this.angles[key]) this.goingBack.add(key);
  }

  /** speed: radians a second now. target: where that slider is heading. calm: go back gently. */
  step(key, dt, speed, target, calm) {
    const full = Math.PI * 2;
    let angle = ((this.angles[key] ?? 0) + dt * speed) % full;
    if (this.goingBack.has(key)) {
      if (Math.abs(target) > 1e-4) this.goingBack.delete(key);
      else {
        angle -= full * Math.round(angle / full); // the short way round
        angle *= Math.exp(-dt * (calm ? 0.8 : 4));
        if (Math.abs(angle) < 1e-3 && Math.abs(speed) < 1e-3) {
          angle = 0;
          this.goingBack.delete(key);
        }
      }
    }
    this.angles[key] = angle;
    return angle;
  }
}
