/**
 * "Find a setting" at the top of the menu. Type part of a name (snow, zoom, neon…) and pick a
 * result: a visual or preset opens, a setting's section unfolds and its row lights up.
 */
const MOST = 8;
const LIT_MS = 2400;

const plain = (text) => String(text ?? '').toLowerCase();

/** What people type, and the word the menu uses for it. */
const SAME = {
  colour: 'color', colours: 'color', grey: 'whiteness', gray: 'whiteness', space: 'galaxy', universe: 'galaxy',
  alive: 'grow', evolve: 'grow', plant: 'grow', aging: 'grow', variation: 'seed', variations: 'seed', variant: 'seed', another: 'seed', surprise: 'random',
  shuffle: 'random', flicker: 'flash', strobe: 'flash', blinking: 'flash', quiet: 'calm', relax: 'calm', slower: 'speed', faster: 'speed', slow: 'speed', fast: 'speed',
  volume: 'loudness', noise: 'sound', voice: 'voices', talk: 'voices', brighter: 'brightness', darker: 'brightness', dark: 'brightness', dim: 'brightness',
  bigger: 'zoom', smaller: 'zoom', closer: 'zoom', rotate: 'turn', share: 'link', url: 'link', sharp: 'quality', blurry: 'quality', lag: 'quality', fps: 'quality',
  solar: 'garden', solarpunk: 'garden', nature: 'garden', eco: 'garden', skyscraper: 'city', skyline: 'city', dubai: 'city', 'sci-fi': 'city', scifi: 'city',
  gears: 'clockwork', gear: 'clockwork', cogs: 'clockwork', underwater: 'jellyfish', infinite: 'endless', infinity: 'endless', forever: 'endless',
  ghost: 'echo', delay: 'echo', feedback: 'echo', tempo: 'beat', gif: 'clip', film: 'clip', creep: 'drift', range: 'drift', fader: 'layer',
  winter: 'snow', storm: 'rain', party: 'confetti', name: 'text', words: 'text', title: 'text', picture: 'image',
};

/** One typed word → everything that counts as finding it: itself, one instead of many (galaxies → galaxy), and the menu's own word. */
function waysToSay(word) {
  const one = word.length > 3 && word.endsWith('ies') ? `${word.slice(0, -3)}y` : word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word;
  return [...new Set([word, one, SAME[word] ?? word])];
}

/** Lower is better; null is no match. Every typed word must be found somewhere. */
function rank(typed, name, place, help) {
  const title = plain(name);
  const around = `${title} ${plain(place)}`;
  const all = `${around} ${plain(help)}`;
  const words = typed.map(waysToSay);
  const inside = (text) => words.every((ways) => ways.some((way) => text.includes(way)));
  if (!inside(all)) return null;
  // Between equals, what lies near the top of the menu comes before something deep inside it.
  const depth = place.startsWith('Preset of') ? 2.5 : place.replace(/^Section( › )?/, '').split(' › ').filter(Boolean).length;
  let at = 4;
  if (words[0].some((way) => title.startsWith(way)) && inside(title)) at = title === typed.join(' ') ? 0.7 : 1;
  else if (inside(title)) at = 2;
  else if (inside(around)) at = 3;
  return at + depth * 0.15;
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
    const search = (which) => items
      .map((item, index) => ({ item, index, at: rank(which, item.name, item.place, item.help) }))
      .filter(({ at }) => at !== null)
      .sort((a, b) => a.at - b.at || a.index - b.index)
      .slice(0, MOST);
    let found = search(words);
    // Nothing has all the words ("my logo", "3d snow"): then what fits the last one that finds something.
    for (let i = words.length - 1; words.length > 1 && !found.length && i >= 0; i -= 1) {
      if (words[i].length > 2) found = search([words[i]]);
    }
    if (!found.length) {
      const none = document.createElement('p');
      none.textContent = 'Nothing found. Try another word, such as glow, zoom or snow.';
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
