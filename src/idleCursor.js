// Hides the mouse pointer after it has sat still for a few seconds, like a video player.
// Moving the mouse, clicking or touching brings it straight back.
// It only hides over the picture itself: while the pointer rests on the menu or a
// button (isUiTarget returns true), it stays visible so you can keep working.

export const IDLE_CURSOR_MS = 3000;

export function createIdleCursor({ delayMs = IDLE_CURSOR_MS, isUiTarget = () => false } = {}) {
  const root = document.documentElement;
  let timer = 0;
  let overUi = false;

  function hide() {
    timer = 0;
    if (!overUi) root.classList.add('cursor-idle');
  }

  function wake(event) {
    overUi = Boolean(event?.target && isUiTarget(event.target));
    root.classList.remove('cursor-idle');
    clearTimeout(timer);
    timer = setTimeout(hide, delayMs);
  }

  for (const type of ['pointermove', 'pointerdown', 'wheel', 'touchstart']) {
    window.addEventListener(type, wake, { passive: true });
  }
  // A pointer that leaves the window can't be seen anyway; start fresh when it returns.
  document.addEventListener('pointerleave', () => clearTimeout(timer));
  timer = setTimeout(hide, delayMs);

  return {
    get hidden() {
      return root.classList.contains('cursor-idle');
    },
  };
}
