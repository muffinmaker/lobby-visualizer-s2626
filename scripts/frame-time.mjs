#!/usr/bin/env node
/**
 * How long does one frame take? Compares two builds, and checks that they draw the same picture.
 * The fps check in qa.mjs stops at 60, so it can't show that a visual got lighter. This can.
 *
 *   npx vite build --outDir /tmp/before        # in the old version
 *   npx vite build --outDir /tmp/after         # in the new version
 *   QA_CHROME=… node scripts/frame-time.mjs --before /tmp/before --after /tmp/after
 *
 *   --set visuals     every visual with its normal settings (this is what you get without --set)
 *   --set effects     each effect on top of one light visual
 *   --set presets     every built-in preset
 *   --cases FILE      with --set effects: your own settings to try, as [["near", { "uZoom": 95 }], …]
 *   --on cave         with --set effects: on this visual
 *   --only orb,cave   only these visuals or effects
 *   --look            only compare the pictures, no times. These don't mind a busy computer, so:
 *   --part 1/4        do a quarter of the cases, and run four of these at once
 *   --size 1920x1080  picture size (the default)
 *   --pictures DIR    save the pictures of cases that differ
 *   --json FILE       save the numbers
 *
 * The page's own clock is stopped. Both builds draw exactly the same moments, in turns, so another
 * program that is busy on this computer slows both. Of each, the fastest round counts.
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const builds = [option('before'), option('after')].filter(Boolean).map((dir) => resolve(dir));
if (!builds.length) throw new Error('Say which builds to time: --before DIR --after DIR');
const [width, height] = option('size', '1920x1080').split('x').map(Number);
const only = option('only')?.split(',');
const set = option('set', 'visuals');
const pictures = option('pictures');
const look = args.includes('--look');
const [part, parts] = option('part', '1/1').split('/').map(Number);
const ROUNDS = Number(option('rounds', 4));
if (pictures) mkdirSync(pictures, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
function serve(dir) {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    const file = join(dir, path === '/' ? 'index.html' : path);
    if (!file.startsWith(dir) || !existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ server, url: `http://127.0.0.1:${server.address().port}` })));
}

/** On top of the normal settings of Kaleidoscope, a light visual: [name, settings, extra settings of the page]. */
const EFFECTS = [
  ['none', {}],
  ...['uVignette', 'uGrain', 'uChroma', 'uScanlines', 'uPosterize', 'uFxGlow', 'uFxEdges', 'uFxPixelate', 'uFxHalftone', 'uFxWarp', 'uFxGlitch',
    'uFx3dCloth', 'uFx3dFloor', 'uFx3dSway', 'uFxFisheye', 'uFx3dRelief', 'uFx3dGlasses',
    'uFxSnow', 'uFxRain', 'uFxConfetti', 'uFxSparkle', 'uFxBokeh', 'uFxLeak', 'uFxLightning',
    'uFxDither', 'uFxCrt', 'uFxVhs', 'uFxRollBar', 'uFxStatic', 'uFxOldFilm'].map((key) => [key, { [key]: 70 }]),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((n) => [`shape${n}`, { uFx3dShape: n }]),
  ...[6, 9, 14].map((n) => [`flow${n}`, { uFx3dShape: n, uFx3dFlow: 1, uFx3dStay: 0 }]),
  ...[1, 2, 3].map((n) => [`build${n}`, { uFx3dBuild: n }]),
  ...[1, 2, 3].map((n) => [`build${n}-high`, { uFx3dBuild: n, uFx3dHeight: 100, uFx3dBlock: 0 }]),
  ['build2-glasses', { uFx3dBuild: 2, uFx3dGlasses: 50 }],
  ['texture', { uSurfTexture: 3 }],
  ...['uFxSnow', 'uFxRain', 'uFxConfetti', 'uFxSparkle', 'uFxBokeh'].map((key) => [`${key}-deep`, { [key]: 70, uWxDepth: 100 }]),
  ...['uFxSnow', 'uFxRain', 'uFxConfetti', 'uFxSparkle', 'uFxBokeh'].map((key) => [`${key}-towards`, { [key]: 70, uWxFly: 1 }]),
  ['weather-all-towards', { uFxSnow: 70, uFxRain: 70, uFxConfetti: 70, uFxSparkle: 70, uFxBokeh: 70, uWxFly: 1 }],
  ['weather-all-deep', { uFxSnow: 70, uFxRain: 70, uFxConfetti: 70, uFxSparkle: 70, uFxBokeh: 70, uWxDepth: 100 }],
  ['weather-shapes', { uFxSnow: 70, uSnowShape: 1, uFxConfetti: 70, uConfShape: 5, uFxSparkle: 70, uTwinkleShape: 2, uFxBokeh: 70, uLightsShape: 4, uWxDepth: 60, uWxGlow: 50 }],
  ['rain-glass', { uFxRain: 70, uRainGlass: 70, uRainSplash: 70 }],
];

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.QA_CHROME || undefined,
  args: ['--ignore-gpu-blocklist'],
});
const servers = await Promise.all(builds.map(serve));
const pages = [];
for (const { url } of servers) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log('PAGE ERROR', error.message));
  page.on('console', (message) => (message.type() === 'error' || /INVALID/.test(message.text())) && !/404/.test(message.text()) && console.log('ERROR', message.text().slice(0, 1500)));
  await page.addInitScript(() => {
    localStorage.setItem('lobby-smooth-transitions-3', 'false');
    // The same "random" numbers in both builds.
    let seed = 1;
    window.__seed = (n) => { seed = n; };
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const real = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => real((now) => { if (!window.__hold) fn(now); });
  });
  await page.goto(`${url}/?qa`);
  await page.waitForFunction(() => window.__lobbyQA?.visualizer.frameId > 3);
  await page.evaluate(() => {
    window.__hold = true;
    const { visualizer: viz, presetManager } = window.__lobbyQA;
    viz.renderer.debug.checkShaderErrors = true;
    const gl = viz.renderer.getContext();
    const pixel = new Uint8Array(4);
    const wait = () => {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); // Frost Garden leaves its own there
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    };
    window.__start = ({ shader, preset, values = {} }) => {
      window.__seed(7);
      presetManager.setActiveShader(shader);
      const own = preset ? presetManager.presets.find((each) => each.name === preset && (each.shader ?? shader) === shader).values : {};
      const all = { ...presetManager.mergePresetValues(own, presetManager.defaultValues()), uPanX: 50, uPanY: 50, ...values };
      viz.clock.getDelta = () => 1 / 60;
      for (const [id, sim] of Object.entries(viz.sims)) { sim.dispose(); delete viz.sims[id]; }
      viz.setShader(shader, all);
      if (viz.currentShaderId !== shader) throw new Error('this visual did not load');
      viz.applyValues(all, { syncSmooth: true });
      viz.clearTrailBuffers();
      viz.camera = null;
      // The dots' places are picked while the page loads, when the builds may have used other random numbers.
      for (const mesh of Object.values(viz.meshes)) {
        const seeds = mesh.geometry.attributes.aSeed;
        if (!seeds) continue;
        for (let i = 0; i < seeds.array.length; i += 1) seeds.array[i] = i % 3 === 2 ? Math.random() : Math.random() * 2 - 1;
        seeds.needsUpdate = true;
      }
      viz.turnClock = undefined;
      viz.autoMouse = undefined;
      viz.trailFadeDue = 0;
      viz.animPhase = 12;
      viz.lastAnimSpeed = null;
      viz.frameId = 1000;
      for (const mesh of Object.values(viz.meshes)) delete mesh.userData.phase;
      for (let i = 0; i < 40; i += 1) viz.render();
      wait();
    };
    window.__draw = (frames) => {
      const begin = performance.now();
      for (let i = 0; i < frames; i += 1) viz.render();
      const cpu = performance.now() - begin;
      wait();
      return { all: (performance.now() - begin) / frames, cpu: cpu / frames };
    };
    window.__picture = () => {
      viz.render();
      const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
      const bytes = new Uint8Array(w * h * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); // Frost Garden leaves its own there
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      return { w, h, bytes };
    };
    window.__send = async () => {
      const { w, h, bytes } = window.__picture();
      const packed = new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip')));
      const data = new Uint8Array(await packed.arrayBuffer());
      let text = '';
      for (let i = 0; i < data.length; i += 32768) text += String.fromCharCode(...data.subarray(i, i + 32768));
      return { w, h, data: btoa(text) };
    };
  });
  pages.push(page);
}
console.log(await pages[0].evaluate(() => {
  const gl = window.__lobbyQA.visualizer.renderer.getContext();
  return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
}));

