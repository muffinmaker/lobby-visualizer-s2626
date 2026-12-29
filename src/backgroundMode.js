// Background mode: open the site with ?background to use it as the moving background of another
// website, inside an <iframe>. Only the picture shows: no menu, no messages, no keys or gestures,
// so the website on top keeps the mouse and keyboard to itself. The website only knows this
// address, so the two can change separately.

/** Draw fewer pixels than full quality: text sits on top, and visitors' laptops stay cool. */
export const BACKGROUND_RESOLUTION = 65;

const IGNORED_EVENTS = [
  'keydown', 'keyup', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'click', 'dblclick',
  'touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'gamepadconnected',
];

export function isBackgroundMode() {
  return new URLSearchParams(window.location.search).has('background');
}

/** Hide everything but the picture (see index.html) and stop input before any other code sees it. */
export function prepareBackgroundPage() {
  document.body.classList.add('background-only');
  for (const type of IGNORED_EVENTS) {
    window.addEventListener(type, (event) => event.stopImmediatePropagation(), { capture: true, passive: true });
  }
}
