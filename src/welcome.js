// A one-time welcome card for first visits. People who open the page for the first time
// see only a moving picture and a dense toolbar; this card tells them the three things most
// of them came to do (run it on a lobby screen, play with it, learn it) and then goes away
// for good. It never blocks the picture and never shows in Kiosk mode or QA runs.

const SEEN_KEY = 'lobby-visualizer-welcome-seen';
const AUTO_HIDE_MS = 30000;

export function welcomeAlreadySeen() {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* private mode: it shows again next time, which is fine */
  }
}

/**
 * Show the card unless it was seen before. Actions: { tour, kiosk, menu } are callbacks.
 * Returns a function that closes the card (does nothing when it was not shown).
 */
export function showWelcomeOnce({ tour, kiosk, menu, phone = false }) {
  if (welcomeAlreadySeen()) return () => {};
  markSeen();

  const card = document.createElement('section');
  card.id = 'welcome-card';
  card.className = 'corner-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'welcome-title');
  card.innerHTML = `
    <button type="button" class="welcome-close" aria-label="Close" data-act="close">×</button>
    <h2 id="welcome-title">Welcome to the Lobby Visualizer</h2>
    <p>A moving picture for screens in a lobby, room or event. Try anything: every change shows at once, and ↻ on a menu section puts it back.</p>
    <div class="welcome-actions">
      <button type="button" data-act="kiosk"><strong>Start the lobby show</strong><span>Full screen, no menu, runs on its own</span></button>
      <button type="button" data-act="menu"><strong>Play with it</strong><span>Open the menu: visuals, presets, effects</span></button>
      <button type="button" data-act="tour"><strong>Show me around</strong><span>A short guide to the menu and keys</span></button>
    </div>
    <p class="welcome-keys">${phone
    ? '◀ ▶ at the bottom change the visual · swipe the picture to turn it · pinch to zoom'
    : '<kbd>Space</kbd> menu · <kbd>?</kbd> help · <kbd>K</kbd> start or leave the lobby show · ◀ ▶ at the top change the visual'}</p>
  `;
  document.body.append(card);

  let timer = 0;
  const close = () => {
    window.clearTimeout(timer);
    window.removeEventListener('keydown', onKey, true);
    card.remove();
  };
  const onKey = (event) => {
    if (event.key === 'Escape') close();
  };
  card.addEventListener('click', (event) => {
    const act = event.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    close();
    if (act === 'kiosk') kiosk?.();
    else if (act === 'menu') menu?.();
    else if (act === 'tour') tour?.();
  });
  window.addEventListener('keydown', onKey, true);
  timer = window.setTimeout(close, AUTO_HIDE_MS);
  return close;
}
