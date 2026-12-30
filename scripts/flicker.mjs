#!/usr/bin/env node
/**
 * Which presets flicker? Counts how often parts of the picture go from dark to light and back.
 * More than 3 times a second over a quarter of the picture is unsafe for people with photosensitive
 * epilepsy; Calm should stay around once a second.
 *
 *   npm run build && npx vite preview --port 4830 &
 *   node scripts/flicker.mjs --port 4830 [--calm] [--only fractals,life] [--part 1/4]
 *
 *   --day 12-31   instead: every look of "Follow the time of day" on that date, in its colors of the day,
 *                 with the weather of the season and in full bloom (src/dayShow.js)
 *
 * Takes about 4 seconds a preset. Prints the worst first. Don't make the picture smaller: fine patterns
 * then shimmer between the pixels, which looks like flicker here and isn't there on a real screen.
 */
import { chromium } from 'playwright';
import { DAY_PARTS, dress, programme, seasonOf } from '../src/dayShow.js';

const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const only = option('only')?.split(',');
const [part, parts] = option('part', '1/1').split('/').map(Number);
const calm = args.includes('--calm');

const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || undefined, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
page.on('pageerror', (error) => console.log('PAGE ERROR', error.message));
await page.goto(`http://127.0.0.1:${option('port', 4830)}/?qa`);
await page.waitForFunction(() => window.__lobbyQA?.framesDrawn > 3, null, { timeout: 90000 });
const date = option('day') && new Date(new Date().getFullYear(), option('day').split('-')[0] - 1, option('day').split('-')[1], 12);
const season = date && seasonOf(date);
const looks = (date
  ? DAY_PARTS.flatMap((time) => programme(time, date, season).flatMap((item) => item.presets.map((name, look) => [item.visual, name, { part: time, item, look, round: 1, date, season }])))
  : await page.evaluate(() => window.__lobbyQA.presetManager.presets.map(({ shader, name }) => [shader, name])))
  .filter(([shader]) => !only || only.includes(shader))
  .filter((_, i) => i % parts === part - 1);
await page.evaluate((on) => {
  const q = window.__lobbyQA;
  q.presetManager.setSmoothTransitions(false);
  if (on) q.settings.setCalm(true);
}, calm);

const results = [];
for (const [shader, name, when] of looks) {
  const look = [shader, name];
  if (when) {
    const values = await page.evaluate(([id, preset]) => {
      const pm = window.__lobbyQA.presetManager;
      window.__lobbyQA.visualizer.lifeShow = { whole: true, from: 0.5, minutes: 4 };
      return pm.buildState(pm.presets.find((each) => each.shader === id && each.name === preset), false).values;
    }, look);
    look.push(dress(values, when), when.part.name);
  }
  results.push(await page.evaluate(async ([[shader, name, dressed, time], wait]) => {
    const q = window.__lobbyQA;
    q.presetManager.dress = dressed ? () => dressed : null;
    q.openVisual(shader);
    q.goToPreset(name);
    q.presetManager.dress = null;
    await new Promise((done) => setTimeout(done, wait));
    const [w, h, step] = [48, 27, 25]; // a swing counts from a tenth of the way between black and white
    const ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    const turnedAt = new Float32Array(w * h);
    const way = new Int8Array(w * h);
    const swings = new Uint16Array(w * h);
    let frames = 0;
    let white = 0;
    const start = performance.now();
    while (performance.now() - start < 3000) {
      await new Promise(requestAnimationFrame);
      ctx.drawImage(q.canvas, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);
      for (let i = 0; i < w * h; i += 1) {
        const light = 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];
        if (Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) > 225) white += 1;
        if (!frames) turnedAt[i] = light;
        else if ((light - turnedAt[i]) * way[i] > 0) turnedAt[i] = light;
        else if (Math.abs(light - turnedAt[i]) > step) {
          way[i] = Math.sign(light - turnedAt[i]);
          turnedAt[i] = light;
          swings[i] += 1;
        }
      }
      frames += 1;
    }
    const seconds = (performance.now() - start) / 1000;
    const sorted = swings.sort((a, b) => b - a);
    return { shader, name: time ? `${name} (${time})` : name, white: white / (w * h * frames), quarter: sorted[(w * h) >> 2] / 2 / seconds, tenth: sorted[Math.floor(w * h * 0.1)] / 2 / seconds, fps: frames / seconds };
  }, [look, calm ? 1800 : 600]));
}
await browser.close();
results.sort((a, b) => b.quarter - a.quarter || b.tenth - a.tenth);
console.log('times a second over a quarter | a tenth of the picture | how much of it is white');
for (const { shader, name, quarter, tenth, white, fps } of results) console.log(`${quarter.toFixed(1)} | ${tenth.toFixed(1)} | ${Math.round(white * 100)}%  ${shader} / ${name}  (${fps.toFixed(0)} fps)`);