const { gunzipSync } = await import('node:zlib');
const picture = async (page) => {
  const { w, h, data } = await page.evaluate(() => window.__send());
  return { w, h, bytes: gunzipSync(Buffer.from(data, 'base64')) };
};

/** How different two pictures are: the average difference (0-255), and the share of pixels anyone could notice. */
function compare(a, b) {
  if (a.w !== b.w || a.h !== b.h) return { mean: 255, seen: 1, size: `${a.w}x${a.h} / ${b.w}x${b.h}` };
  let sum = 0;
  let seen = 0;
  for (let i = 0; i < a.bytes.length; i += 4) {
    const d = Math.max(Math.abs(a.bytes[i] - b.bytes[i]), Math.abs(a.bytes[i + 1] - b.bytes[i + 1]), Math.abs(a.bytes[i + 2] - b.bytes[i + 2]));
    sum += d;
    if (d > 8) seen += 1;
  }
  const n = a.bytes.length / 4;
  return { mean: sum / n, seen: seen / n };
}

async function savePicture(page, { w, h, bytes }, name) {
  const png = await page.evaluate(async ({ w, h, data }) => {
    const raw = Uint8ClampedArray.from(atob(data), (c) => c.charCodeAt(0));
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.putImageData(new ImageData(raw, w, h), 0, 0);
    const flip = new OffscreenCanvas(w, h);
    const f = flip.getContext('2d');
    f.scale(1, -1);
    f.drawImage(canvas, 0, -h);
    const out = new Uint8Array(await (await flip.convertToBlob({ type: 'image/png' })).arrayBuffer());
    let text = '';
    for (let i = 0; i < out.length; i += 32768) text += String.fromCharCode(...out.subarray(i, i + 32768));
    return btoa(text);
  }, { w, h, data: Buffer.from(bytes).map((v, i) => (i % 4 === 3 ? 255 : v)).toString('base64') });
  writeFileSync(join(pictures, `${name.replace(/[^\w-]+/g, '_')}.png`), Buffer.from(png, 'base64'));
}

