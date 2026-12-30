/**
 * The arrows on both sides of a slider: one click and the slider creeps that way, step by step, until
 * it reaches the end (or the handle, while Drift is on), and stays there. The same arrow again stops
 * it on the spot, the other one turns it around. It stops by itself when anything else moves the
 * slider: a hand, a preset, undo, a knob.
 *
 * It goes at the pace of Drift speed (src/rangeDrift.js), and like Drift it moves the slider itself.
 */
import { CALM_SWEEP_SECONDS } from './calmMode.js';
import { sweepSideSeconds } from './rangeDrift.js';

export class SliderCreeps {
  constructor() {
    this.creeps = new Map(); // by row of the menu: a layer can have a setting of the same name
  }

  get size() {
    return this.creeps.size;
  }

  /** Which way does this row go: -1, 1, or 0 when it stands still? */
  way(controller) {
    return this.creeps.get(controller)?.way ?? 0;
  }

  /** whole: only whole numbers (the main visual smooths them; a layer's sliders go in between). */
  start(controller, way, to, whole) {
    this.stop(controller);
    const value = controller.getValue();
    if ((to - value) * way <= 0) return;
    this.creeps.set(controller, { way, to, whole, pos: value, gave: value });
    showWay(controller, way);
  }

  stop(controller) {
    if (this.creeps.delete(controller)) showWay(controller, 0);
  }

  stopAll() {
    for (const controller of [...this.creeps.keys()]) this.stop(controller);
  }

  /** Move on. give(controller, value, done) puts the value where it belongs. */
  update(dt, speed, calm, give) {
    let side = sweepSideSeconds(speed);
    if (calm) side = Math.max(side, CALM_SWEEP_SECONDS);
    for (const [controller, creep] of [...this.creeps]) {
      if (controller.getValue() !== creep.gave || !controller.domElement.isConnected) {
        this.stop(controller);
        continue;
      }
      const step = ((controller._max - controller._min) * dt) / side;
      const done = Math.abs(creep.to - creep.pos) <= step;
      creep.pos = done ? creep.to : creep.pos + creep.way * step;
      creep.gave = creep.whole ? Math.round(creep.pos) : creep.pos;
      give(controller, creep.gave, done);
      if (done) this.stop(controller);
    }
  }
}

function showWay(controller, way) {
  for (const button of controller.domElement.querySelectorAll('.slider-arrow')) {
    const on = Number(button.dataset.way) === way;
    button.classList.toggle('is-on', on);
    button.setAttribute('aria-pressed', String(on));
  }
}

/** Put ◀ and ▶ beside the slider of this row. onPress(way): -1 or 1. */
export function addSliderArrows(controller, onPress) {
  const row = controller.domElement;
  const slider = row.querySelector('.slider');
  if (!slider || row.classList.contains('has-arrows')) return;
  row.classList.add('has-arrows');
  const button = (way) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'slider-arrow';
    el.dataset.way = way;
    el.textContent = way < 0 ? '◀' : '▶';
    el.setAttribute('aria-pressed', 'false');
    el.setAttribute('aria-label', `${controller._name}: slowly ${way < 0 ? 'down' : 'up'}`);
    el.dataset.help = `Click once: ${controller._name} moves slowly to the ${way < 0 ? 'left' : 'right'}, and stays where it ends up. Click again to stop it on the way. Drift speed sets how fast, and while Drift is on it stops at the handle.`;
    el.addEventListener('mousedown', (event) => event.preventDefault()); // the keys go on working
    el.addEventListener('click', () => onPress(way));
    return el;
  };
  slider.before(button(-1));
  slider.after(button(1));
}
