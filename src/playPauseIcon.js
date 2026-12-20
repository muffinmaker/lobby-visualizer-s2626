/** Solid pause bars and play triangle, sized like the save icon so the button never changes width. */
const svg = (d) => `<svg class="play-pause-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}" fill="currentColor"/></svg>`;

const PAUSE_ICON_SVG = svg('M6 4.5h4v15H6zM14 4.5h4v15h-4z');
const PLAY_ICON_SVG = svg('M7 4v16l13-8z');

/** The button shows what a press will do: pause bars while playing, a play triangle while paused. */
export function showPlayPause(btn, paused) {
  const title = paused ? 'Play: start the picture moving again' : 'Pause: freeze the picture';
  btn.innerHTML = paused ? PLAY_ICON_SVG : PAUSE_ICON_SVG;
  btn.title = title;
  btn.setAttribute('aria-label', title);
  btn.classList.toggle('is-active', paused);
}
