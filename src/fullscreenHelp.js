// Safari on iPhone has no full screen for web pages (only for videos), so its address bar can't be
// switched off from here. Opened from the Home Screen the site has no address bar at all: this
// card explains how to put it there. iPads, Android phones and computers go full screen normally.

export function canGoFullscreen() {
  return Boolean(document.documentElement.requestFullscreen);
}

/** Opened from its Home Screen icon: no address bar. */
export function isHomeScreenApp() {
  return navigator.standalone === true || window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
}

export function showFullscreenHelp() {
  document.getElementById('fullscreen-help')?.remove();
  document.getElementById('welcome-card')?.remove();
  const card = document.createElement('section');
  card.id = 'fullscreen-help';
  card.className = 'corner-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'fullscreen-help-title');
  card.innerHTML = isHomeScreenApp()
    ? `
    <button type="button" class="welcome-close" aria-label="Close">×</button>
    <h2 id="fullscreen-help-title">Already full screen</h2>
    <p>Tap <strong>Hide</strong> to put the buttons away too.</p>`
    : `
    <button type="button" class="welcome-close" aria-label="Close">×</button>
    <h2 id="fullscreen-help-title">Full screen on iPhone</h2>
    <p>Safari doesn't let a web page hide the address bar. Open it from your Home Screen instead:</p>
    <ol>
      <li>Tap Safari's <strong>Share</strong> button (it may be behind <strong>•••</strong>).</li>
      <li>Choose <strong>Add to Home Screen</strong> and keep <strong>Open as Web App</strong> on.</li>
      <li>Open <strong>Visualizer</strong> from your Home Screen.</li>
    </ol>
    <p class="welcome-keys">Presets you saved in Safari stay in Safari.</p>`;
  card.querySelector('.welcome-close').addEventListener('click', () => card.remove());
  document.body.append(card);
}
