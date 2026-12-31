// Colors that are three settings underneath (red, green, blue) show as one row with a color picker.
// The three sliders are still there for drift and MIDI: the ▸ in front of the row unfolds them.

import { markIdle } from './idleRows.js';

const ROWS = [
  { name: 'Background', keys: ['uBgRed', 'uBgGreen', 'uBgBlue'], help: 'The color behind everything, where nothing is drawn.' },
  { name: 'Square color', keys: ['uRed', 'uGreen', 'uBlue'], help: 'The color of the shapes in Spirograph. The palette is mixed into it.' },
  { name: 'Tint', keys: ['uTintRed', 'uTintGreen', 'uTintBlue'], help: 'Pulls all the colors a little towards this one.' },
  ...[1, 2, 3].map((n) => ({
    name: `Stop ${n}`,
    keys: ['R', 'G', 'B'].map((part) => `uPal${n - 1}${part}`),
    help: 'One of the three colors of your own palette. It shows when Colors (palette) is on Custom.',
  })),
  // Weather & Sparkle: one for all effects, and one for each.
  ...['uWx', 'uSnow', 'uRain', 'uConf', 'uTwinkle', 'uLights', 'uLeak', 'uBolt'].map((prefix) => ({
    name: 'My color',
    keys: ['R', 'G', 'B'].map((part) => `${prefix}Mine${part}`),
    help: 'Any color you like. It shows when the color choice above is on My color.',
  })),
];

const toHex = (parts) => `#${parts.map((part) => Math.round(Math.min(255, Math.max(0, part ?? 0))).toString(16).padStart(2, '0')).join('')}`;
const toParts = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** Give every complete red, green, blue trio in the folder one color row. Returns the new rows. */
export function addColorRows({ folder, state, sliders, onPick }) {
  const added = [];
  for (const { name, keys, help } of ROWS) {
    const parts = keys.map((key) => sliders.get(key));
    if (parts.some((part) => part?.parent !== folder) || parts[0].domElement.classList.contains('color-part')) continue;
    const picked = {
      get color() { return toHex(keys.map((key) => state[key])); },
      set color(hex) { onPick(Object.fromEntries(toParts(hex).map((value, i) => [keys[i], value])), name); },
    };
    const row = folder.addColor(picked, 'color').name(name);
    row.domElement.dataset.help = `${help} Click the color to choose one. ▸ shows its red, green and blue.`;
    row.domElement.classList.add('color-row');
    row.colorKeys = keys;
    row.idleKey = keys[0]; // it waits for what its colors wait for (src/idleRows.js)

    const unfold = document.createElement('button');
    unfold.type = 'button';
    unfold.className = 'color-unfold';
    unfold.setAttribute('aria-label', `Red, green and blue of ${name}`);
    const setOpen = (open) => {
      unfold.textContent = open ? '▾' : '▸';
      unfold.setAttribute('aria-expanded', String(open));
      for (const part of parts) part.domElement.classList.toggle('is-hidden', !open);
    };
    unfold.addEventListener('click', () => setOpen(unfold.textContent === '▸'));
    row.$widget.prepend(unfold);

    // Whatever moves one of the three (a preset, drift, a MIDI knob) also repaints the color.
    row.repaint = () => {
      row.updateDisplay();
      markIdle(row, state);
    };
    for (const part of parts) {
      part.domElement.classList.add('color-part');
      const redraw = part.updateDisplay.bind(part);
      part.updateDisplay = () => {
        row.repaint();
        return redraw();
      };
    }
    parts[0].domElement.before(row.domElement);
    parts[0].domElement.after(parts[1].domElement, parts[2].domElement);
    setOpen(false);
    row.repaint();
    added.push(row);
  }
  return added;
}
