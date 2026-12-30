import { center } from './uniformSpecs.js';

// Turning a picture by hand. Dragging with the scroll wheel pressed turns the picture, and a one-finger
// swipe sets how fast and which way it keeps turning. What turns depends on what is on the screen:
//   things (Orb, Spiro Knot, Crystal 3D, Particles)  the thing itself, all the way round
//   places (Mirror Room, Block Hall, Crystal Cave)   you: a plain drag looks round, a swipe keeps looking round
//   any picture wrapped onto a 3D shape              that shape, or you when you are inside it
//   everything else                                  the flat picture

const THING = { turn: { x: 'uTurnX', y: 'uTurnY' }, spin: { x: 'uTurnSpinX', y: 'uTurnSpinY' } };
const PLACE = { turn: { x: 'uViewRotate' }, spin: { x: 'uLookSpin' }, swipeUp: 'pan', spinWay: -1 };

/**
 * turn and spin: what a sideways (x) and an up/down (y) drag or swipe change. turnWay and spinWay: -1 when
 * a higher number moves the picture against the hand. swipeUp: what an up/down swipe does when there is no
 * slider that keeps turning that way: 'pan' looks up, 'turn' moves the turn slider.
 */
export const TURN_KEYS = {
  orb: { turn: { x: 'uOrbTurnX', y: 'uOrbTurnY' }, spin: { x: 'uOrbSpinX', y: 'uOrbSpinY' } },
  illusions: { turn: { x: 'uIllusionsTurn' }, spin: { x: 'uIllusionsSpin' } },
  knot: THING,
  gem: THING,
  particles: THING,
  mirrors: PLACE,
  blocks: PLACE,
  cave: PLACE,
  tunnel: { turn: { x: 'uTunnelLookX', y: 'uTunnelLookY' }, turnWay: -1, spin: { x: 'uLookSpin' }, spinWay: -1, swipeUp: 'turn' },
};

/** Every other visual turns as a whole picture: Keep turning in Camera & Motion. */
const FLAT = { turn: { x: 'uViewRotate' }, spin: { x: 'uViewSpin' } };

/** Visuals you stand inside: their Pan sliders are the way you look, and they stop at straight up and down. */
export const PLACES = new Set(['mirrors', 'blocks', 'cave']);
export const LOOK_UP_MOST = 1.3;
/** Visuals that turn or look round with a tilted phone, instead of sliding over the screen. */
export const TILTS_IN_3D = new Set(['orb', 'knot', 'gem', 'particles', ...PLACES]);

const SHAPE_TURN = { x: 'uFx3dTurnX', y: 'uFx3dTurnY' };
/** The picture wrapped onto a shape (uFx3dShape): 3 tunnel, 4 floor and ceiling, 8 room are around you. */
function shapeKeys(shape, own) {
  const around = shape === 3 || shape === 4 || shape === 8;
  // In the tunnel and over the floor, Shape motion is how fast you fly: a swipe leaves that alone.
  if (shape === 3 || shape === 4) return { turn: SHAPE_TURN, turnWay: -1, spin: own.spin, spinWay: own.spinWay, swipeUp: own.swipeUp };
  return { turn: SHAPE_TURN, turnWay: around ? -1 : 1, spin: { x: 'uFx3dTravel' }, spinWay: around ? 1 : -1, swipeUp: 'turn' };
}

/** What a hand turns right now. state: the menu's values. */
export function turning(state) {
  const own = TURN_KEYS[state.shader] ?? FLAT;
  const shape = Math.round(state.uFx3dShape ?? 0);
  return shape > 0 ? shapeKeys(shape, own) : own;
}

/** Turn slider -> the slider that keeps it turning. uLook has no slider: it is how far a place has gone round. */
export const SPIN_OF_TURN = {
  uOrbTurnX: 'uOrbSpinX',
  uOrbTurnY: 'uOrbSpinY',
  uIllusionsTurn: 'uIllusionsSpin',
  uTurnX: 'uTurnSpinX',
  uTurnY: 'uTurnSpinY',
  uTunnelLookX: 'uLookSpin',
  uLook: 'uLookSpin',
};

