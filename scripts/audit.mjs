#!/usr/bin/env node
/**
 * Does everything do something? Goes through the presets and sliders the way a careful user would,
 * and measures the pictures. It finds what looks the same, what does nothing and what goes black or white.
 *
 *   node scripts/audit.mjs --set presets    every built-in preset: a sheet of small pictures for each visual,
 *                                           the pairs that look alike, and presets that are nearly black or white
 *   node scripts/audit.mjs --set sliders    every setting of every visual at 5 places from low to high
 *   node scripts/audit.mjs --set effects    the settings that every visual shares, on one visual (--on kaleido)
 *   node scripts/audit.mjs --set shared     Look & Colors on every visual: which of those sliders does nothing where
 *
 *   --only orb,cave   only these visuals
 *   --part 1/3        do a third of the visuals (run three at once)
 *   --out DIR         where the sheets and audit-….json go (default: audit-output)
 *
 * The page's clock is stopped and its random numbers are fixed, so the same settings always draw the same
 * picture: any difference comes from the setting. No graphics card needed. A slider that needs another one
 * first (Shape 3 needs 3 shapes) shows up as "nothing", so read the list with that in mind.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const set = option('set', 'presets');
const only = option('only')?.split(',');
const [part, parts] = option('part', '1/1').split('/').map(Number);
const out = resolve(option('out', 'audit-output'));
const W = 384;
const H = 216;
mkdirSync(out, { recursive: true });

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({
  root, logLevel: 'error', cacheDir: join(out, `.vite-${set}-${part}`),
  server: { port: 5300 + part * 7 + set.length, hmr: false, watch: null, host: '127.0.0.1' },
});
await server.listen();
const url = server.resolvedUrls.local[0];

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.QA_CHROME || undefined,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});

async function openPage() {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  page.setDefaultTimeout(120000);
  page.on('pageerror', (error) => console.log('PAGE ERROR', error.message));
  await page.addInitScript(() => {
    localStorage.setItem('lobby-smooth-transitions-3', 'false');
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
  await page.goto(`${url}?qa`);
  await page.waitForFunction(() => window.__lobbyQA?.visualizer.frameId > 3);
  await page.evaluate(async ([W, H]) => {
    window.__hold = true;
    const { visualizer: viz, presetManager } = window.__lobbyQA;
    const { SHADERS, GLOBAL_UNIFORMS } = await import('/src/shaders/index.js');
    const { POST_UNIFORMS, WEATHER_OWN_SECTIONS } = await import('/src/uniformSpecs.js');
    const weatherOf = Object.fromEntries(WEATHER_OWN_SECTIONS.flatMap(({ effect, specs }) => Object.keys(specs).map((key) => [key, effect])));
    const gl = viz.renderer.getContext();
    window.__specs = (shader, shared) => Object.entries(shared ? GLOBAL_UNIFORMS : shader ? SHADERS[shader].uniforms : { ...GLOBAL_UNIFORMS, ...POST_UNIFORMS })
      .filter(([, spec]) => typeof spec.value === 'number')
      .map(([key, { label, value, min, max, kind, extra }]) => ({
        key, label, value, min, max, kind, extra: Boolean(extra), needs: shader && !shared ? {} : needs(key),
      }));
    // What has to be on before this setting can show anything.
    const needs = (key) => {
      if (key.startsWith('uPal')) return { uPalette: 25 };
      if (key === 'uColorPhase') return { uColorMode: 2 };
      if (key.startsWith('uMir')) return { uFxMirror: 4 };
      if (key === 'uFxTileStyle') return { uFxTile: 3 };
      if (key === 'uFx3dTravel' || key === 'uFx3dTurnX' || key === 'uFx3dTurnY' || key === 'uFx3dShade') return { uFx3dShape: 1 };
      if (key === 'uFx3dFlow') return { uFx3dShape: 6, uFx3dStay: 0 };
      if (key === 'uFx3dStay') return { uFx3dShape: 6, uFx3dFlow: 1 };
      if (key === 'uFx3dHeight' || key === 'uFx3dBlock') return { uFx3dBuild: 1 };
      if (key.startsWith('uSurf') && key !== 'uSurfTexture') return { uSurfTexture: 1 };
      if (key === 'uFxBorder') return { uViewZoom: 20 };
      if (key.startsWith('uWxMine')) return { uFxSnow: 60, uWxColor: 11 };
      if (key.startsWith('uLeakMine')) return { uFxLeak: 70, uLeakColors: 5 };
      if (key.includes('Mine') && weatherOf[key]) return { [weatherOf[key]]: 70, [key.replace(/Mine.$/, 'Color')]: 11 };
      if (key === 'uWxLand') return { uFxSnow: 60, uFxConfetti: 60, uWxFly: 1 };
      if (key === 'uFxWind' || key.startsWith('uWx')) return { uFxSnow: 60, uFxConfetti: 60 };
      return weatherOf[key] ? { [weatherOf[key]]: 70 } : {};
    };
    const canvas = new OffscreenCanvas(W, H);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    window.__kept = {};
    /** Draw these settings from a fresh start and keep the picture under a name. */
    window.__shoot = (name, { shader, preset, values = {}, frames = 60 }) => {
      window.__seed(7);
      presetManager.setActiveShader(shader);
      const own = preset ? presetManager.presets.find((each) => each.name === preset && (each.shader ?? shader) === shader).values : {};
      const all = { ...presetManager.mergePresetValues(own, presetManager.defaultValues()), ...values };
      viz.clock.getDelta = () => 1 / 30;
      for (const [id, sim] of Object.entries(viz.sims)) { sim.dispose(); delete viz.sims[id]; }
      viz.setShader(shader, all);
      if (viz.currentShaderId !== shader) throw new Error('this visual did not load');
      viz.applyValues(all, { syncSmooth: true });
      viz.clearTrailBuffers();
      viz.camera = null;
      viz.turnClock = undefined;
      viz.autoMouse = undefined;
      viz.trailFadeDue = 0;
      viz.animPhase = 12;
      viz.lastAnimSpeed = null;
      viz.frameId = 1000;
      for (const mesh of Object.values(viz.meshes)) delete mesh.userData.phase;
      for (let i = 0; i < frames; i += 1) viz.render();
      const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
      const bytes = new Uint8Array(w * h * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      for (let i = 3; i < bytes.length; i += 4) bytes[i] = 255;
      const big = new OffscreenCanvas(w, h);
      big.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer), w, h), 0, 0);
      ctx.save();
      ctx.translate(0, H);
      ctx.scale(1, -1);
      ctx.drawImage(big, 0, 0, W, H);
      ctx.restore();
      const image = ctx.getImageData(0, 0, W, H);
      window.__kept[name] = image;
      let light = 0;
      let lights = 0;
      let white = 0;
      for (let i = 0; i < image.data.length; i += 4) {
        const y = 0.3 * image.data[i] + 0.59 * image.data[i + 1] + 0.11 * image.data[i + 2];
        light += y;
        lights += y * y;
        if (Math.min(image.data[i], image.data[i + 1], image.data[i + 2]) > 235) white += 1;
      }
      const n = W * H;
      return { light: light / n, spread: Math.sqrt(Math.max(0, lights / n - (light / n) ** 2)), white: white / n };
    };
    /** Average difference (0-255) and the share of pixels anyone could notice. */
    window.__compare = (a, b) => {
      const [x, y] = [window.__kept[a].data, window.__kept[b].data];
      let sum = 0;
      let seen = 0;
      for (let i = 0; i < x.length; i += 4) {
        const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2]));
        sum += d;
        if (d > 8) seen += 1;
      }
      return { mean: sum / (x.length / 4), seen: seen / (x.length / 4) };
    };
    /**
     * How alike two looks are to a person, 0-1, whatever moment they are at: how light and colorful the
     * picture is (a small histogram) and how fine its shapes are and which way they run.
     */
    window.__feel = (name) => {
      const { data } = window.__kept[name];
      const colors = new Float64Array(64);
      const shapes = new Float64Array(24);
      const grey = new Float32Array(W * H);
      for (let i = 0; i < W * H; i += 1) {
        const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
        colors[(r >> 6) * 16 + (g >> 6) * 4 + (b >> 6)] += 1 / (W * H);
        grey[i] = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
      }
      [1, 3, 8].forEach((step, s) => {
        for (let y = step; y < H - step; y += 2) {
          for (let x = step; x < W - step; x += 2) {
            const gx = grey[y * W + x + step] - grey[y * W + x - step];
            const gy = grey[(y + step) * W + x] - grey[(y - step) * W + x];
            shapes[s * 8 + (Math.floor(((Math.atan2(gy, gx) + Math.PI) / Math.PI) * 8) % 8)] += Math.hypot(gx, gy) / (W * H / 4);
          }
        }
      });
      return { colors: [...colors], shapes: [...shapes] };
    };
    window.__sheet = async (names, columns, scale = 1) => {
      const [w, h] = [Math.round(W * scale), Math.round(H * scale)];
      const sheet = new OffscreenCanvas(columns * w, Math.ceil(names.length / columns) * (h + 20));
      const c = sheet.getContext('2d');
      c.fillStyle = '#222';
      c.fillRect(0, 0, sheet.width, sheet.height);
      c.font = '13px sans-serif';
      names.forEach((name, i) => {
        const [x, y] = [(i % columns) * w, Math.floor(i / columns) * (h + 20)];
        ctx.putImageData(window.__kept[name], 0, 0);
        c.drawImage(canvas, x, y, w - 2, h);
        c.fillStyle = '#fff';
        c.fillText(name, x + 4, y + h + 14);
      });
      const bytes = new Uint8Array(await (await sheet.convertToBlob({ type: 'image/png' })).arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      window.__kept = {};
      return btoa(text);
    };
  }, [W, H]);
  return page;
}

