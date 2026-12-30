// The questions before Kiosk starts: what should the show feel like? One card over the picture, with the
// answers of last time already picked, so K and then Enter starts the same show again.
import { AUTOS, BY_DAY, COLORS, ENERGIES, EVERYTHING, MINE, MOODS, FIRST_VIBE, cleanVibe, loadVibe, saveVibe } from './vibes.js';

const ALONE = [
  { id: EVERYTHING, name: 'A bit of everything', says: 'every visual in turn' },
  { id: BY_DAY, name: 'By the time of day', says: 'dawn to a night of galaxies' },
];

/**
 * onStart(vibe): someone pressed Start. measure(vibe): { looks, minutes } of its playlist, or null.
 * hasOwn(): did someone save presets? followsDay(): is Follow the time of day on?
 */
export function createKioskSetup({ onStart, measure, hasOwn, followsDay }) {
  let card = null;
  let vibe = null;
  let focusedBefore = null;

  const chip = (question, { id, name, says }) => `
    <button type="button" class="vibe-chip" data-question="${question}" data-id="${id}" aria-pressed="false">
      <strong>${name}</strong>${says ? `<span>${says}</span>` : ''}
    </button>`;
  const question = (id, title, note, choices, wide = false) => `
    <section class="vibe-question${wide ? ' is-wide' : ''}" data-for="${id}" role="group" aria-label="${title}">
      <h3>${title}${note ? ` <span>${note}</span>` : ''}</h3>
      <div class="vibe-chips">${choices.map((each) => chip(id, each)).join('')}</div>
    </section>`;

  function show() {
    for (const button of card.querySelectorAll('.vibe-chip')) {
      const { question: which, id } = button.dataset;
      button.setAttribute('aria-pressed', String(which === 'moods' ? vibe.moods.includes(id) : vibe[which] === id));
    }
    // The time of day has its own pace and colors.
    const day = vibe.moods.includes(BY_DAY);
    for (const id of ['energy', 'colors']) card.querySelector(`[data-for="${id}"]`).hidden = day;
    const size = measure(vibe);
    const minutes = day ? 0 : Math.max(1, Math.round(size.minutes));
    card.querySelector('.vibe-size').textContent = day
      ? 'What it plays goes by the clock of this computer.'
      : `Your playlist: ${size.looks} ${size.looks === 1 ? 'look' : 'looks'}, about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}. Then again in another order.`;
  }

  function choose(which, id) {
    if (which !== 'moods') vibe[which] = id;
    else if (ALONE.some((each) => each.id === id)) vibe.moods = [id];
    else {
      const others = vibe.moods.filter((each) => !ALONE.some((one) => one.id === each));
      vibe.moods = others.includes(id) ? others.filter((each) => each !== id) : [...others, id];
    }
    vibe = cleanVibe(vibe);
    show();
  }

  function close() {
    if (!card) return;
    window.removeEventListener('keydown', onKey, true);
    card.remove();
    card = null;
    focusedBefore?.focus?.();
  }

  function start() {
    const answers = vibe;
    close();
    saveVibe(answers);
    onStart(answers);
  }

  // While the card is open the keys belong to it: K and Enter start, Esc closes, Tab and Space do what they always do.
  function onKey(event) {
    event.stopImmediatePropagation();
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Escape') close();
    else if (event.code === 'KeyK' && !event.repeat) start();
    else if (event.key === 'Enter' && !event.repeat && !event.target.closest?.('.kiosk-setup button')) start();
    else if (event.key === 'Tab') keepFocus(event);
    else return;
    if (event.key !== 'Tab') event.preventDefault();
  }

  function keepFocus(event) {
    const all = [...card.querySelectorAll('button')].filter((each) => each.offsetParent);
    const last = event.shiftKey ? all[0] : all.at(-1);
    if (document.activeElement !== last && card.contains(document.activeElement)) return;
    event.preventDefault();
    (event.shiftKey ? all.at(-1) : all[0]).focus();
  }

  function open() {
    if (card) return;
    focusedBefore = document.activeElement;
    vibe = loadVibe() ?? { ...FIRST_VIBE, moods: [followsDay() ? BY_DAY : EVERYTHING] };
    if (!hasOwn()) vibe = cleanVibe({ ...vibe, moods: vibe.moods.filter((id) => id !== MINE) });
    const moods = [...MOODS, ...(hasOwn() ? [{ id: MINE, name: 'My own presets', says: 'just as you saved them' }] : []), ...ALONE];
    card = document.createElement('div');
    card.className = 'kiosk-setup';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'kiosk-setup-title');
    card.innerHTML = `
      <div class="kiosk-setup-card">
        <button type="button" class="welcome-close" aria-label="Close" data-act="close">×</button>
        <h2 id="kiosk-setup-title">What should the show feel like?</h2>
        <div class="kiosk-setup-questions">
          ${question('moods', 'Mood', 'pick one or more', moods, true)}
          ${question('energy', 'Energy', '', ENERGIES)}
          ${question('colors', 'Colors', '', COLORS)}
          ${question('auto', 'Sliders play by themselves', '', AUTOS)}
        </div>
        <div class="kiosk-setup-foot">
          <p class="vibe-size" aria-live="polite"></p>
          <button type="button" class="vibe-start" data-act="start">Start the show</button>
        </div>
      </div>`;
    card.addEventListener('click', (event) => {
      if (event.target === card) close(); // beside the card
      const button = event.target.closest('button');
      if (button?.dataset.act === 'close') close();
      else if (button?.dataset.act === 'start') start();
      else if (button) choose(button.dataset.question, button.dataset.id);
    });
    document.body.append(card);
    window.addEventListener('keydown', onKey, true);
    show();
    card.querySelector('.vibe-start').focus({ preventScroll: true });
  }

  return { open, close, isOpen: () => Boolean(card) };
}
