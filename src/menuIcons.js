/**
 * Every icon in the toolbar, the phone bar and the Visual & Presets list. All are drawn on the same
 * 24 × 24 square and shown at one size (--icon-size in index.html), so they look alike everywhere.
 */
const line = (d) => `<svg class="menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const solid = (d) => `<svg class="menu-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;

export const ICONS = {
  prev: solid('M18.5 4v16L4.5 12z'),
  next: solid('M5.5 4v16l14-8z'),
  play: solid('M5.5 4v16l14-8z'),
  pause: solid('M5 4h5v16H5zM14 4h5v16h-5z'),
  undo: line('<path d="M8.5 4 4 8.5 8.5 13M4 8.5h9.5a5.75 5.75 0 0 1 0 11.5H7"/>'),
  smooth: line('<path d="M3 12c2.2-8.5 6.4-8.5 9 0s6.8 8.5 9 0"/>'),
  autoplay: line('<path d="M20 12a8 8 0 1 1-2.6-5.9M20.5 3.5v4.5H16"/>'),
  // An arrow both ways between two ends.
  drift: line('<path d="M3 5v14M21 5v14M6.5 12h11M9.5 8.5 6 12l3.5 3.5M14.5 8.5 18 12l-3.5 3.5"/>'),
  save: line('<path d="M4 4h12l4 4v12H4zM8 4v5h7V4M8 20v-6.5h8V20"/>'),
  upload: line('<path d="M12 20V4M5.5 10.5 12 4l6.5 6.5"/>'),
  info: line('<circle cx="12" cy="12" r="8.8"/><path d="M12 11v5.5M12 7.5v.01"/>'),
  help: line('<circle cx="12" cy="12" r="8.8"/><path d="M9.3 9.6a2.75 2.75 0 1 1 4 2.45c-.9.5-1.3 1-1.3 1.9M12 17v.01"/>'),
  // A loudspeaker: with waves when it plays, crossed out when it is silent.
  sound: line('<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>'),
  soundOff: line('<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM16 9.5l5 5M21 9.5l-5 5"/>'),
  // An ear, for listening to music: not the loudspeaker, which plays.
  listen: line('<path d="M7 9.5a5 5 0 0 1 10 0c0 3.5-3.4 4.3-3.4 7.2a2.8 2.8 0 0 1-5.2 1.4M10 9.8a2 2 0 0 1 4 0c0 1.3-1.6 1.6-1.6 3"/>'),
  eraser: line('<path d="M8.5 19 3.8 14.3a1.4 1.4 0 0 1 0-2L12 4.1a1.4 1.4 0 0 1 2 0l5.4 5.4a1.4 1.4 0 0 1 0 2L12 19zM8 8.2l7.3 7.3M8.5 19.5H20"/>'),
  // A phone leaning over, with a small arc on each side.
  tilt: line('<rect x="8" y="4" width="8" height="16" rx="1.8" transform="rotate(18 12 12)"/><path d="M3.2 9.5a10 10 0 0 0 0 5M20.8 9.5a10 10 0 0 1 0 5"/>'),
};

/** Put an icon at the left of a menu row's button; its name stays as it is. */
export function addRowIcon(controller, name) {
  const holder = document.createElement('span');
  holder.className = 'row-icon';
  holder.innerHTML = ICONS[name];
  controller.$button.prepend(holder);
}
