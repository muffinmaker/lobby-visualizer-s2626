#!/usr/bin/env node
/**
 * Do looks that people saved still look the same? Takes every built-in preset of an older version, and a
 * few with other settings, as if someone had saved them. Draws them there and in this version, and lists
 * the ones that differ.
 *
 *   git worktree add /tmp/old COMMIT; ln -s "$PWD/node_modules" /tmp/old/node_modules
 *   (cd /tmp/old && npx vite --port 4821 --strictPort) &   npx vite --port 4822 --strictPort &
 *   node scripts/saved-looks.mjs --old 4821 --new 4822
 *
 * Don't change a file of either version while it runs: the page would load again.
 *
 *   --only spiro,kaleido   only these visuals        --more 8         looks with other settings per visual (3)
 *   --extremes             instead: each of a visual's own sliders at both ends, and the pairs in PAIRS
 *   --weather              instead: 60 looks with weather, each effect in turn and its settings anywhere
 *   --part 1/4             a quarter of the looks    --pictures DIR   save the ones that differ
 *
 * Star Spin starts 40 seconds further on since Dec 2026, so what goes by the clock there (Twinkle, Rainbow,
 * Burst) shows as different. The stars of Kaleidoscope, Spirograph, Spiro Flow and Wormhole, and Flow Field's heart,
 * star, triangle and diamond were wrong before that, and are not kept. Reaction starts with more drops.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const ports = [option('old', 4821), option('new', 4822)];
const [p, ps] = option('part', '1/1').split('/').map(Number);
const R = Number(option('more', 3));
const only = option('only')?.split(',');
const dir = option('pictures');
if (dir) mkdirSync(dir, { recursive: true });
const extremes = args.includes('--extremes');
const weather = args.includes('--weather');
/** Settings that only show a difference together. On top of the first preset, like the single ones. */
const PAIRS = {
  tunnel: [
    { uWarp: 100, uDetail: 100 }, { uWarp: 100, uTwist: 100 }, { uTunnelShape: 4, uWarp: 100 }, { uTunnelShape: 3, uZoom: 95 },
    { uTunnelLights: 100, uTunnelEnd: 100 }, { uTunnelShine: 60, uZoom: 95 }, { uTunnelWormhole: 80, uZoom: 80 },
  ],
};