const ids = await pages[0].evaluate(() => [...window.__lobbyQA.shaderIds]);
let cases;
// Own settings to try: a file with [["name", { "uZoom": 90 }], …], in the menu's own numbers.
const tries = option('cases') ? JSON.parse(readFileSync(option('cases'), 'utf8')) : EFFECTS;
if (set === 'effects') cases = tries.map(([name, values]) => ({ name, shader: option('on', 'kaleido'), values })).filter((each) => !only || only.includes(each.name));
else if (set === 'presets') {
  const names = await pages[0].evaluate((all) => all.map((id) => [id, window.__lobbyQA.presetNames(id)]), ids);
  cases = names.filter(([id]) => !only || only.includes(id)).flatMap(([id, list]) => list.map((preset) => ({ name: `${id}: ${preset}`, shader: id, preset })));
} else cases = ids.filter((id) => !only || only.includes(id)).map((id) => ({ name: id, shader: id }));

cases = cases.filter((_, i) => i % parts === part - 1);

const rows = [];
for (const { name, ...settings } of cases) {
  const row = { name };
  try {
    for (const page of pages) await page.evaluate((each) => window.__start(each), settings);
    const best = pages.map(() => ({ all: Infinity, cpu: Infinity }));
    const frames = pages.map(() => 10);
    for (let round = 0; round < (look ? 0 : ROUNDS + 1); round += 1) {
      for (const [i, page] of pages.entries()) {
        const time = await page.evaluate((n) => window.__draw(n), frames[i]);
        if (round === 0) {
          frames[i] = Math.max(8, Math.min(240, Math.round(120 / time.all))); // about an eighth of a second each
          continue;
        }
        best[i] = { all: Math.min(best[i].all, time.all), cpu: Math.min(best[i].cpu, time.cpu) };
      }
    }
    if (!look) {
      row.ms = best.map((each) => each.all);
      row.cpu = best.map((each) => each.cpu);
    }
    // The same moment in both, from a fresh start.
    if (pages.length > 1) {
      const shots = [];
      for (const page of pages) {
        await page.evaluate((each) => window.__start(each), settings);
        shots.push(await picture(page));
      }
      row.different = compare(...shots);
      if (pictures && row.different.seen > 0.0005) {
        await savePicture(pages[0], shots[0], `${name}-before`);
        await savePicture(pages[0], shots[1], `${name}-after`);
      }
    } else if (pictures) {
      const shot = await picture(pages[0]);
      await savePicture(pages[0], shot, name);
      const sum = [0, 0, 0];
      shot.bytes.forEach((v, i) => { if (i % 4 < 3) sum[i % 4] += v; });
      console.log('average red, green, blue:', sum.map((v) => (v / (shot.bytes.length / 4)).toFixed(1)).join(' '));
    }
  } catch (error) {
    row.error = error.message.split('\n')[0];
  }
  rows.push(row);
  const less = row.ms?.length > 1 ? `${((1 - row.ms[1] / row.ms[0]) * 100).toFixed(0).padStart(4)}% less` : '';
  const different = row.different ? `differs ${row.different.mean.toFixed(3)}, ${(row.different.seen * 100).toFixed(2)}% of pixels ${row.different.size ?? ''}` : '';
  console.log(`${name.padEnd(28)} ${(row.ms ?? []).map((ms) => `${ms.toFixed(2).padStart(6)} ms`).join('  ')}  ${less}  ${row.cpu ? `js ${row.cpu.map((ms) => ms.toFixed(2)).join('/')}` : ''}  ${different}${row.error ?? ''}`);
}
if (option('json')) writeFileSync(option('json'), JSON.stringify({ width, height, rows }, null, 1));
await browser.close();
for (const { server } of servers) server.close();
