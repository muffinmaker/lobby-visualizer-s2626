/**
 * "Find a setting" at the top of the menu. Type part of a name (snow, zoom, neon…) and pick a
 * result: a visual or preset opens, a setting's section unfolds and its row lights up.
 */
const MOST = 8;
const LIT_MS = 2400;

const plain = (text) => String(text ?? '').toLowerCase();

/** Lower is better; null is no match. Every typed word must be found somewhere. */
function rank(words, name, place, help) {
  const title = plain(name);
  const around = `${title} ${plain(place)}`;
  const all = `${around} ${plain(help)}`;
  if (!words.every((word) => all.includes(word))) return null;
  if (title.startsWith(words[0])) return title === words.join(' ') ? 0 : 1;
  if (words.every((word) => title.includes(word))) return 2;
  return words.every((word) => around.includes(word)) ? 3 : 4;
}

/**
 * @param {object} opts
 * @param {() => {name: string, place: string, help?: string, open: () => void}[]} opts.getItems
 */
export function createMenuSearch({ getItems }) {
  const el = document.createElement('div');
  el.className = 'menu-search';
  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = 'Find a setting, visual or preset…';
  input.setAttribute('aria-label', 'Find a setting, visual or preset');
  input.autocomplete = 'off';
  input.spellcheck = false;
  const list = document.createElement('div');
  list.className = 'menu-search-results';
  list.setAttribute('aria-live', 'polite');
  el.append(input, list);

  let items = [];
  let picked = 0;

  function mark(index) {
    const rows = [...list.querySelectorAll('button')];
    if (!rows.length) return;
    picked = (index + rows.length) % rows.length;
    rows.forEach((row, i) => row.classList.toggle('is-picked', i === picked));
    rows[picked].scrollIntoView({ block: 'nearest' });
  }

  function clear() {
    input.value = '';
    list.replaceChildren();
  }

  function show() {
    const words = plain(input.value).split(/\s+/).filter(Boolean);
    list.replaceChildren();
    if (!words.length) return;
    const found = items
      .map((item, index) => ({ item, index, at: rank(words, item.name, item.place, item.help) }))
      .filter(({ at }) => at !== null)
      .sort((a, b) => a.at - b.at || a.index - b.index)
      .slice(0, MOST);
    if (!found.length) {
      const none = document.createElement('p');
      none.textContent = 'Nothing found. Try a shorter word, such as glow, zoom or snow.';
      list.append(none);
      return;
    }
    for (const { item } of found) {
      const row = document.createElement('button');
      row.type = 'button';
      const name = document.createElement('strong');
      name.textContent = item.name;
      const place = document.createElement('span');
      place.textContent = item.place;
      row.append(name, place);
      row.addEventListener('click', () => {
        clear();
        input.blur();
        item.open();
      });
      list.append(row);
    }
    mark(0);
  }

  // The list of settings changes with the visual, so it is read when someone starts to search.
  input.addEventListener('focus', () => { items = getItems(); });
  input.addEventListener('input', show);
  input.addEventListener('keydown', (event) => {
    // What is typed here belongs to the search, not to the shortcuts.
    event.stopPropagation();
    if (event.key === 'ArrowDown') mark(picked + 1);
    else if (event.key === 'ArrowUp') mark(picked - 1);
    else if (event.key === 'Enter') list.querySelectorAll('button')[picked]?.click();
    else if (event.key === 'Escape') {
      clear();
      input.blur();
    } else return;
    event.preventDefault();
  });

  return { el, input };
}

/** Light up a row (or a section header) for a moment, so the eye finds it. */
export function lightUp(el) {
  el.classList.remove('search-hit');
  void el.offsetWidth;
  el.classList.add('search-hit');
  window.setTimeout(() => el.classList.remove('search-hit'), LIT_MS);
}
