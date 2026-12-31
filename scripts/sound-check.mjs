#!/usr/bin/env node
/**
 * Listens to the visualizer's own sound by measuring it. Nobody can hear a cloud computer, and 35
 * soundscapes take hours to listen to, so this plays them faster than real time and looks at the numbers.
 *
 *   node scripts/sound-check.mjs                      # every soundscape, click and instrument
 *   node scripts/sound-check.mjs --seconds 200        # longer pieces, so everything has joined in
 *   node scripts/sound-check.mjs --only cave,aurora   # some visuals
 *   node scripts/sound-check.mjs --wav out-folder     # also save what was played, to listen to
 *
 * It fails when something is silent, too loud or distorted, when soundscapes are not equally loud, or when two
 * of them sound alike (the same high and low, moving the same way).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cpus } from 'node:os';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const value = (name, normal) => (args.includes(name) ? args[args.indexOf(name) + 1] : normal);
const SECONDS = Number(value('--seconds', 30));
const ONLY = value('--only', '')?.split(',').filter(Boolean);
const WAV = value('--wav', '');

const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, hmr: false } });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch(process.env.QA_CHROME ? { executablePath: process.env.QA_CHROME } : {});
const errors = [];
const pages = await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, async () => {
  const one = await browser.newPage();
  one.on('pageerror', (err) => errors.push(err.message));
  await one.route('**/sound-check-page', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Sound check</title>' }));
  await one.goto(`${base}sound-check-page`);
  return one;
}));
const [page] = pages;

/** Plays one piece and measures it. In the page. */
const play = (where, job) => where.evaluate(async ({ visual, seconds, world, clicks, events, worlds, wav, volumes, start }) => {
  const { SoundEngine } = await import('/src/sound/SoundEngine.js');
  const rate = 44100;
  const ctx = new OfflineAudioContext(2, seconds * rate, rate);
  // The same dice every time, so two runs can be compared.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const engine = new SoundEngine(ctx, { random });
  engine.setVolumes({ volume: 60, scape: 50, clicks: 50, weather: 50, ...volumes }, 0.001);
  let most = 0;
  const step = () => {
    // worlds: [{ at, … }] is what the picture changes to on the way.
    const { at: _, ...then } = worlds?.findLast(({ at }) => ctx.currentTime >= at) ?? {};
    engine.update({ visual, ...world, ...then });
    if (start) engine.current && (engine.current.born = -start);
    for (const click of clicks ?? []) {
      if (!click.done && ctx.currentTime >= click.at) {
        click.done = true;
        engine.click(click);
      }
    }
    for (const event of events ?? []) {
      if (!event.done && ctx.currentTime >= event.at) {
        event.done = true;
        engine[event.call](...(event.with ?? []));
      }
    }
    most = Math.max(most, engine.store.voices);
  };
  step();
  const every = 0.25;
  for (let t = every; t < seconds - 0.1; t += every) {
    ctx.suspend(t).then(() => {
      step();
      ctx.resume();
    });
  }
  const buffer = await ctx.startRendering();
  const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  let peak = 0;
  let sum = 0;
  let jump = 0;
  let bad = 0;
  const loud = []; // loudness of each second
  let part = 0;
  // What a laptop or phone speaker gives: hardly anything below 200 Hz. Two simple filters in a row.
  const keep = 1 - (2 * Math.PI * 200) / rate;
  const small = [0, 0, 0];
  let smallSum = 0;
  for (let i = 0; i < left.length; i += 1) {
    const l = left[i];
    const r = right[i];
    if (!Number.isFinite(l + r)) bad += 1;
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    sum += l * l + r * r;
    part += (l * l + r * r) / 2;
    const one = keep * (small[0] + (l + r) / 2 - small[1]);
    const two = keep * (small[2] + one - small[0]);
    small[0] = one;
    small[1] = (l + r) / 2;
    small[2] = two;
    smallSum += two * two;
    if (i > 1) jump = Math.max(jump, Math.abs(l - 2 * left[i - 1] + left[i - 2]));
    if (i % rate === rate - 1) {
      loud.push(Math.round(10 * Math.log10(part / rate + 1e-12)));
      part = 0;
    }
  }
  let file = null;
  if (wav) {
    const data = new Int16Array(left.length * 2);
    for (let i = 0; i < left.length; i += 1) {
      data[i * 2] = Math.max(-1, Math.min(1, left[i])) * 32767;
      data[i * 2 + 1] = Math.max(-1, Math.min(1, right[i])) * 32767;
    }
    let text = '';
    const bytes = new Uint8Array(data.buffer);
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    file = btoa(text);
  }
  // What it is like: for eight octaves how loud it is, and how much it moves.
  const like = [60, 120, 240, 480, 960, 1920, 3840, 7680].flatMap((hz) => {
    const turn = (2 * Math.PI * hz) / rate;
    const width = Math.sin(turn) / 2;
    let [x1, x2, y1, y2, strength, size, before, moves] = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < left.length; i += 1) {
      const x = left[i] + right[i];
      const y = (width * (x - x2) + 2 * Math.cos(turn) * y1 - (1 - width) * y2) / (1 + width);
      [x2, x1, y2, y1] = [x1, x, y1, y];
      strength += y * y;
      size += (Math.abs(y) - size) * 0.001;
      if (i % 1024 === 0) {
        moves += Math.max(0, size - before);
        before = size;
      }
    }
    return [10 * Math.log10(strength / left.length + 1e-10), 12 * Math.log10(moves / seconds + 1e-7)];
  });
  const db = (v) => Math.round(200 * Math.log10(v + 1e-9)) / 10;
  return { peak: db(peak), rms: db(Math.sqrt(sum / left.length / 2)), small: db(Math.sqrt(smallSum / left.length)), jump: Math.round(jump * 1000) / 1000, bad, most, loud, file, like };
}, job);

