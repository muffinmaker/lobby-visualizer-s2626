/**
 * Instrument mode: play the visualizer like a keyboard instrument.
 * While it is on, the number and letter keys each jump straight to a preset of the
 * current visual, and send a ripple out from a spot that matches where the key sits
 * on the keyboard. I (or Esc) turns it off again.
 *
 * Keys that still do their normal job while it is on: Space, the arrows, / (key list),
 * ? (tutorial), [ ] and Esc. Every letter and number belongs to the instrument.
 */

const ROWS = ['1234567890', 'QWERTYUOP', 'ASDFGHJKL', 'ZXCVBNM'];
export const INSTRUMENT_TOGGLE_CODE = 'KeyI';

// One slot per key, in order, with a spot on the screen (0–1, y up) for its ripple.
const SLOTS = ROWS.flatMap((row, r) =>
  [...row].map((ch, i) => ({
    code: /\d/.test(ch) ? `Digit${ch}` : `Key${ch}`,
    label: ch,
    x: (i + 0.6 + r * 0.35) / (row.length + 1.2),
    y: 0.82 - r * 0.21,
  })),
);
const SLOT_BY_CODE = new Map(SLOTS.map((slot, index) => [slot.code, { ...slot, index }]));

function isTyping(target) {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

function ensureStyle() {
  if (document.getElementById('instrument-style')) return;
  const style = document.createElement('style');
  style.id = 'instrument-style';
  style.textContent = `
    #instrument-badge {
      position: fixed;
      left: 50%;
      bottom: 1rem;
      z-index: 35;
      transform: translateX(-50%);
      padding: 0.45rem 0.9rem;
      border: 1px solid rgba(255, 255, 255, 0.25);
      border-radius: 999px;
      background: rgba(14, 14, 22, 0.78);
      color: rgba(255, 255, 255, 0.92);
      font: 600 0.85rem/1.2 system-ui, sans-serif;
      letter-spacing: 0.02em;
      pointer-events: none;
      transition: border-color 0.25s, box-shadow 0.25s;
    }
    #instrument-badge.hidden { display: none; }
    #instrument-badge.is-hit {
      border-color: rgba(255, 255, 255, 0.85);
      box-shadow: 0 0 1.2rem rgba(255, 255, 255, 0.35);
      transition: none;
    }
    #instrument-badge kbd {
      padding: 0 0.35rem;
      border-radius: 0.25rem;
      background: rgba(255, 255, 255, 0.18);
      font: inherit;
    }
  `;
  document.head.append(style);
}

/**
 * @param {object} opts
 * @param {() => string[]} opts.getPresetNames presets of the visual on screen now
 * @param {(name: string) => void} opts.playPreset switch to that preset straight away
 * @param {(x: number, y: number) => void} [opts.onRipple]
 * @param {(message: string) => void} [opts.onToast]
 * @param {(on: boolean) => void} [opts.onChange]
 */
export function createInstrumentMode({ getPresetNames, playPreset, onRipple, onToast, onChange }) {
  ensureStyle();
  const badge = document.createElement('div');
  badge.id = 'instrument-badge';
  badge.className = 'hidden';
  badge.setAttribute('aria-live', 'polite');
  document.body.append(badge);

  let on = false;
  let hitTimer = 0;

  function showIdleBadge() {
    badge.innerHTML = 'Instrument mode · press letters and numbers · <kbd>I</kbd> or <kbd>Esc</kbd> to stop';
  }

  function setOn(next) {
    on = Boolean(next);
    badge.classList.toggle('hidden', !on);
    if (on) showIdleBadge();
    onToast?.(on ? 'Instrument mode on: keys play presets' : 'Instrument mode off');
    onChange?.(on);
  }

  /** Which preset each key plays right now. Keys past the last preset wrap around to the start. */
  function keyMap() {
    const names = getPresetNames() ?? [];
    if (!names.length) return [];
    return SLOTS.map((slot, i) => ({ key: slot.label, preset: names[i % names.length] }));
  }

  function play(slot) {
    const names = getPresetNames() ?? [];
    if (!names.length) return;
    const name = names[slot.index % names.length];
    playPreset(name);
    onRipple?.(slot.x, slot.y);
    badge.textContent = `${slot.label} · ${name}`;
    badge.classList.add('is-hit');
    clearTimeout(hitTimer);
    hitTimer = setTimeout(() => badge.classList.remove('is-hit'), 120);
  }

  /** Returns true when the key was used here, so the normal shortcuts don't also run. */
  function handleKey(event) {
    if (isTyping(event.target)) return false;
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    if (event.code === INSTRUMENT_TOGGLE_CODE) {
      if (!event.repeat) setOn(!on);
      event.preventDefault();
      return true;
    }
    if (!on) return false;
    if (event.code === 'Escape') {
      setOn(false);
      return true;
    }
    const slot = SLOT_BY_CODE.get(event.code);
    if (!slot) return false;
    event.preventDefault();
    if (!event.repeat) play(slot);
    return true;
  }

  return {
    handleKey,
    toggle: () => setOn(!on),
    setOn,
    keyMap,
    get on() {
      return on;
    },
  };
}
