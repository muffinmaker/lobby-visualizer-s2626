import { groupVisualList } from './shaders/index.js';

/**
 * The visual's name in the toolbar and phone bar. It works like the choice rows in the menu:
 * click the name for the next visual, or press ↕ at its right end to pick one from the list.
 */
const HINT = 'Click: next visual · ↕: pick from the list';

/**
 * @param {object} opts
 * @param {Record<string, string>} opts.choices visual name -> id, in list order
 * @param {() => string} opts.getId the visual on screen now
 * @param {() => void} opts.onNext
 * @param {(id: string) => void} opts.onPick
 */
export function createVisualPicker({ choices = {}, getId, onNext, onPick }) {
  const element = document.createElement('span');
  element.className = 'transport-group-label transport-shader-label visual-picker';

  const name = document.createElement('button');
  name.type = 'button';
  name.className = 'visual-picker-name';
  name.addEventListener('click', () => onNext?.());

  // A real select sits invisibly over the ↕, so the list is the system's own (also on phones).
  const select = document.createElement('select');
  select.className = 'visual-picker-list';
  select.setAttribute('aria-label', 'Pick a visual from the list');
  select.title = 'Pick a visual from the list';
  for (const [label, id] of Object.entries(choices)) select.add(new Option(label, id));
  groupVisualList(select);
  select.addEventListener('change', () => {
    onPick?.(select.value);
    // Give the keys back to the picture; a focused list would swallow letters and arrows.
    select.blur();
  });
  // Keys pressed while the list has focus belong to the list, not to the shortcuts.
  select.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation();
  });

  element.append(name, select);

  function setLabel(text) {
    name.textContent = text;
    name.title = `${text}. ${HINT}`;
    name.setAttribute('aria-label', `${text}. ${HINT}`);
    const id = getId?.();
    if (id) select.value = id;
  }

  return { element, name, select, setLabel };
}