function save(name, base64) {
  mkdirSync(WAV, { recursive: true });
  const data = Buffer.from(base64, 'base64');
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24);
  head.writeUInt32LE(44100 * 4, 28);
  head.writeUInt16LE(4, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  writeFileSync(join(WAV, `${name}.wav`), Buffer.concat([head, data]));
}

/** Two soundscapes closer than this sound alike. Before every visual had its own register most pairs were. */
const ALIKE = 0.7;
const problems = [];
const jobs = [];
const measure = (name, job, limits) => jobs.push({ name, job, limits });
const soundscapes = new Map();
function report({ name, job, limits: { quiet, loud, peak = -1, gap } }, { file, loud: perSecond, like, ...got }) {
  if (job.start && !job.clicks && !name.startsWith('scene')) soundscapes.set(name, { like, small: got.small, rms: got.rms });
  if (file) save(name.replace(/\W+/g, '-'), file);
  const wrong = [];
  if (got.bad) wrong.push('broken samples');
  if (got.small < quiet) wrong.push('too soft');
  if (got.rms > loud) wrong.push('too loud');
  if (got.peak > peak) wrong.push('distorted');
  // Three seconds in a row that are much softer than the rest: the music fell away between two looks.
  if (gap) perSecond.forEach((_, i) => i > 4 && i < perSecond.length - 2 && Math.max(...perSecond.slice(i, i + 3)) < got.rms - gap && wrong.push(`a gap at ${i} s`));
  if (wrong.length) problems.push(`${name}: ${wrong.join(', ')}`);
  console.log(`${wrong.length ? 'FAIL' : 'ok  '} ${name.padEnd(24)} loudness ${String(got.rms).padStart(6)}  on a small speaker ${String(got.small).padStart(6)}  peak ${String(got.peak).padStart(6)}  sharpest ${String(got.jump).padEnd(5)}  notes ${String(got.most).padStart(2)}  ${job.seconds > 15 ? perSecond.filter((_, i) => i % Math.ceil(job.seconds / 12) === 0).join(' ') : ''} ${wrong.join(', ')}`);
}

