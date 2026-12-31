// Keeps the long sections of the menu short (Look & Colors, Movement, Effects, Text & Logo):
//
// - A row that waits for another setting (src/idleRows.js) is folded away, and comes back by itself when that
//   setting is on. A section in which every row waits, such as Snow settings, is folded away whole.
//   "Show 8 more settings" at the end of a section shows them all, dimmed. Remembered in this browser.
// - A closed section says in a few words what is inside, and has a dot while something in it is on.
// - What every section has (Auto, Smooth changes, Change speed) comes last, after its own settings.
//
// Nothing is removed: search, MIDI knobs and the menu in columns (N) unfold what they need.

import { markIdle } from './idleRows.js';
import { keep, recallSwitch } from './store.js';

const SHOW_KEY = 'lobby-waiting-rows';

/** What is inside, in the words of the rows. Shown while the section is closed. */
const HINTS = {
  'Overall Look': 'speed, brightness, seed',
  Colors: 'palette, hue, background',
  'Camera & Motion': 'zoom, turn, sway, clicks',
  'Grow & change': 'a life, from seed to old age',
  'Endless zoom': 'sink into the picture for ever',
  'Drift Timing (slow change)': 'how Auto moves sliders',
  'Mirroring & Pattern': 'mirror, kaleidoscope, repeat',
  '3D Effects': 'globe, blocks, cloth, tilt',
  'Post Effects': 'glow, grain, pixels, glitch',
  'Weather & Sparkle': 'snow, rain, confetti, lights',
  'Retro & TV': 'old TV, video tape, old film',
  'Surface & Texture': 'shine, stone, leather, wood',
  'Text Overlay': 'your words, font, animation',
  'Logo Overlay': 'your image, or a logo pack',
};

export function createMenuFolding({ groups, isInUse, getState, showsAll }) {
  let shown = recallSwitch(SHOW_KEY);
  let due = false;
  const buttons = new Map(); // section → its "Show … more" row
  const sections = () => groups().flatMap((group) => group.folders);

  function addButton(section) {
    const row = section.add({ waiting: () => { show(!shown); } }, 'waiting');
    row.domElement.classList.add('waiting-button');
    row.domElement.dataset.help = 'These settings do nothing until another one here is on. Then they appear by themselves.';
    row.domElement.dataset.knob = 'off';
    buttons.set(section, row);
    return row;
  }

  /** Put the rows every section has at its end. Safe to repeat: rows of a new visual may have come in after them. */
  function arrange() {
    for (const section of sections()) {
      const last = section.controllers.filter((each) => each.domElement.classList.contains('section-tool'));
      const button = buttons.get(section) ?? addButton(section);
      section.$children.append(button.domElement, ...last.map((each) => each.domElement));
      const { $title } = section;
      if (HINTS[section._title] && !$title.querySelector('.section-hint')) {
        const hint = document.createElement('small');
        hint.className = 'section-hint';
        hint.textContent = HINTS[section._title];
        $title.append(hint);
      }
    }
    refresh();
  }

  /** Fold the rows of one section, and of the sections in it. Returns how many rows wait. */
  function fold(folder, state, hide) {
    let waiting = 0;
    for (const controller of folder.controllers) {
      const el = controller.domElement;
      if (el.classList.contains('waiting-button') || el.classList.contains('section-tool')) continue;
      markIdle(controller, state);
      const idle = el.classList.contains('is-idle');
      el.classList.toggle('is-folded', idle && hide);
      if (idle && !el.classList.contains('color-part')) waiting += 1;
    }
    for (const inner of folder.folders) {
      const own = fold(inner, state, hide);
      const rows = inner.controllersRecursive().filter((each) => !each.domElement.matches('.color-part, .waiting-button, .section-tool'));
      inner.domElement.classList.toggle('is-folded', hide && rows.length > 0 && own === rows.length);
      waiting += own;
    }
    return waiting;
  }

  const inUse = (folder) => folder.controllersRecursive().some((each) => !each.domElement.classList.contains('is-idle') && isInUse(each));

  function dot($title, on) {
    let mark = $title.querySelector('.section-on');
    if (!on) {
      mark?.remove();
      return;
    }
    if (mark) return;
    mark = document.createElement('span');
    mark.className = 'section-on';
    mark.setAttribute('role', 'img');
    mark.setAttribute('aria-label', 'in use');
    mark.title = 'Something in here is on';
    $title.firstChild.after(mark);
  }

  function refresh() {
    due = false;
    const state = getState();
    const hide = !shown && !showsAll();
    for (const group of groups()) {
      let any = false;
      for (const section of group.folders) {
        const waiting = fold(section, state, hide);
        const button = buttons.get(section);
        button?.domElement.classList.toggle('is-folded', !waiting || showsAll());
        button?.name(shown ? 'Show fewer settings' : `Show ${waiting} more setting${waiting === 1 ? '' : 's'}`);
        const on = inUse(section);
        dot(section.$title, on);
        for (const inner of section.folders) dot(inner.$title, inUse(inner));
        any ||= on;
      }
      dot(group.$title, any);
    }
  }

  function show(on, { remember = true } = {}) {
    shown = on;
    if (remember) keep(SHOW_KEY, on);
    refresh();
  }

  return {
    arrange,
    refresh,
    show,
    /** Once, after everything that is changing right now. */
    later() {
      if (due) return;
      due = true;
      queueMicrotask(refresh);
    },
    /** Someone goes to this row or section: make sure it can be seen. */
    reveal(...elements) {
      if (elements.some((el) => el?.closest('.is-folded'))) show(true, { remember: false });
    },
  };
}
