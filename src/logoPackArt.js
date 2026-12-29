// The drawings of the newer logo packs. Each symbol is drawn with one color c, which can also be a
// gradient. `play` says how it moves while Movement and Effect are on "Goes with the logo".

const line = (c, d, w = 5) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (c, d, more = '') => `<path d="${d}" fill="${c}" fill-rule="evenodd" ${more}/>`;
const ring = (c, x, y, r, w = 5) => `<circle cx="${x}" cy="${y}" r="${r}" stroke="${c}" stroke-width="${w}"/>`;
const dot = (c, x, y, r, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${more}/>`;
const box = (c, x, y, w, h, r = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${more}/>`;
const frame = (c, x, y, w, h, r = 0, s = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" stroke="${c}" stroke-width="${s}"/>`;
const polar = (r, degrees, x = 50, y = 50) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return `${(x + Math.cos(a) * r).toFixed(2)} ${(y + Math.sin(a) * r).toFixed(2)}`;
};
const polygon = (points) => `M${points.join('L')}Z`;
const starPath = (tips, outer, inner, turn = 0, x = 50, y = 50) =>
  polygon(Array.from({ length: tips * 2 }, (_, i) => polar(i % 2 ? inner : outer, turn + (i * 180) / tips, x, y)));
const around = (n, draw) => Array.from({ length: n }, (_, i) => draw((i * 360) / n, i)).join('');

/** A picture made of squares. # is solid, + is lighter. */
function pixels(c, rows) {
  const wide = Math.max(...rows.map((row) => row.length));
  const size = 84 / Math.max(wide, rows.length);
  const left = 50 - (wide * size) / 2;
  const top = 50 - (rows.length * size) / 2;
  let out = '';
  rows.forEach((row, y) => {
    for (const run of row.matchAll(/#+|\++/g)) {
      out += box(c, (left + run.index * size).toFixed(2), (top + y * size).toFixed(2), (run[0].length * size).toFixed(2), size.toFixed(2), 0, run[0][0] === '+' ? 'opacity="0.5"' : '');
    }
  });
  return `<g shape-rendering="crispEdges">${out}</g>`;
}

const word = (text, size, more = '') => (c) =>
  `<text x="50" y="50" fill="${c}" font-size="${size}" font-weight="900" text-anchor="middle" dominant-baseline="central" font-family="'Avenir Next', Futura, 'Arial Black', Arial, sans-serif" ${more}>${text}</text>`;

export const MUSIC_ART = {
  label: 'Music',
  play: { move: 'none', fx: 'none' },
  symbols: [
    ['speaker', 'Speaker', 'Turn it up.', (c) => `${frame(c, 25, 8, 50, 84, 7)}${ring(c, 50, 62, 18)}${dot(c, 50, 62, 7)}${ring(c, 50, 27, 8, 4)}${dot(c, 50, 27, 2.5)}`, { move: 'punch', fx: 'none' }],
    ['vinyl', 'Record', 'Round and round.', (c) => `${fill(c, 'M50 8a42 42 0 1 0 .01 0ZM50 35a15 15 0 1 1-.01 0ZM50 46a4 4 0 1 0 .01 0Z', 'opacity="0.95"')}<path d="M22 50a28 28 0 0 1 28-28M78 50a28 28 0 0 1-28 28" stroke="#808080" stroke-width="2.5" stroke-linecap="round"/>`, { move: 'spin', fx: 'none' }],
    ['headphones', 'Headphones', 'In the zone.', (c) => `${line(c, 'M18 62V50a32 32 0 0 1 64 0V62', 6)}${box(c, 11, 55, 17, 30, 7)}${box(c, 72, 55, 17, 30, 7)}`, { move: 'nod', fx: 'none' }],
    ['cassette', 'Cassette', 'Side A.', (c) => `${frame(c, 8, 22, 84, 56, 7)}${frame(c, 21, 33, 58, 20, 10, 4)}${ring(c, 33, 43, 5, 3.5)}${ring(c, 67, 43, 5, 3.5)}${line(c, 'M27 76l5-13H68l5 13', 4)}`, { move: 'jiggle', fx: 'glitch' }],
    ['note', 'Music Note', 'Sing it.', (c) => `${line(c, 'M36 72V24L76 15V63', 6)}${line(c, 'M36 37L76 28', 6)}<ellipse cx="26" cy="74" rx="12" ry="9" transform="rotate(-18 26 74)" fill="${c}"/><ellipse cx="66" cy="65" rx="12" ry="9" transform="rotate(-18 66 65)" fill="${c}"/>`, { move: 'hop', fx: 'none' }],
    ['equalizer', 'Equalizer', 'Every sound counts.', (c) => [34, 58, 84, 46, 70, 28].map((h, i) => box(c, 9 + i * 14.2, 50 - h / 2, 9, h, 4.5)).join(''), { move: 'none', fx: 'equalizer' }],
    ['mic', 'Microphone', 'On air.', (c) => `${box(c, 35, 8, 30, 50, 15)}${line(c, 'M23 45a27 27 0 0 0 54 0M50 72V90M34 91H66')}`, { move: 'swing', fx: 'split' }],
    ['play', 'Play', 'Press it.', (c) => `${ring(c, 50, 50, 40, 6)}${line(c, 'M41 32L70 50L41 68Z', 6)}${fill(c, 'M41 32L70 50L41 68Z')}`, { move: 'none', fx: 'echo' }],
  ],
};

export const PARTY_ART = {
  label: 'Party',
  symbols: [
    ['smiley', 'Smiley', 'Good times.', (c) => fill(c, 'M50 8a42 42 0 1 0 .01 0ZM36 30a5 9 0 1 1-.01 0ZM64 30a5 9 0 1 1-.01 0ZM24 55Q50 66 76 55Q72 80 50 80Q28 80 24 55Z'), { move: 'edges', fx: 'none' }],
    ['disco', 'Disco Ball', 'Lights on.', (c) => `${line(c, 'M50 4V16', 3)}${ring(c, 50, 54, 37, 4)}${[-22, -8, 8, 22].map((y) => line(c, `M${50 - Math.sqrt(37 ** 2 - y * y)} ${54 + y}H${50 + Math.sqrt(37 ** 2 - y * y)}`, 2.5)).join('')}${[11, 26].map((r) => `<ellipse cx="50" cy="54" rx="${r}" ry="37" stroke="${c}" stroke-width="2.5"/>`).join('')}${fill(c, 'M39 46H61V62H39ZM62 33H72L74 45H62ZM27 63H38L40 75H31Z', 'opacity="0.8"')}`, { move: 'spin', fx: 'none' }],
    ['bolt', 'Lightning', 'Full power.', (c) => fill(c, 'M58 5L20 56H45L38 95L80 40H54Z'), { move: 'none', fx: 'shatter' }],
    ['crown', 'Crown', 'Royal treatment.', (c) => `${fill(c, 'M12 30L31 50L50 20L69 50L88 30L80 70H20Z')}${box(c, 20, 75, 60, 8, 3)}${dot(c, 12, 25, 5)}${dot(c, 50, 14, 5)}${dot(c, 88, 25, 5)}`, { move: 'hop', fx: 'none' }],
    ['cocktail', 'Cocktail', 'Cheers.', (c) => `${line(c, 'M16 20H84L50 57ZM50 57V88M32 89H68')}${fill(c, 'M30 32H70L50 54Z', 'opacity="0.75"')}${line(c, 'M58 40L76 7', 3)}${dot(c, 63, 30, 5)}`, { move: 'swing', fx: 'jiggle' }],
    ['balloon', 'Balloon', 'Up, up and away.', (c) => `${fill(c, 'M50 6C28 6 21 24 21 36C21 52 36 66 47 69L43 76H57L53 69C64 66 79 52 79 36C79 24 72 6 50 6ZM37 18Q29 25 30 38Q36 34 37 18Z')}${line(c, 'M50 77Q40 84 50 89T50 98', 2.5)}`, { move: 'float', fx: 'jiggle' }],
    ['flame', 'Flame', 'Hot.', (c) => fill(c, 'M53 4C56 24 80 34 80 62A30 33 0 0 1 20 62C20 47 29 40 32 27C40 32 42 38 42 44C52 36 56 20 53 4ZM51 56C49 66 38 68 38 78A12 12 0 0 0 62 78C62 69 54 66 51 56Z'), { move: 'none', fx: 'flag' }],
    ['starburst', 'Starburst', 'Ta-daa.', (c) => `${fill(c, starPath(12, 45, 27))}<path d="${starPath(12, 21, 14, 15)}" fill="#808080" opacity="0.45"/>`, { move: 'punch', fx: 'ripple' }],
  ],
};

export const SPACE_ART = {
  label: 'Space',
  symbols: [
    ['planet', 'Planet', 'Somewhere far away.', (c) => `${dot(c, 50, 50, 25)}<path d="M30 63C10 74 2 80 5 85C10 92 40 77 62 60C84 42 98 24 94 17C91 11 80 18 68 29" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`, { move: 'float', fx: 'none' }],
    ['rocket', 'Rocket', 'Lift-off.', (c) => `<g transform="rotate(40 50 50)">${fill(c, 'M50 3C65 17 67 38 64 66H36C33 38 35 17 50 3ZM50 28a8 8 0 1 0 .01 0Z')}${fill(c, 'M33 46L20 70L35 66ZM67 46L80 70L65 66Z')}${line(c, 'M43 74V86M50 74V95M57 74V86', 4)}</g>`, { move: 'edges', fx: 'none' }],
    ['ufo', 'UFO', 'We come in peace.', (c) => `${line(c, 'M32 40a18 18 0 0 1 36 0', 5)}${fill(c, 'M50 36C76 36 93 44 93 51C93 60 74 65 50 65C26 65 7 60 7 51C7 44 24 36 50 36ZM28 49a4 4 0 1 0 .01 0ZM50 52a4 4 0 1 0 .01 0ZM72 49a4 4 0 1 0 .01 0Z')}${line(c, 'M36 71L26 92M50 72V94M64 71L74 92', 3)}`, { move: 'jump', fx: 'split' }],
    ['moon', 'Moon', 'Night shift.', (c) => `${fill(c, 'M62 8A43 43 0 1 0 92 66A36 36 0 0 1 62 8Z')}${fill(c, starPath(4, 11, 3.5, 0, 78, 30))}`, { move: 'swing', fx: 'none' }],
    ['comet', 'Comet', 'Make a wish.', (c) => `${fill(c, starPath(5, 23, 10, 10, 67, 65))}${line(c, 'M46 53L10 24M57 42L33 11M41 67L12 53', 5)}`, { move: 'edges', fx: 'none' }],
    ['atom', 'Atom', 'Small but busy.', (c) => `${[0, 60, 120].map((a) => `<ellipse cx="50" cy="50" rx="43" ry="16" transform="rotate(${a} 50 50)" stroke="${c}" stroke-width="4"/>`).join('')}${dot(c, 50, 50, 7)}`, { move: 'jiggle', fx: 'echo' }],
    ['helmet', 'Astronaut', 'Space for everyone.', (c) => `${fill(c, 'M50 8C74 8 88 25 88 48C88 70 74 84 50 84C26 84 12 70 12 48C12 25 26 8 50 8ZM50 26C32 26 24 34 24 47C24 61 33 69 50 69C67 69 76 61 76 47C76 34 68 26 50 26Z')}${line(c, 'M35 43Q38 35 48 34', 4)}${line(c, 'M30 92H70', 6)}`, { move: 'orbit', fx: 'none' }],
    ['blackhole', 'Black Hole', 'No way back.', (c) => `${[43, 35, 27].map((r, i) => `<circle cx="50" cy="50" r="${r}" stroke="${c}" stroke-width="${3 + i * 1.5}" stroke-dasharray="${r * 3.6} ${r * 1.2} ${r} ${r * 0.48}" transform="rotate(${i * 95} 50 50)"/>`).join('')}${ring(c, 50, 50, 17, 7)}`, { move: 'none', fx: 'whirl' }],
  ],
};

export const PIXEL_ART = {
  label: 'Pixel Arcade',
  symbols: [
    ['pixelheart', 'Pixel Heart', 'One extra life.', (c) => pixels(c, ['.##...##.', '#++#.####', '#+#######', '#########', '.#######.', '..#####..', '...###...', '....#....']), { move: 'none', fx: 'dance' }],
    ['pixelalien', 'Pixel Alien', 'Player 1, get ready.', (c) => pixels(c, ['.#.......#.', '..#.###.#..', '..#######..', '.#########.', '##..###..##', '##.+###+.##', '###########', '.###...###.', '..#.#.#.#..', '##...#...##']), { move: 'jump', fx: 'none' }],
    ['pixelskull', 'Pixel Skull', 'Game over.', (c) => pixels(c, ['..#######..', '.#########.', '###########', '##...#...##', '##...#...##', '####.#.####', '.####.####.', '..#######..', '..#.#.#.#..', '..#######..']), { move: 'none', fx: 'glitch' }],
    ['pixelghost', 'Pixel Ghost', 'Boo.', (c) => pixels(c, ['...#####...', '.#########.', '.#########.', '##..###..##', '##.+###.+##', '##..###..##', '###########', '#####.#####', '####...####', '###########', '###.###.###', '.#...#...#.']), { move: 'float', fx: 'flag' }],
    ['pixelpad', 'Gamepad', 'Press start.', (c) => pixels(c, ['..###.....###..', '.#############.', '###.#######+###', '##...#...#+#+##', '###.#######+###', '###############', '#####.....#####', '####.......####', '.##.........##.']), { move: 'nod', fx: 'none' }],
    ['pixelcoin', 'Coin', 'Insert coin.', (c) => pixels(c, ['..#####..', '.#+++++#.', '#++###++#', '#++#++++#', '#++###++#', '#++++#++#', '#++###++#', '.#+++++#.', '..#####..']), { move: 'spin', fx: 'none' }],
    ['pixelsword', 'Sword', 'Dangerous to go alone.', (c) => pixels(c, ['.........###', '........#++#', '.......#++#.', '......#++#..', '.....#++#...', '##..#++#....', '.##.++#.....', '..####......', '..####......', '.##.###.....', '##....##....']), { move: 'swing', fx: 'slices' }],
    ['pixelcat', 'Pixel Cat', 'Nine lives.', (c) => pixels(c, ['#.........#', '##.......##', '#+#.....#+#', '###########', '##.#####.##', '##.#####.##', '#####+#####', '###.#.#.###', '####.#.####', '.#########.']), { move: 'hop', fx: 'none' }],
  ],
};

export const SHAPES_ART = {
  label: 'Mind Benders',
  symbols: [
    ['cube', 'Cube', 'Inside or outside?', (c) => `${fill(c, 'M50 6L88 28L50 50L12 28Z')}${fill(c, 'M12 32L48 53V94L12 73Z', 'opacity="0.65"')}${fill(c, 'M88 32L52 53V94L88 73Z', 'opacity="0.35"')}`, { move: 'jiggle', fx: 'none' }],
    ['spiral', 'Spiral', 'Look into it.', (c) => line(c, `M${Array.from({ length: 90 }, (_, i) => polar(2 + i * 0.46, i * 14)).join('L')}`, 5), { move: 'turn', fx: 'none' }],
    ['triangles', 'Endless Triangle', 'It never closes.', (c) => around(3, (a) => `<path d="M50 10L88 76L78 76L50 28L31 61H57L62 70H16Z" fill="${c}" opacity="${a === 0 ? 1 : a === 120 ? 0.65 : 0.35}" transform="rotate(${a} 50 55) translate(50 58) scale(0.98) translate(-50 -62)"/>`), { move: 'none', fx: 'whirl' }],
    ['eye', 'Eye', 'It sees you.', (c) => `${line(c, 'M6 50Q50 6 94 50Q50 94 6 50Z')}${fill(c, 'M50 32a18 18 0 1 0 .01 0ZM50 42a8 8 0 1 1-.01 0Z')}${around(5, (_, i) => line(c, `M${polar(37, -50 + i * 25)}L${polar(46, -50 + i * 25)}`, 4))}`, { move: 'none', fx: 'ripple' }],
    ['rings', 'Moiré Rings', 'Do they move?', (c) => [44, 36, 28, 20, 12].map((r, i) => ring(c, 50 + (44 - r) * 0.35, 50, r, i % 2 ? 2.5 : 4)).join(''), { move: 'turn', fx: 'echo' }],
    ['infinity', 'Infinity', 'Without end.', (c) => line(c, 'M50 50C38 30 10 26 10 50C10 74 38 70 50 50C62 30 90 26 90 50C90 74 62 70 50 50Z', 8), { move: 'float', fx: 'flag' }],
    ['hexagons', 'Hexagons', 'One inside another.', (c) => [44, 33, 22, 11].map((r, i) => line(c, polygon(around6(r, i * 12)), 4)).join(''), { move: 'none', fx: 'slices' }],
    ['checker', 'Bulging Board', 'Flat, really.', (c) => bulge(c), { move: 'none', fx: 'dance' }],
  ],
};

function around6(r, turn) {
  return Array.from({ length: 6 }, (_, i) => polar(r, turn + i * 60));
}

/** A checkerboard that seems to bulge out of the screen. */
function bulge(c) {
  const at = (i, j) => {
    const x = i / 4 - 1;
    const y = j / 4 - 1;
    const push = 1 + 0.55 * Math.max(0, 1 - Math.hypot(x, y));
    return `${(50 + x * 42 * push).toFixed(1)} ${(50 + y * 42 * push).toFixed(1)}`;
  };
  let d = '';
  for (let i = 0; i < 8; i += 1) {
    for (let j = 0; j < 8; j += 1) if ((i + j) % 2 === 0) d += polygon([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
  }
  return fill(c, d);
}

export const NATURE_ART = {
  label: 'Nature',
  symbols: [
    ['butterfly', 'Butterfly', 'Light as air.', (c) => `${[1, -1].map((s) => `<g transform="translate(50 0) scale(${s} 1)">${fill(c, 'M3 48C8 18 36 6 43 18C49 32 34 50 4 53ZM27 24a5 5 0 1 0 .01 0Z')}${fill(c, 'M3 56C28 52 38 64 32 77C25 90 8 82 3 60Z', 'opacity="0.75"')}</g>`).join('')}${line(c, 'M50 36V78M50 36Q46 24 39 20M50 36Q54 24 61 20', 3.5)}`, { move: 'orbit', fx: 'flap' }],
    ['flower', 'Flower', 'In full bloom.', (c) => `${around(8, (a) => `<ellipse cx="50" cy="23" rx="10" ry="17" fill="${c}" opacity="${a % 90 ? 0.6 : 1}" transform="rotate(${a} 50 50)"/>`)}${dot(c, 50, 50, 9)}`, { move: 'turn', fx: 'ripple' }],
    ['mushroom', 'Mushroom', 'Popped up overnight.', (c) => `${fill(c, 'M50 10C78 10 94 32 92 52C78 58 22 58 8 52C6 32 22 10 50 10ZM34 26a7 7 0 1 0 .01 0ZM62 20a6 6 0 1 0 .01 0ZM73 36a5 5 0 1 0 .01 0ZM50 38a5 5 0 1 0 .01 0Z')}${fill(c, 'M38 62H62C60 72 62 80 66 90H34C38 80 40 72 38 62Z', 'opacity="0.8"')}`, { move: 'hop', fx: 'jiggle' }],
    ['leaf', 'Leaf', 'Fresh air.', (c) => `${fill(c, 'M88 10C40 8 10 34 18 76C62 88 92 58 88 10Z', 'opacity="0.75"')}${line(c, 'M10 92Q34 60 70 30', 4)}`, { move: 'swing', fx: 'flag' }],
    ['sun', 'Sun', 'Shine on.', (c) => `${dot(c, 50, 50, 21)}${around(12, (a, i) => line(c, `M${polar(29, a)}L${polar(i % 2 ? 38 : 45, a)}`, 5))}`, { move: 'turn', fx: 'none' }],
    ['wave', 'Wave', 'Go with the flow.', (c) => `${line(c, 'M6 76C24 76 26 24 60 22C82 22 90 44 74 50C64 53 57 44 64 38')}${line(c, 'M6 76H94M52 62Q58 76 80 76M16 88H84', 5)}`, { move: 'none', fx: 'flag' }],
    ['fish', 'Fish', 'Just keep swimming.', (c) => fill(c, 'M6 50C20 24 50 20 70 44L94 26C88 42 88 58 94 74L70 56C50 80 20 76 6 50ZM26 40a4.500 4.500 0 1 0 .01 0Z'), { move: 'edges', fx: 'flag' }],
    ['cactus', 'Cactus', 'Handle with care.', (c) => `${box(c, 41, 10, 18, 78, 9)}${line(c, 'M41 60H30Q22 60 22 52V38M59 50H70Q78 50 78 42V28', 11)}${line(c, 'M22 91H78', 5)}`, { move: 'nod', fx: 'jiggle' }],
  ],
};

export const WORDS_ART = {
  label: 'Shout-outs',
  symbols: [
    ['wow', 'WOW', '', word('WOW', 36), { move: 'punch', fx: 'none' }],
    ['love', 'LOVE', '', (c) => `<text fill="${c}" font-size="46" font-weight="900" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif"><tspan x="29" y="47">L</tspan><tspan x="71" y="47" rotate="14">O</tspan><tspan x="29" y="88">V</tspan><tspan x="71" y="88">E</tspan></text>`, { move: 'none', fx: 'dance' }],
    ['play', 'PLAY', '', word('PLAY', 34, 'transform="rotate(-8 50 50)"'), { move: 'edges', fx: 'none' }],
    ['boom', 'BOOM', '', (c) => `<path d="${starPath(14, 47, 34)}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>${word('BOOM', 21)(c)}`, { move: 'none', fx: 'shatter' }],
    ['error', 'Error 404', '', word('404', 44, 'letter-spacing="-1"'), { move: 'none', fx: 'glitch' }],
    ['dance', 'DANCE', '', word('DANCE', 26), { move: 'jiggle', fx: 'equalizer' }],
    ['yes', 'YES!', '', (c) => `${ring(c, 50, 50, 43, 5)}${word('YES!', 29, 'transform="rotate(-10 50 50)"')(c)}`, { move: 'hop', fx: 'none' }],
    ['hello', 'HELLO', '', (c) => `${line(c, 'M16 20H84Q92 20 92 28V62Q92 70 84 70H46L30 86V70H16Q8 70 8 62V28Q8 20 16 20Z', 5)}<g transform="translate(0 -5)">${word('HELLO', 21)(c)}</g>`, { move: 'swing', fx: 'none' }],
  ],
};

export const NEW_PACK_ART = {
  music: MUSIC_ART,
  party: PARTY_ART,
  space: SPACE_ART,
  pixel: PIXEL_ART,
  shapes: SHAPES_ART,
  nature: NATURE_ART,
  words: WORDS_ART,
};