const page = await openPage();
const ids = (await page.evaluate(() => [...window.__lobbyQA.shaderIds]))
  .filter((id) => !only || only.includes(id))
  .filter((_, i) => i % parts === part - 1);
const shoot = (name, settings) => page.evaluate(([n, s]) => window.__shoot(n, s), [name, settings]);
const compare = (a, b) => page.evaluate(([x, y]) => window.__compare(x, y), [a, b]);
const saveSheet = async (file, names, columns, scale) =>
  writeFileSync(join(out, file), Buffer.from(await page.evaluate(([n, c, s]) => window.__sheet(n, c, s), [names, columns, scale]), 'base64'));
const report = [];
const save = () => writeFileSync(join(out, `audit-${set}-${part}.json`), JSON.stringify(report, null, 1));
const round = (n, digits = 1) => Number(n.toFixed(digits));

/** The preset a visual opens on, so sliders are tried on a look people really see. */
const firstPreset = (id) => page.evaluate((s) => window.__lobbyQA.presetNames(s)[0], id);

if (set === 'presets') {
  for (const id of ids) {
    const names = await page.evaluate((s) => window.__lobbyQA.presetNames(s), id);
    const feels = [];
    for (const name of names) {
      const look = await shoot(name, { shader: id, preset: name, frames: 150 });
      feels.push(await page.evaluate((n) => window.__feel(n), name));
      report.push({ visual: id, preset: name, light: round(look.light), spread: round(look.spread), white: round(look.white, 3) });
      const odd = look.spread < 6 ? 'NEARLY EMPTY' : look.white > 0.35 ? 'MOSTLY WHITE' : look.light < 6 ? 'VERY DARK' : '';
      if (odd) console.log(`${id}: ${name}  ${odd}  light ${round(look.light)} spread ${round(look.spread)} white ${round(look.white, 2)}`);
    }
    for (let a = 0; a < names.length; a += 1) {
      for (let b = a + 1; b < names.length; b += 1) {
        const colors = feels[a].colors.reduce((sum, v, i) => sum + Math.min(v, feels[b].colors[i]), 0);
        const both = feels[a].shapes.reduce((sum, v, i) => sum + Math.min(v, feels[b].shapes[i]), 0);
        const all = feels[a].shapes.reduce((sum, v, i) => sum + Math.max(v, feels[b].shapes[i]), 0);
        const alike = { colors: round(colors, 2), shapes: round(both / (all || 1), 2) };
        report.push({ visual: id, pair: [names[a], names[b]], ...alike });
        if (alike.colors > 0.8 && alike.shapes > 0.8) console.log(`${id}: ${names[a]} ~ ${names[b]}  colors ${alike.colors} shapes ${alike.shapes}`);
      }
    }
    await saveSheet(`presets-${id}.png`, names, 4, 1);
    console.log(`${id}: ${names.length} presets`);
    save();
  }
} else {
  const visuals = set === 'effects' ? [option('on', 'kaleido')] : ids;
  for (const id of visuals) {
    const preset = await firstPreset(id);
    let specs = await page.evaluate(([s, shared]) => window.__specs(s, shared), [set === 'effects' ? null : id, set === 'shared']);
    if (set === 'effects') specs = specs.filter((_, i) => i % parts === part - 1);
    for (const { key, label, value, min, max, kind, extra, needs } of specs) {
      const steps = set === 'shared' ? [min, Math.round((min + max) / 2), max] : max - min <= 12
        ? Array.from({ length: max - min + 1 }, (_, i) => min + i)
        : [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(min + (max - min) * t));
      const looks = [];
      try {
        for (const step of steps) looks.push(await shoot(`${label ?? key} ${step}`, { shader: id, preset, values: { ...needs, [key]: step } }));
      } catch (error) {
        console.log(`${id} ${label ?? key}: ERROR ${error.message.split('\n')[0]}`);
        continue;
      }
      const names = steps.map((step) => `${label ?? key} ${step}`);
      const moves = [];
      for (let i = 1; i < names.length; i += 1) moves.push(round((await compare(names[i - 1], names[i])).mean, 2));
      const whole = Math.max(...moves);
      const notes = [];
      if (whole < 0.4) notes.push('NOTHING');
      else moves.forEach((move, i) => { if (move < Math.min(0.3, whole * 0.04)) notes.push(`dead ${steps[i]}-${steps[i + 1]}`); });
      looks.forEach((look, i) => {
        if (look.spread < 5) notes.push(`empty at ${steps[i]}`);
        else if (look.white > 0.5) notes.push(`white at ${steps[i]}`);
      });
      const row = { visual: id, preset, key, label, kind, extra, value, steps, moves, notes };
      report.push(row);
      if (notes.length) console.log(`${id.padEnd(10)} ${(label ?? key).padEnd(24)} ${key.padEnd(20)} ${JSON.stringify(moves)}  ${notes.join(', ')}`);
      if (option('pictures')) await saveSheet(`${set}-${id}-${key}.png`, names, Math.min(names.length, 6), 0.6);
      else await page.evaluate(() => { window.__kept = {}; });
    }
    console.log(`${id}: ${specs.length} settings tried`);
    save();
  }
}
await browser.close();
await server.close();