const extra = (specs) => Object.fromEntries(Object.entries(specs).map(([key, spec]) => [key, { ...spec, extra: true }]));

/** The sliders of a thing that can be turned in 3D. Its shader uses TURN_GLSL, or its simulation reads them. */
export const THING_TURNS = extra({
  uTurnX: {
    ...center(50, -3.1416, 3.1416), label: 'Turn left / right',
    help: 'Turns it around in 3D, so you see it from every side. 50 is the front, 0 and 100 are the back. With the mouse: press the scroll wheel and drag, or hold Shift and drag.',
  },
  uTurnY: {
    ...center(50, -3.1416, 3.1416), label: 'Turn up / down',
    help: 'Rolls it toward you or away in 3D, to look at it from above or below. 50 is the front. With the mouse: press the scroll wheel and drag, or hold Shift and drag.',
  },
  uTurnSpinX: {
    ...center(50, -1, 1), label: 'Keep turning sideways',
    help: 'Keeps it turning left or right in 3D. 50 is still, further from 50 is faster. On a phone, swipe sideways with one finger.',
  },
  uTurnSpinY: {
    ...center(50, -1, 1), label: 'Keep turning up / down',
    help: 'Keeps it rolling up or down in 3D. 50 is still, further from 50 is faster. On a phone, swipe up or down with one finger.',
  },
});

/** The slider of a place you stand in. */
export const PLACE_TURNS = extra({
  uLookSpin: {
    ...center(50, -0.5, 0.5), label: 'Keep looking round',
    help: 'Slowly turns you all the way round, 360 degrees. 50 is still, right looks to the right, left the other way. On a phone, swipe sideways with one finger. Drag to look anywhere yourself.',
  },
});

/** From a direction on the screen (x right, y up, z away from you) to the same one seen by the turned thing, and back. */
export const turnGlsl = (x, y) => /* glsl */ `
    // "highp" keeps these two out of the compiled-out defaults (canFix in src/Visualizer.js): they also
    // hold how far it has turned by itself, so they move while the slider is at 50.
    uniform highp float ${x};
    uniform highp float ${y};
    vec3 turnedView(vec3 v) {
      float c = cos(${y}), s = sin(${y});
      v = vec3(v.x, c * v.y + s * v.z, c * v.z - s * v.y);
      c = cos(${x});
      s = sin(${x});
      return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x);
    }
    vec3 fromTurned(vec3 v) {
      float c = cos(${x}), s = sin(${x});
      v = vec3(c * v.x - s * v.z, v.y, c * v.z + s * v.x);
      c = cos(${y});
      s = sin(${y});
      return vec3(v.x, c * v.y - s * v.z, c * v.z + s * v.y);
    }
`;

/**
 * The same turn as a matrix (THREE.Matrix4), for what is worked out before the shader runs.
 * away: 1 when z points away from the viewer there, -1 when it points at the viewer.
 */
export function turnMatrix(out, spare, x, y, away) {
  return out.makeRotationX(y * away).multiply(spare.makeRotationY(-x * away));
}

/**
 * Split a drag (pixels, y down) over the sliders. A flat picture can only turn one way or the
 * other, so there right and up are clockwise, left and down the other way.
 */
export function splitDrag(keys, dx, dy) {
  return keys.y ? [[keys.x, dx], [keys.y, -dy]] : [[keys.x, dx - dy]];
}

/** Radians a Turn slider moves for a drag of one screen height, so the picture keeps up with the hand. */
export function turnPerScreen(state, zoom) {
  const shaderId = state.shader;
  if (state.uFx3dShape > 0) return 2.3;
  if (shaderId === 'tunnel') return 0.85 / Math.max(zoom, 0.22);
  if (TURN_KEYS[shaderId] === THING) return Math.min(1 / (0.5 * Math.max(zoom, 0.18)), Math.PI * 2);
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
