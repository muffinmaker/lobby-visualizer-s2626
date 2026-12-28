/**
 * The history in the HUD: your latest changes under the fps line, such as "Bloom 40 → 65". H shows
 * and hides it (src/main.js). Only what a person does is listed; drift, music and shows are not.
 */
import { Controller } from 'lil-gui';

const SHOWN = 8;
/** Moves of the same slider closer together than this are one line. */
const SAME_MOVE_MS = 1500;

/** Tell listen(controller, before) about every value a control is given, with the value it had. */
export function watchControls(listen) {
  const setValue = Controller.prototype.setValue;
  Controller.prototype.setValue = function setAndTell(value) {
    const before = this.getValue();
    setValue.call(this, value);
    if (this.getValue() !== before) listen(this, before);
    return this;
  };
}

function text(controller, value) {
  const choice = controller._values?.indexOf(value) ?? -1;
  if (choice >= 0) return controller._names[choice];
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  return typeof value === 'number' ? String(Math.round(value * 10) / 10) : String(value);
}

export function createHudHistory() {
  const el = document.createElement('ol');
  el.id = 'hud-history';
  el.hidden = true;
  document.body.append(el);
  let entries = []; // newest first

  function render() {
    if (el.hidden) return;
    const rows = entries.map(({ name, change }) => {
      const row = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = name;
      row.append(label, change ? ` ${change}` : '');
      return row;
    });
    if (!rows.length) {
      const row = document.createElement('li');
      row.textContent = 'Your changes will be listed here';
      rows.push(row);
    }
    el.replaceChildren(...rows);
  }

  function push(entry) {
    entries = [entry, ...entries].slice(0, SHOWN);
    render();
  }

  return {
    el,
    get shown() {
      return !el.hidden;
    },
    setShown(shown) {
      el.hidden = !shown;
      render();
    },
    /** A control got a new value. */
    addChange(controller, before) {
      const now = window.performance.now();
      const to = text(controller, controller.getValue());
      // A drag can move two sliders by turns (left/right and up/down), so look further than the newest line.
      const same = entries.find((entry) => entry.controller === controller && now - entry.at < SAME_MOVE_MS);
      if (same) {
        same.at = now;
        same.change = `${same.from} → ${to}`;
        if (same.from === to) entries = entries.filter((entry) => entry !== same);
        render();
        return;
      }
      const from = text(controller, before);
      if (from !== to) push({ controller, from, at: now, name: controller._name, change: `${from} → ${to}` });
    },
    /** Something bigger: another preset or visual, a reset, an undo. */
    addNote(name, change = '') {
      push({ name, change });
    },
  };
}