const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || undefined, args: ['--ignore-gpu-blocklist'] });
const pages = [];
for (const port of ports) {
  const page = await (await browser.newContext({ viewport: { width: 384, height: 216 } })).newPage();
  page.on('pageerror', (error) => console.log('PAGE ERROR', port, error.message));
  await page.addInitScript(() => {
    localStorage.setItem('lobby-smooth-transitions-3', 'false');
    // The same "random" numbers in both versions.
    let seed = 1;
    window.__seed = (n) => { seed = n; };
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const real = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => real((now) => { if (!window.__hold) fn(now); });
  });
  await page.goto(`http://127.0.0.1:${port}/?qa`);
  await page.waitForFunction(() => window.__lobbyQA?.visualizer.frameId > 3, null, { timeout: 90000 });
  await page.evaluate(async () => {
    window.__hold = true;
    window.maps = await import('/src/uniformMap.js');
    const { visualizer: viz, presetManager } = window.__lobbyQA;
    const gl = viz.renderer.getContext();
    const { upgradeSavedLook } = window.maps;
    window.__draw = ({ shader, values }) => {
      window.__seed(7);
      presetManager.setActiveShader(shader);
      const look = upgradeSavedLook ? upgradeSavedLook({ ...values }, shader) : values;
      const all = { ...presetManager.defaultValues(), ...look };
      viz.clock.getDelta = () => 1 / 60;
      for (const [id, sim] of Object.entries(viz.sims)) { sim.dispose(); delete viz.sims[id]; }
      viz.setShader(shader, all);
      viz.applyValues(all, { syncSmooth: true });
      viz.clearTrailBuffers();
      viz.camera = null;
      viz.turnClock = undefined;
      viz.autoMouse = undefined;
      viz.trailFadeDue = 0;
      if (viz.life) viz.life.strength = 0; // the one of the look before fades out slowly
      viz.animPhase = shader === 'starspin' && !upgradeSavedLook ? 52 : 12;
      viz.lastAnimSpeed = null;
      viz.frameId = 1000;
      for (const mesh of Object.values(viz.meshes)) delete mesh.userData.phase;
      for (let i = 0; i < 30; i += 1) viz.render();
      const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
      const bytes = new Uint8Array(w * h * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      let text = '';
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return { w, h, data: btoa(text) };
    };
  });
  pages.push(page);
}

/** The old version's presets, and some of them with half of the visual's own settings changed. */
const looks = (await pages[0].evaluate(({ more, extremes, weather, pairs }) => {
  const { shaderIds, presetManager } = window.__lobbyQA;
  const maps = Object.fromEntries(shaderIds.map((id) => [id, window.maps.getSpecMap(id)]));
  let seed = 5;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  if (weather) {
    const effects = ['uFxSnow', 'uFxRain', 'uFxConfetti', 'uFxSparkle', 'uFxBokeh', 'uFxLeak'];
    return Array.from({ length: 60 }, (_, n) => {
      const shader = shaderIds[(n * 7) % shaderIds.length];
      presetManager.setActiveShader(shader);
      const first = presetManager.getPresetsForShader(shader)[0];
      const changes = { [effects[n % 6]]: 80, uFxWind: Math.round(random() * 100) };
      if (n >= 6) { // the first six are the plain effects
        for (const [key, spec] of Object.entries(maps[shader])) {
          if (!/^u(Wx|Snow|Rain|Conf|Twinkle|Lights|Leak)[A-Z]/.test(key) || spec.min === undefined || random() < 0.5) continue;
          changes[key] = Math.round(spec.min + random() * (spec.max - spec.min));
        }
      }
      return {
        name: `${shader}: weather ${n + 1}`, shader, changes,
        values: { ...presetManager.mergePresetValues(first.values, presetManager.defaultValues()), ...changes },
      };
    });
  }
  return shaderIds.flatMap((shader) => {
    presetManager.setActiveShader(shader);
    const normal = presetManager.defaultValues();
    const presets = presetManager.getPresetsForShader(shader)
      .map((each) => ({ name: `${shader}: ${each.name}`, shader, values: { ...presetManager.mergePresetValues(each.values, normal) } }));
    const own = Object.keys(maps[shader]).filter((key) => shaderIds.filter((id) => maps[id][key]).length < shaderIds.length * 0.6
      && !/^u(Zoom|PanX|PanY|ObjectScale|OrbitCount|Scale)$/.test(key));
    if (extremes) {
      const single = [...own, 'uZoom'].filter((key) => maps[shader][key]?.max > 1 && maps[shader][key].kind !== 'palette')
        .flatMap((key) => [maps[shader][key].min, maps[shader][key].max].map((end) => ({ [key]: end })));
      return [...single, ...(pairs[shader] ?? [])].map((changes) => ({
        name: `${shader}: ${Object.entries(changes).map(([key, value]) => `${key.slice(1)} ${value}`).join(', ')}`,
        shader, values: { ...presets[0].values, ...changes },
      }));
    }
    const changed = Array.from({ length: more }, (_, n) => {
      const values = { ...presets[n % presets.length].values };
      const changes = {};
      for (const key of own) {
        const spec = maps[shader][key];
        if (random() < 0.5 || spec.min === undefined) continue;
        changes[key] = Math.round(spec.min + random() * (spec.max - spec.min));
      }
      return { name: `${shader}: changed ${n + 1}`, shader, values: { ...values, ...changes }, changes };
    });
    return [...presets, ...changed];
  });
}, { more: R, extremes, weather, pairs: PAIRS })).filter((look) => !only || only.includes(look.shader)).filter((_, i) => i % ps === p - 1);

async function save({ w, h, data }, name) {
  const url = await pages[0].evaluate(({ w, h, data }) => {
    const pixels = Uint8ClampedArray.from(atob(data), (c) => c.charCodeAt(0));
    const [upsideDown, canvas] = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: w, height: h }));
    for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
    upsideDown.getContext('2d').putImageData(new ImageData(pixels, w, h), 0, 0);
    const g = canvas.getContext('2d');
    g.scale(1, -1);
    g.drawImage(upsideDown, 0, -h);
    return canvas.toDataURL();
  }, { w, h, data });
  writeFileSync(`${dir}/${name.replace(/[^\w]+/g, '_')}.png`, Buffer.from(url.split(',')[1], 'base64'));
}

let different = 0;
for (const look of looks) {
  const shots = [];
  for (const page of pages) shots.push(await page.evaluate((each) => window.__draw(each), look));
  const [a, b] = shots.map((shot) => Buffer.from(shot.data, 'base64'));
  let seen = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 8) seen += 1;
  }
  const share = seen / (a.length / 4);
  if (share <= 0.001) continue;
  different += 1;
  console.log(`${look.name.padEnd(36)} ${(share * 100).toFixed(1)}% of pixels ${look.changes ? JSON.stringify(look.changes) : ''}`);
  if (dir) {
    await save(shots[0], `${look.name}-old`);
    await save(shots[1], `${look.name}-new`);
  }
}
console.log(`${looks.length} looks compared, ${different} differ`);
await browser.close();
