// "Surprise me": one press shows another visual, one of its presets and other colors, together.
// It only picks; main.js shows the pick, so locked sections and undo work as with any other preset.
import { DAY_PARTS } from './dayShow.js';

/** The colors that the show by the time of day wears: chosen by hand, so they look good on every visual. */
const PALETTES = [...new Set(DAY_PARTS.flatMap((part) => part.palettes))];

/** Presets that only look right in their own colors, such as brass gears or a wooden harbor. */
const KEEP_COLORS = new Set(DAY_PARTS.flatMap((part) => part.plays
  .filter(([, , more]) => more?.keep)
  .flatMap(([visual, presets]) => presets.map((name) => `${visual}/${name}`))));

/** A name that promises a color or a material: Emerald Columns is not pink, and Green Fire is not orange. */
const NAMED_COLOR = /\b(red|green|blue|pink|violet|purple|gold|golden|silver|copper|brass|mercury|pearl|jade|emerald|amethyst|topaz|garnet|ruby|sapphire|diamond|rock crystal|ice|lava|ember)\b/i;

const CUSTOM_PALETTE = 25; // colors someone picked stay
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
    const keeps = preset.saved || own === CUSTOM_PALETTE || NAMED_COLOR.test(preset.name) || KEEP_COLORS.has(`${visual}/${preset.name}`);
    return { visual, preset, palette: keeps ? null : pick(PALETTES.filter((id) => id !== own)) };
  };
}
