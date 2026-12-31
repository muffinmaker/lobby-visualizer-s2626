/**
 * Painting with sounds: a row of colors at the bottom of the menu that stays in sight while the menu
 * scrolls. Each color is a sound. Click one, then click settings: they take that color, and that sound
 * moves them (linkMoves in src/MusicMode.js). The sliders themselves stay where they are.
 *
 * The same color again, or the eraser, takes the paint off. Esc, or the color itself, puts the brush down.
 */
import { SOUNDS } from './MusicMode.js';
import { ICONS } from './menuIcons.js';

const ERASER = 'erase';
/** Clicks on these keep their own job while someone holds a brush: they only show more of the menu. */
const KEEPS_ITS_JOB = '.color-unfold';

/** A brush in the color you hold, with the tip where you click. */
const cursorFor = (color) => `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M2 22c0-5 2-8 6-8l2 2c0 4-3 6-8 6z" fill="${color}" stroke="#000"/><path d="M9 13 20 2l2 2-11 11z" fill="#fff" stroke="#000"/></svg>`,
)}") 2 22, crosshair`;

/**
 * music: the MusicMode. keysOf(row element): { keys, name } of a setting that can be painted, { name } of a
 * look setting that can't, or null for the rest of the menu. rowsOf(key): the menu rows that show a setting.
 * onPaint(before, name, sound): someone painted. onListen(): Listen was pressed.
 */
export function createSoundPaint({ menu, music, keysOf, rowsOf, nameOf, onPaint, onListen }) {
  let held = null;
  let said = '';

  const bar = document.createElement('div');
  bar.className = 'paint-bar';
  const note = document.createElement('p');
  note.className = 'paint-note';
  note.setAttribute('role', 'status');
  const pots = document.createElement('div');
  pots.className = 'paint-pots';
  bar.append(note, pots);

  const addButton = (className, word, help, press) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.help = help;
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = `<span class="paint-spot"></span><span class="paint-word">${word}</span>`;
    button.addEventListener('mousedown', (event) => event.preventDefault()); // the keys go on working
    button.addEventListener('click', press);
    pots.append(button);
    return button;
  };

  const listen = addButton('paint-listen', 'Listen', 'Listen to music, on or off: the same switch as in Music & Sound. Painted settings only move while it is on.', () => onListen());
  listen.firstChild.innerHTML = ICONS.listen;
  const buttons = new Map();
  for (const { id, name, color, what } of SOUNDS) {
    const button = addButton('paint-pot', name, `${name}: ${what}. Click this color, then click the settings that this sound should move. The spot fills up when the sound is heard.`, () => hold(id));
    button.style.setProperty('--paint', color);
    buttons.set(id, button);
  }
  const eraser = addButton('paint-pot paint-eraser', 'Erase', 'Takes the paint off the settings you click, so the music no longer moves them.', () => hold(ERASER));
  eraser.firstChild.innerHTML = ICONS.eraser;
  buttons.set(ERASER, eraser);

  const soundOf = (id) => SOUNDS.find((sound) => sound.id === id);

  function showNote() {
    const names = Object.entries(music.assignments).filter(([, sound]) => sound === held).map(([key]) => nameOf(key)).filter(Boolean);
    let text = said;
    if (!text && held === ERASER) text = 'Click a painted setting to clean it. Click Erase again to stop.';
    else if (!text && held) {
      text = names.length
        ? `${soundOf(held).name} moves ${names.join(', ')}. Click ${soundOf(held).name} again to stop.`
        : `Click the settings that ${soundOf(held).name} should move.`;
    }
    if (held && held !== ERASER && names.length && !music.enabled) text += ' Press Listen to see it.';
    if (note.textContent !== text) note.textContent = text;
    note.hidden = !text;
  }

  function hold(id) {
    held = held === id ? null : id;
    said = '';
    for (const [each, button] of buttons) button.setAttribute('aria-pressed', String(each === held));
    menu.classList.toggle('is-painting', Boolean(held));
    if (held) menu.style.setProperty('--brush', cursorFor(soundOf(held)?.color ?? '#fff'));
    showNote();
  }

  /** Show on a row which sound moves it. Rows are made again with every visual. */
  function mark(row, key) {
    const sound = soundOf(music.assignments[key]);
    row.classList.toggle('is-painted', Boolean(sound));
    if (sound) {
      row.style.setProperty('--paint', sound.color);
      row.dataset.sound = sound.name;
    } else delete row.dataset.sound;
  }

  function refresh(keys) {
    for (const key of keys) for (const row of rowsOf(key)) mark(row, key);
    showNote();
  }

  /** Paint the setting of this row with the color someone holds. false: this row has nothing to paint. */
  function paint(row) {
    const found = held && keysOf(row);
    if (!found) return false;
    if (!found.keys) {
      said = `${found.name} can't be painted: it is a choice, with nothing in between.`;
      showNote();
      return true;
    }
    said = '';
    const before = { ...music.assignments };
    const clean = held === ERASER || found.keys.every((key) => before[key] === held);
    if (clean && !found.keys.some((key) => key in before)) return true;
    for (const key of found.keys) music.setAssignment(key, clean ? null : held);
    refresh(found.keys);
    onPaint(before, found.name, clean ? null : soundOf(held).name);
    return true;
  }

  // With a brush in hand a click paints and does nothing else: the slider under it must not jump.
  const rowAt = (event) => {
    if (!held || !(event.target instanceof Element) || event.target.closest(KEEPS_ITS_JOB)) return null;
    const row = event.target.closest('.controller');
    return row && keysOf(row) ? row : null;
  };
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'dblclick', 'wheel']) {
    menu.addEventListener(type, (event) => {
      if (!rowAt(event)) return;
      event.stopPropagation();
      if (type === 'mousedown') event.preventDefault(); // no focus in the number box. A finger may still scroll.
    }, { capture: true, passive: type !== 'mousedown' });
  }
  menu.addEventListener('click', (event) => {
    const row = rowAt(event);
    if (!row) return;
    event.preventDefault();
    event.stopPropagation();
    paint(row);
  }, true);

  const shown = new Map();
  showNote();
  return {
    el: bar,
    mark,
    refresh,
    paint,
    get held() { return held; },
    putDown() { if (held) hold(held); },
    /** How loud each sound is now. The spots fill up, and painted names light up with their sound. */
    showLevels() {
      const on = music.enabled;
      if (listen.getAttribute('aria-pressed') !== String(on)) {
        listen.setAttribute('aria-pressed', String(on));
        showNote();
      }
      const levels = music.hasLinks ? music.heard : music.smoothed;
      for (const { id } of SOUNDS) {
        const level = on ? Math.round(Math.max(0, Math.min(1, levels[id] ?? 0)) * 20) / 20 : 0;
        if (shown.get(id) === level) continue;
        shown.set(id, level);
        buttons.get(id).style.setProperty('--level', level);
      }
      const bpm = on && music.bpm > 0 ? String(Math.round(music.bpm)) : 'BPM';
      const word = buttons.get('bpm').lastChild;
      if (word.textContent !== bpm) word.textContent = bpm;
    },
  };
}