const visuals = await page.evaluate(async () => Object.keys((await import('/src/sound/soundscapes.js')).SOUNDSCAPES));
const world = { speed: 0.4, light: 0.5 };
// Soundscapes as they are after two minutes.
for (const visual of ONLY.length ? ONLY : visuals) {
  measure(visual, { visual, seconds: SECONDS, start: 120, world }, { quiet: -40, loud: -18 });
}
// Every kind of galaxy, and a tour past all of them.
const galaxies = await page.evaluate(async () => (await import('/src/galaxies.js')).GALAXIES.map(({ name }) => name));
if (!ONLY.length || ONLY.includes('galaxy')) {
  for (const name of galaxies) measure(`galaxy ${name}`, { visual: 'galaxy', seconds: SECONDS, start: 120, world: { ...world, galaxy: { name, near: 0.5 } } }, { quiet: -40, loud: -18 });
  measure('scene Galaxy Tour', { visual: 'galaxy', seconds: 60, start: 120, world, worlds: galaxies.slice(0, 6).map((name, i) => ({ at: i * 10, galaxy: { name, near: 0.5 } })) }, { quiet: -40, loud: -18 });
}
if (!ONLY.length || ONLY.includes('scenes')) {
  // What follows the picture, all of it at once, and the endless zoom at its normal and its highest speed.
  const all = (visual, scene) => ({ visual, seconds: 40, start: 120, world: { ...world, scenes: { [visual]: scene } } });
  measure('scene gears, every kind', all('gears', { planets: 1, ovals: 1, racks: 1, steam: 1, tick: 1 }), { quiet: -36, loud: -18 });
  measure('scene gears, drawn', all('gears', { planets: 0, ovals: 0, racks: 0, steam: 0, tick: 0, drawing: 1, metal: 0, paper: 1 }), { quiet: -40, loud: -18 });
  for (const kind of ['toy', 'computer', 'paper']) measure(`scene gears, ${kind}`, all('gears', { planets: 0.4, ovals: 0.3, racks: 0.3, steam: 0, tick: 0, jewels: 0, drawing: 0, metal: { toy: 0.4, computer: 0.25, paper: 0 }[kind], [kind]: 1 }), { quiet: -40, loud: -18 });
  measure('scene gardens at night', all('skygarden', { day: 0, night: 1, birds: 0, falls: 1, wind: 1, mill: 1, ships: 1, seeds: 1 }), { quiet: -37, loud: -18 });
  measure('scene town at night', all('gardentown', { day: 0, night: 1, birds: 0, water: 1, balloons: 1, lamps: 1, clouds: 1 }), { quiet: -37, loud: -18 });
  const events = Array.from({ length: 12 }, (_, i) => ({ at: 1 + i * 3, call: 'tower', with: [{ voice: i % 3, up: i % 4 !== 3, seconds: 6, pan: i % 2 ? 0.5 : -0.5 }] }));
  measure('scene city that grows', { ...all('skycity', { traffic: 1, lamps: 1 }), events }, { quiet: -36, loud: -18 });
  measure('scene jellyfish rising', { ...all('jelly', {}), events: [0.2, 0.6, 1].map((size, i) => ({ at: 3 + i * 8, call: 'swimIn', with: [{ size, pan: 0.4 }] })) }, { quiet: -36, loud: -18 });
  measure('scene shapes that melt', { visual: 'marble', seconds: 40, start: 120, world, events: [{ at: 2, call: 'melt', with: [{ from: 6, to: 9 }] }, { at: 21, call: 'melt', with: [{ from: 9, to: 14 }] }] }, { quiet: -40, loud: -18 });
  for (const [name, pace] of [['', 0.135], [' fast', 0.45], [' out', -0.135]]) measure(`endless zoom${name}`, { visual: null, seconds: 24, world: { ...world, visual: 'mandala', deep: { pace, twist: 0.05, main: 1, page: null } }, start: 0 }, { quiet: -48, loud: -18 });
}
if (!ONLY.length || ONLY.includes('show')) {
  // A Kiosk show: four looks after each other, each young when it comes on, and what Auto brings in.
  const { MOOD_SOUND } = await page.evaluate(async () => ({ MOOD_SOUND: (await import('/src/sound/showSound.js')).MOOD_SOUND }));
  problems.push(...await page.evaluate(async () => {
    const { MOODS, ENERGIES } = await import('/src/vibes.js');
    const { MOOD_SOUND: moods, ENERGY_SOUND } = await import('/src/sound/showSound.js');
    return [...MOODS.filter(({ id }) => !moods[id]), ...ENERGIES.filter(({ id }) => !ENERGY_SOUND[id])].map(({ id }) => `${id}: showSound.js says nothing about it`);
  }));
  const shows = { dreamy: ['smoke', 'jelly', 'lace', 'flow'], nature: ['landscape', 'aurora', 'water', 'frost'], space: ['orb', 'wormhole', 'aurora', 'tunnel'], cozy: ['smoke', 'mirrors', 'rain', 'frost'], elegant: ['marble', 'gem', 'ribbons', 'gears'], fresh: ['skygarden', 'sunwindow', 'mandala', 'kaleido'], playful: ['gears', 'metaballs', 'illusions', 'knot'], party: ['spectrum', 'kaleido', 'fireworks', 'spiro'], future: ['city', 'coderain', 'life', 'metaballs'], hypnotic: ['illusions', 'fractals', 'cyclic', 'reaction'] };
  for (const mood of Object.keys(MOOD_SOUND)) {
    const [visual, ...rest] = shows[mood];
    const energy = { dreamy: 'slow', space: 'slow', party: 'lively', playful: 'lively' }[mood] ?? 'medium';
    const worlds = [visual, ...rest].flatMap((each, i) => [0.15, 0.6, 1, 0.5].map((grown, k) => ({ at: i * 20 + k * 5, visual: each, grown })));
    const events = rest.map((_, i) => ({ at: 20 * (i + 1), call: 'changed', with: [{ visual: true }] })).concat([{ at: 8, call: 'joined', with: [{ comes: true, family: 'guest' }] }, { at: 35, call: 'joined', with: [{ comes: false, family: 'guest' }] }]);
    measure(`show ${mood}`, { visual, seconds: 80, world: { ...world, show: { mood, energy } }, worlds, events }, { quiet: -40, loud: -17, gap: 11 });
  }
  for (const comes of [true, false]) measure(`Auto ${comes ? 'brings in' : 'takes back'}`, { visual: 'marble', seconds: 9, volumes: {}, world, events: [{ at: 4.5, call: 'joined', with: [{ comes, family: 'guest' }] }] }, { quiet: -60, loud: -18, peak: -6 });
}
// The voice has something to say about every visual.
problems.push(...await page.evaluate(async (ids) => {
  const { invitationFor, momentLine } = await import('/src/sound/spokenLines.js');
  const plain = invitationFor('no such visual');
  return ids.filter((id) => invitationFor(id) === plain || invitationFor(id, 1) === invitationFor(id) || !momentLine('blooming', id)).map((id) => `${id}: a spoken line is missing`);
}, visuals));
problems.push(...await page.evaluate(async (names) => {
  const { momentLine } = await import('/src/sound/spokenLines.js');
  const { GALAXY_KINDS } = await import('/src/sound/galaxySounds.js');
  return names.filter((name) => !momentLine('galaxy', name) || !GALAXY_KINDS[name]).map((name) => `${name}: a sound or a spoken line is missing`);
}, galaxies));
const special = await page.evaluate(async () => (await import('/src/sound/clickSounds.js')).SPECIAL_CLICKS);
const kinds = await page.evaluate(async () => Object.values((await import('/src/sound/clickSounds.js')).CLICK_SOUNDS).filter((id) => id !== 'match'));
const oneClick = (extra) => ({ visual: null, seconds: 3, clicks: [{ at: 0, x: 0.6, y: 0.5, ...extra }] });
for (const visual of ONLY.length ? special.filter((id) => ONLY.includes(id)) : special) {
  measure(`click ${visual}`, oneClick({ visual, look: visual }), { quiet: -46, loud: -20 });
  measure(`click ${visual} (Calm)`, oneClick({ visual, look: visual, calm: true }), { quiet: -46, loud: -22, peak: -8 });
}
if (!ONLY.length) {
  // The six scenes: two or three visuals at once must not get louder or muddier than one.
  const on = (visual) => ({ visual, level: 1 });
  for (const [visual, ...layers] of [['aurora', 'city', 'water'], ['aurora', 'landscape', 'water'], ['fireworks', 'city', 'water'], ['particles', 'landscape'], ['orb', 'landscape'], ['mandala', 'water']]) {
    measure(`scene ${visual}+${layers.join('+')}`, { visual, seconds: 40, start: 120, world: { ...world, layers: layers.map(on) } }, { quiet: -36, loud: -19 });
  }
  // What happens on top, each by itself.
  const alone = (extra) => ({ visual: null, seconds: 6, ...extra });
  for (const air of ['snow', 'confetti', 'twinkle', 'lights', 'leak']) measure(`weather ${air}`, alone({ seconds: 24, world: { ...world, weather: { [air]: 1 } } }), { quiet: -52, loud: -26 });
  for (const air of ['snow', 'rain', 'confetti']) {
    for (const falls of ['toward', 'away']) measure(`${air} ${falls}`, alone({ seconds: 24, world: { ...world, weather: { [air]: 1, falls, lands: 1 } } }), { quiet: -52, loud: -24 });
  }
  const { MOVE_SOUNDS } = await page.evaluate(async () => ({ MOVE_SOUNDS: (await import('/src/sound/momentSounds.js')).MOVE_SOUNDS }));
  for (const kind of MOVE_SOUNDS) {
    const often = kind === 'typewriter' ? 20 : 3;
    measure(`text ${kind}`, alone({ seconds: 4, events: Array.from({ length: often }, (_, i) => ({ at: 0.25 + (i * 3) / often, call: 'move', with: [kind, { count: i * 4 + 1 }] })) }), { quiet: -54, loud: -24, peak: -6 });
  }
  measure('another visual', alone({ seconds: 4, events: [{ at: 0.25, call: 'changed', with: [{ visual: true }] }] }), { quiet: -48, loud: -24, peak: -8 });
  measure('another preset', alone({ seconds: 4, events: [{ at: 0.25, call: 'changed' }] }), { quiet: -50, loud: -24, peak: -8 });
  measure('a whole life', { visual: 'jelly', seconds: 40, world: { ...world, grown: 0.6 }, events: ['growing', 'blooming', 'old', 'resting'].map((stage, i) => ({ at: 7 + i * 8, call: 'lived', with: [{ type: 'stage', stage }] })).concat([{ at: 12, call: 'lived', with: [{ type: 'planted', x: 0.3, y: 0.4 }] }, { at: 38, call: 'lived', with: [{ type: 'born' }] }]) }, { quiet: -38, loud: -18 });
  for (const choice of kinds) measure(`click kind ${choice}`, oneClick({ choice }), { quiet: -46, loud: -20 });
  // Everything turned up, with weather, and rockets all over the place.
  const clicks = Array.from({ length: 60 }, (_, i) => ({ at: 4 + i * 0.25, x: (i * 0.37) % 1, y: (i * 0.23) % 1, visual: 'fireworks' }));
  measure('all at once', { visual: 'blocks', seconds: 20, start: 200, world: { ...world, weather: { rain: 1, wind: 1, snow: 1 }, full: 1, choir: 1 }, clicks, volumes: { volume: 100, scape: 100, clicks: 100, weather: 100 } }, { quiet: -30, loud: -5, peak: -0.8 });
}

