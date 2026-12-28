import { ICONS } from './menuIcons.js';

/** The button shows what a press will do: pause bars while playing, a play triangle while paused. */
export function showPlayPause(btn, paused) {
  const title = paused ? 'Play: start the picture moving again' : 'Pause: freeze the picture';
  btn.innerHTML = paused ? ICONS.play : ICONS.pause;
  btn.title = title;
  btn.setAttribute('aria-label', title);
  btn.classList.toggle('is-active', paused);
}
