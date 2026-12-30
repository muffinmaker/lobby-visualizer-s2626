// "Surprise me": one press shows another visual, one of its presets and other colors, together.
// It only picks; main.js shows the pick, so locked sections and undo work as with any other preset.
import { DAY_PARTS } from './dayShow.js';
import { keepsColors } from './ownColors.js';

/** The colors that the show by the time of day wears: chosen by hand, so they look good on every visual. */
const PALETTES = [...new Set(DAY_PARTS.flatMap((part) => part.palettes))];

const REMEMBERED = 10; // this many visuals go by before one comes back

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function createSurprise() {
  const seen = [];

  /**
   * visuals: the ids to choose from, now: the one on screen, presetsOf(id): its presets ({ name, values, saved }).
   * Returns { visual, preset, palette }. palette is null for a look that keeps its own colors.
   */
  return function surprise({ visuals, now, presetsOf }) {
    const others = visuals.filter((id) => id !== now && presetsOf(id).length);
    if (!others.length) return null;
    if (seen.at(-1) !== now) seen.push(now); // the visual that someone chose themselves counts too
    while (seen.length > REMEMBERED) seen.shift();
    const fresh = others.filter((id) => !seen.includes(id));
    const visual = pick(fresh.length ? fresh : others);
    seen.push(visual);

    const preset = pick(presetsOf(visual));
    const own = preset.values.uPalette;
    const keeps = preset.saved || keepsColors(visual, preset.name, own);
    return { visual, preset, palette: keeps ? null : pick(PALETTES.filter((id) => id !== own)) };
  };
}