// Several pages play at the same time; the report stays in order.
const answers = [];
let next = 0;
let shown = 0;
await Promise.all(pages.map(async (where) => {
  while (next < jobs.length) {
    const mine = next;
    next += 1;
    answers[mine] = await play(where, { ...jobs[mine].job, wav: Boolean(WAV) });
    for (; answers[shown]; shown += 1) report(jobs[shown], answers[shown]);
  }
}));

// Side by side: none much louder than the others, and no two alike.
const heard = [...soundscapes];
const middle = heard.map(([, { small }]) => small).sort((a, b) => a - b)[Math.floor(heard.length / 2)];
const pairs = [];
heard.forEach(([name, { like, small }], i) => {
  if (Math.abs(small - middle) > 3.5) problems.push(`${name}: ${small > middle ? 'louder' : 'softer'} than the others (${small}, the middle one is ${middle})`);
  for (const [other, { like: theirs }] of heard.slice(i + 1)) pairs.push([Math.sqrt(like.reduce((sum, v, k) => sum + (v - theirs[k]) ** 2, 0) / like.length), name, other]);
});
pairs.sort(([a], [b]) => a - b);
for (const [far, name, other] of pairs.filter(([d]) => d < ALIKE)) problems.push(`${name} and ${other} sound alike (${far.toFixed(2)})`);
if (pairs.length) console.log(`Most alike: ${pairs.slice(0, 4).map(([far, name, other]) => `${name} and ${other} ${far.toFixed(2)}`).join(', ')}`);
if (args.includes('--json')) writeFileSync(value('--json'), JSON.stringify(Object.fromEntries(heard.map(([name, { small, rms }]) => [name, [small, rms]]))));

await browser.close();
await server.close();
if (errors.length) problems.push(...errors);
console.log(problems.length ? `\n${problems.length} problems:\n${problems.join('\n')}` : '\nAll fine.');
process.exit(problems.length ? 1 : 0);
