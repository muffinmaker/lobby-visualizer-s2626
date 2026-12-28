/**
 * The way out of Kiosk without a keyboard: move the mouse or touch the screen and a small button
 * shows in the corner. It has to be held, so a passer-by who taps the screen does not stop the
 * show. When it shows is up to CSS (body.kiosk, and .cursor-idle from src/idleCursor.js).
 */
const HOLD_MS = 1500;

export function createKioskExit(onLeave) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'kiosk-exit';
  button.tabIndex = -1;
  button.textContent = 'Hold to leave the show';
  button.style.setProperty('--hold', `${HOLD_MS}ms`);
  let timer = 0;
  const stop = () => {
    window.clearTimeout(timer);
    button.classList.remove('is-held');
  };
  button.addEventListener('pointerdown', () => {
    stop();
    button.classList.add('is-held');
    timer = window.setTimeout(() => {
      stop();
      onLeave();
    }, HOLD_MS);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(type, stop);
  button.addEventListener('contextmenu', (event) => event.preventDefault()); // a long touch opens one
  document.body.append(button);
  return button;
}
