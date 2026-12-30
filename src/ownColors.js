// Some presets only look right in their own colors. Surprise me and the Kiosk playlists, which give looks
// other colors, both ask here.
import { DAY_PARTS } from './dayShow.js';

/** The ones that the show by the time of day leaves alone, such as brass gears or a wooden harbor. */
const KEEP_COLORS = new Set(DAY_PARTS.flatMap((part) => part.plays
  .filter(([, , more]) => more?.keep)
  .flatMap(([visual, presets]) => presets.map((name) => `${visual}/${name}`))));

/** A name that promises a color or a material: Emerald Columns is not pink, and Green Fire is not orange. */
const NAMED_COLOR = /\b(red|green|blue|pink|violet|purple|gold|golden|silver|copper|brass|mercury|pearl|jade|emerald|amethyst|topaz|garnet|ruby|sapphire|diamond|crystal|ice|lava|ember|neon)\b/i;

const CUSTOM_PALETTE = 25; // colors someone picked stay

export const keepsColors = (visual, name, palette) => palette === CUSTOM_PALETTE || NAMED_COLOR.test(name) || KEEP_COLORS.has(`${visual}/${name}`);
