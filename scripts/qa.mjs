#!/usr/bin/env node
/**
 * Quality check for the Lobby Visualizer.
 *
 *   npm run qa                     # build, test, compare FPS with qa/baseline.json
 *   npm run qa -- --update-baseline  # same, then save this run's FPS as the new baseline
 *   npm run qa -- --skip-build       # reuse dist/ from the last build
 *
 * Steps: vite build → vite preview → headless Chrome:
 *   1. every shader loads with no console errors, one screenshot each
 *   2. FPS per shader, compared with the saved baseline
 *   3. keyboard shortcuts, MIDI (fake controller), Performance and Kiosk mode smoke tests, text overlay settings,
 *      trail overlaps, presets leaving nothing over, key list, Instrument mode
 * Writes qa-output/<timestamp>/report.md, report.json and screenshots/.
 * Exit code 0 = pass, 1 = a check failed.
 *
 * Browser: uses QA_CHROME (path to a Chrome binary) if set, otherwise installed
 * Google Chrome, otherwise Playwright's own Chromium (npx playwright install chromium).
 */
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GemSim } from '../src/crystalSims.js';
import { SEED_STEPS } from '../src/seed.js';
import { createSurprise } from '../src/surprise.js';
import { readTracklist, songAt } from '../src/tracklist.js';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const UPDATE_BASELINE = args.includes('--update-baseline');
const SKIP_BUILD = args.includes('--skip-build');
const FPS_SECONDS = Number(argValue('--fps-seconds') ?? 3);
const FPS_WARN_DROP = 0.1; // 10% slower than baseline: warning
const FPS_FAIL_DROP = 0.2; // 20% slower than baseline: failure
const BLANK_CONTRAST = 3; // brightness spread below this counts as a blank screen
const PORT = await freePort(Number(argValue('--port') ?? 4179));
/** `npm run qa:gpu`: draw with the computer's own graphics chip instead of software. Its speeds have their own baseline. */
const REAL_GPU = process.argv.includes('--gpu');
const BASELINE_PATH = join(ROOT, 'qa', REAL_GPU ? 'baseline-gpu.json' : 'baseline.json');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const OUT = join(ROOT, 'qa-output', stamp);
const SHOTS = join(OUT, 'screenshots');
mkdirSync(SHOTS, { recursive: true });

function argValue(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

/** The wanted port, or the next free one: on a busy port this would test another thread's build. */
async function freePort(wanted) {
  for (let port = wanted; port < wanted + 50; port += 1) {
    const free = await new Promise((done) => {
      const probe = createServer();
      probe.once('error', () => done(false));
      probe.listen(port, '127.0.0.1', () => probe.close(() => done(true)));
    });
    if (free) return port;
  }
  throw new Error(`No free port from ${wanted} up`);
}

const results = { startedAt: new Date().toISOString(), checks: [], shaders: {}, fps: {}, warnings: [] };
let failed = false;
function check(name, ok, detail = '') {
  results.checks.push({ name, ok, detail });
  if (!ok) failed = true;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Surprise me: what it picks (no browser) ----------
{
  const looks = ['Emerald Columns', 'Green Fire', 'Melting Rings', 'Mine'];
  const visuals = [...Array(14).keys()].map(String);
  const surprise = createSurprise();
  const problems = new Set();
  const before = ['0'];
  for (let i = 0; i < 2000; i += 1) {
    const { visual, preset, palette } = surprise({
      visuals,
      now: before.at(-1),
      presetsOf: () => looks.map((name) => ({ name, values: { uPalette: 29 }, saved: name === 'Mine' })),
    });
    if (before.slice(-10).includes(visual)) problems.add('a visual comes back within ten');
    if ((palette === null) !== (preset.name !== 'Melting Rings')) problems.add(`${preset.name} gets ${palette === null ? 'no new' : 'new'} colors`);
    if (palette === 29) problems.add('the new colors are the old ones');
    before.push(visual);
  }
  check('Surprise me: ten visuals before one comes back, and looks named after a color keep it', !problems.size, [...problems].join('; '));
}

// ---------- Crystal 3D: how long it grows (only numbers, no browser) ----------
{
  const problems = [];
  const secondsOf = {};
  for (const keep of [0, 0.6, 1]) {
    const settings = { uSpeed: 0.06, uSpin: 0, uGrowTime: 27, uGrownStay: 15, uMineral: 0, uStoneCount: 11, uFan: 0.8, uVariety: 0.55, uUneven: 0.3, uCorners: 0.35, uLength: 0.42, uGemKeep: keep };
    const uniforms = Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, { value }]));
    const sim = new GemSim();
    sim.grown = 0;
    // Faces that quartz doesn't have are far away (100000): they don't count.
    const size = () => sim.reach.slice(0, 55).flatMap((each) => each.toArray()).filter((far) => far < 1e4).reduce((sum, far) => sum + far, 0);
    let seconds = 0;
    let before = 0;
    while (sim.phase === 'grow' && seconds < 900) {
      sim.step(0.1, { uniforms }, seconds);
      seconds += 0.1;
      if (Math.round(seconds * 10) % 100) continue;
      if (!(size() > before * 1.002)) problems.push(`Keep growing ${keep * 100}: stands still at ${Math.round(seconds)} s`);
      before = size();
    }
    secondsOf[keep] = Math.round(seconds);
  }
  if (Math.abs(secondsOf[0] - 27) > 1 || secondsOf[0.6] < 180 || secondsOf[1] < 300) problems.push(`seconds: ${JSON.stringify(secondsOf)}`);
  check('Crystal 3D: Keep growing makes it grow for minutes without standing still', problems.length === 0, problems.slice(0, 3).join('; ') || Object.values(secondsOf).join(', ') + ' s');
}

// ---------- 1. build ----------
if (!SKIP_BUILD) {
  const build = spawnSync('npx', ['vite', 'build'], { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' });
  check('Build (vite build)', build.status === 0, build.status === 0 ? '' : (build.stderr || build.stdout).slice(-800));
  if (build.status !== 0) finish();
}

// ---------- 2. serve the build ----------
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
  cwd: ROOT,
  stdio: ['ignore', 'pipe', 'pipe'],
});
const base = `http://127.0.0.1:${PORT}`;
for (let i = 0; i < 60; i += 1) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {
    /* not up yet */
  }
  await sleep(250);
}

// ---------- 3. browser ----------
function launchOptions() {
  const common = {
    headless: true,
    args: [
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
      ...(REAL_GPU ? ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] : ['--enable-unsafe-swiftshader']),
    ],
  };
  if (process.env.QA_CHROME) return { ...common, executablePath: process.env.QA_CHROME };
  const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (existsSync(macChrome)) return { ...common, executablePath: macChrome };
  if (existsSync('/usr/bin/google-chrome')) return { ...common, executablePath: '/usr/bin/google-chrome' };
  return common;
}

let browser;
try {
  browser = await chromium.launch(launchOptions());
  results.browser = browser.version();
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });

  // Fake Web MIDI controller: the page sees one input; window.__qaMidiSend([status, d1, d2]) plays a message.
  // Most checks look at the picture right after a change, so blending is off here. It has its own checks.
  await context.addInitScript(() => {
    try {
      localStorage.setItem('lobby-smooth-transitions-3', localStorage.getItem('lobby-smooth-transitions-3') ?? 'false');
    } catch { /* about:blank */ }
    const listeners = [];
    const input = {
      id: 'qa-midi',
      name: 'QA Controller',
      set onmidimessage(fn) {
        listeners[0] = fn;
      },
      get onmidimessage() {
        return listeners[0] || null;
      },
    };
    // And a fake Launchkey Mini MK3: __qaLaunchkey.keys / .daw send from its two ports, .lights is what it was sent.
    const keys = { id: 'lk-keys', name: 'Launchkey Mini MK3 MIDI Port' };
    const daw = { id: 'lk-daw', name: 'Launchkey Mini MK3 DAW Port' };
    const lights = [];
    const dawOut = { id: 'lk-out', name: daw.name, state: 'connected', send: (bytes) => lights.push([...bytes]) };
    window.__qaLaunchkey = {
      lights,
      keys: (...bytes) => keys.onmidimessage?.({ data: new Uint8Array(bytes) }),
      daw: (...bytes) => daw.onmidimessage?.({ data: new Uint8Array(bytes) }),
    };
    // And a fake Korg minilogue xd: __qaMinilogue.panel plays it, .din is something plugged into its MIDI IN.
    const xd = { id: 'xd', name: 'minilogue xd KBD/KNOB' };
    const xdDin = { id: 'xd-din', name: 'minilogue xd MIDI IN' };
    window.__qaMinilogue = {
      panel: (...bytes) => xd.onmidimessage?.({ data: new Uint8Array(bytes) }),
      din: (...bytes) => xdDin.onmidimessage?.({ data: new Uint8Array(bytes) }),
    };
    const inputs = new Map([['qa-midi', input], ['lk-keys', keys], ['lk-daw', daw], ['xd', xd], ['xd-din', xdDin]]);
    navigator.requestMIDIAccess = async () => ({ inputs, outputs: new Map([['lk-out', dawOut]]), onstatechange: null });
    window.__qaMidiSend = (bytes) => listeners[0]?.({ data: new Uint8Array(bytes) });
  });

  const page = await context.newPage();
  let errors = [];
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    // The site has no favicon; the browser's automatic request for it is not an app error.
    if (/favicon\.ico$/.test(msg.location()?.url || '')) return;
    errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  const takeErrors = () => {
    const e = errors;
    errors = [];
    return e;
  };

  await page.goto(`${base}/?qa`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__lobbyQA, null, { timeout: 20000 });
  await sleep(2000);
  check('Page loads', true);
  const startupErrors = takeErrors();
  check('No console errors at startup', startupErrors.length === 0, startupErrors.slice(0, 3).join(' | '));

  // Hide the menu and hint so screenshots show the picture.
  if (await page.evaluate(() => window.__lobbyQA.menuVisible)) await page.keyboard.press('KeyH');
  await sleep(300);

  // Standard deviation of brightness in a screenshot, worked out in the page so no image library is needed.
  const imageContrast = (png) =>
    page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 90;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let sum = 0;
      let sq = 0;
      const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) {
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        sum += l;
        sq += l * l;
      }
      const mean = sum / n;
      return Math.sqrt(Math.max(0, sq / n - mean * mean));
    }, png.toString('base64'));

  const measureFps = (seconds) =>
    page.evaluate(
      (ms) =>
        new Promise((done) => {
          let frames = 0;
          const t0 = performance.now();
          const step = (t) => {
            frames += 1;
            if (t - t0 < ms) requestAnimationFrame(step);
            else done((frames * 1000) / (t - t0));
          };
          requestAnimationFrame(step);
        }),
      seconds * 1000,
    );

  await page.evaluate(() => window.__lobbyQA.controllers().filter((c) => c._name === 'Smooth changes').forEach((c) => c.setValue(false)));

  // ---------- shaders: load, screenshot, FPS ----------
  const shaderIds = await page.evaluate(() => window.__lobbyQA.shaderIds);
  for (const id of shaderIds) {
    await page.evaluate((s) => window.__lobbyQA.openVisual(s), id); // the way a person opens it
    await sleep(1500);
    const active = await page.evaluate(() => window.__lobbyQA.shader);
    // Some modes fade in, so give a dark frame up to ~6 s before calling it blank.
    let contrast = 0;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const shot = await page.screenshot({ path: join(SHOTS, `${id}.png`) });
      contrast = await imageContrast(shot);
      if (contrast >= BLANK_CONTRAST) break;
      await sleep(1500);
    }
    const fps = await measureFps(FPS_SECONDS);
    const errs = takeErrors();
    results.shaders[id] = { active: active === id, errors: errs, fps: Math.round(fps * 10) / 10, contrast };
    results.fps[id] = results.shaders[id].fps;
    check(`Shader ${id} loads cleanly`, active === id && errs.length === 0, errs.slice(0, 2).join(' | '));
    check(`Shader ${id} draws a picture (not a blank screen)`, contrast >= BLANK_CONTRAST, `contrast ${contrast.toFixed(1)}`);
  }

  // ---------- FPS vs baseline ----------
  const baseline = existsSync(BASELINE_PATH) ? JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) : null;
  if (baseline?.fps) {
    const rows = [];
    for (const [id, fps] of Object.entries(results.fps)) {
      const was = baseline.fps[id];
      if (!was) continue;
      const drop = (was - fps) / was;
      rows.push({ id, was, now: fps, drop });
      if (drop > FPS_WARN_DROP && drop <= FPS_FAIL_DROP) results.warnings.push(`${id}: ${was} → ${fps} fps`);
    }
    const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
    const medDrop = median(rows.map((r) => r.drop));
    const worst = rows.filter((r) => r.drop > FPS_FAIL_DROP);
    results.fpsCompare = { rows, medianDrop: medDrop, sameMachine: baseline.machine === machineId() };
    check(
      'FPS not more than 20% below baseline',
      worst.length === 0,
      worst.map((r) => `${r.id} ${r.was}→${r.now}`).join(', ') || `median change ${(-medDrop * 100).toFixed(1)}%`,
    );
    if (!results.fpsCompare.sameMachine) results.warnings.push('Baseline was recorded on another machine, so FPS numbers are not comparable.');
  } else {
    results.warnings.push('No FPS baseline yet. Run with --update-baseline to save one.');
  }

  // ---------- keyboard shortcuts ----------
  await page.evaluate((s) => window.__lobbyQA.setShader(s), shaderIds[0]);
  await sleep(500);
  takeErrors();
  const qa = (expr, arg) => page.evaluate(expr, arg);
  // Menu starts hidden (H was pressed before the screenshots).
  const hiddenAtStart = !(await qa(() => window.__lobbyQA.menuVisible));
  await page.keyboard.press('Space');
  await sleep(450); // past the double-space window
  check('Space opens the menu', hiddenAtStart && (await qa(() => window.__lobbyQA.menuVisible)));
  await page.keyboard.press('KeyH');
  await sleep(300);
  check('H hides the menu', !(await qa(() => window.__lobbyQA.menuVisible)));

  // H again: everything back with the history; a third time: only the history goes.
  const hud = () => qa(() => [window.__lobbyQA.menuVisible, window.__lobbyQA.history.shown]);
  await page.keyboard.press('KeyH');
  const hudBack = await hud();
  await page.keyboard.press('KeyH');
  const hudPlain = await hud();
  // N: columns with everything open, and back to what was open before.
  const openFolders = () => qa(() => window.__lobbyQA.openFolderCount);
  const foldersBefore = await openFolders();
  await page.keyboard.press('KeyN');
  await sleep(500);
  const inColumns = await qa(() => {
    const list = document.querySelector('.lil-gui.root.menu-columns > .children');
    const lefts = [...(list?.querySelectorAll('.controller') ?? [])].filter((row) => row.offsetParent).map((row) => Math.round(row.getBoundingClientRect().left / 100));
    return { columns: new Set(lefts).size, sideways: list ? list.scrollWidth - list.clientWidth : -1 };
  });
  const foldersOpen = await openFolders();
  await page.keyboard.press('KeyN');
  await sleep(500);
  check(
    'H shows the history the second time; N shows the menu in columns and puts it back',
    String(hudBack) === 'true,true' && String(hudPlain) === 'true,false' && inColumns.columns >= 3 && inColumns.sideways <= 1
      && foldersOpen > foldersBefore && (await openFolders()) === foldersBefore && !(await qa(() => window.__lobbyQA.columnsOn)),
    JSON.stringify({ hudBack, hudPlain, inColumns, foldersBefore, foldersOpen }),
  );

  // Reset all: normal values everywhere, and one undo brings everything back.
  const resetAll = await qa(async () => {
    const { state, resetAll: reset } = window.__lobbyQA;
    const row = (name) => [...document.querySelectorAll('.lil-gui .controller')].find((el) => el.querySelector('.name')?.textContent === name);
    const type = (name, value) => {
      const input = row(name).querySelector('input:not([type=checkbox])');
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
    };
    type('Quality', 50);
    type('Menu opacity', 60);
    type('Speed', 77);
    const read = () => [state.qualityStep, state.menuOpacity, state.uSpeed].join();
    const before = read();
    const did = reset();
    const after = read();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', key: 'z', ctrlKey: true, bubbles: true }));
    await new Promise((done) => setTimeout(done, 300));
    const undone = read();
    reset();
    return { before, did, after, undone, history: window.__lobbyQA.history.el.childElementCount };
  });
  check(
    'Reset all puts everything back, and one Ctrl+Z undoes it',
    resetAll.did && resetAll.before === '50,60,77' && /^100,30,(?!77)/.test(resetAll.after) && resetAll.undone === resetAll.before,
    JSON.stringify(resetAll),
  );
  await page.keyboard.press('KeyH');
  await sleep(300);

  await page.keyboard.press('Shift+Slash');
  await sleep(300);
  const tutOpen = await qa(() => window.__lobbyQA.tutorialOpen);
  await page.keyboard.press('Escape');
  await sleep(300);
  check('? opens the tutorial and Esc closes it', tutOpen && !(await qa(() => window.__lobbyQA.tutorialOpen)));

  const hueBefore = await qa(() => JSON.stringify(window.__lobbyQA.state));
  for (const key of ['KeyZ', 'KeyC', 'KeyX', 'KeyB']) {
    await page.keyboard.press(key);
    await sleep(250);
  }
  check('Z / C / X / B change settings', (await qa(() => JSON.stringify(window.__lobbyQA.state))) !== hueBefore);

  for (const key of ['KeyR', 'KeyM', 'BracketRight', 'BracketLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft']) {
    await page.keyboard.press(key);
    await sleep(200);
  }
  await sleep(800);
  const keyErrors = takeErrors();
  check('Other shortcuts run with no errors (R M [ ] arrows)', keyErrors.length === 0, keyErrors.slice(0, 3).join(' | '));

  // ---------- Performance mode ----------
  await page.keyboard.press('KeyP');
  await sleep(300);
  const perfOn = await qa(() => window.__lobbyQA.performanceOn);
  const perfFps = await measureFps(4);
  await page.screenshot({ path: join(SHOTS, '_performance-mode.png') });
  await page.keyboard.press('KeyP');
  await sleep(300);
  const perfOff = !(await qa(() => window.__lobbyQA.performanceOn));
  const perfErrors = takeErrors();
  check('P turns Performance mode on and off', perfOn && perfOff);
  check('Performance mode renders with no errors', perfFps > 0 && perfErrors.length === 0, `${perfFps.toFixed(1)} fps ${perfErrors.slice(0, 2).join(' | ')}`);

  // ---------- Kiosk mode + idle cursor ----------
  await page.mouse.move(400, 300);
  await sleep(200);
  const cursorShown = !(await qa(() => window.__lobbyQA.cursorHidden));
  await sleep(3400);
  const cursorHid = await qa(() => window.__lobbyQA.cursorHidden);
  await page.mouse.move(420, 320);
  await sleep(100);
  const cursorBack = !(await qa(() => window.__lobbyQA.cursorHidden));
  check('Mouse pointer hides after 3 still seconds and comes back on move', cursorShown && cursorHid && cursorBack);
  const pauseBefore = await qa(() => window.__lobbyQA.state.pauseWhenInactive);
  await page.keyboard.press('KeyK'); // the questions, with an answer picked
  const asked = await page.locator('.kiosk-setup').isVisible();
  await page.keyboard.press('KeyK');
  await sleep(400);
  const kioskState = await qa(() => ({
    on: window.__lobbyQA.kioskOn,
    perf: window.__lobbyQA.performanceOn,
    pause: window.__lobbyQA.state.pauseWhenInactive,
    menu: window.__lobbyQA.menuVisible,
  }));
  await page.keyboard.press('KeyK');
  await sleep(400);
  const kioskAfter = await qa(() => ({
    on: window.__lobbyQA.kioskOn,
    perf: window.__lobbyQA.performanceOn,
    pause: window.__lobbyQA.state.pauseWhenInactive,
  }));
  const kioskErrors = takeErrors();
  check(
    'K asks for the vibe, K again turns Kiosk on (Performance on, never pause, menu hidden) and off again',
    asked && kioskState.on && kioskState.perf && kioskState.pause === false && !kioskState.menu
      && !kioskAfter.on && !kioskAfter.perf && kioskAfter.pause === pauseBefore && kioskErrors.length === 0,
    `${JSON.stringify(kioskState)} -> ${JSON.stringify(kioskAfter)} ${kioskErrors.slice(0, 2).join(' | ')}`,
  );

  // The moods of a Kiosk show name presets that exist, and what plays a few at a time goes home again.
  const vibeProblems = await page.evaluate(async () => {
    const q = window.__lobbyQA;
    const wrong = q.MOODS.flatMap(({ id, plays }) => plays.flatMap(([visual, names]) => names
      .filter((name) => !q.presetNames(visual).includes(name)).map((name) => `${id}: no ${visual}/${name}`)));
    const list = q.vibePlan.playlist({ moods: ['everything'] });
    if (list.some((line, i) => i && line.visual === list[i - 1].visual)) wrong.push('a visual twice after each other');
    const before = JSON.stringify(q.values());
    const few = q.controllers().find((row) => row.property === 'autoFew');
    few.setValue(true);
    let most = 0;
    for (let i = 0; i < 600; i += 1) {
      const next = q.fewAtATime.update(0.1);
      if (next) q.settings.applyDrift(next);
      most = Math.max(most, q.fewAtATime.voices.length);
    }
    if (most < 2 || most > 5) wrong.push(`${most} sliders at a time`);
    few.setValue(false);
    if (JSON.stringify(q.values()) !== before) wrong.push('the sliders did not go back');
    return wrong;
  });
  check('Kiosk moods play presets that exist, and Auto, a few at a time puts the sliders back', vibeProblems.length === 0, vibeProblems.slice(0, 4).join(', '));

  // ---------- MIDI ----------
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('lobby-midi-on')));
  await page.waitForFunction(() => window.__lobbyQA.midiEnabled, null, { timeout: 5000 }).catch(() => {});
  check('MIDI turns on with a controller present', await qa(() => window.__lobbyQA.midiEnabled));
  const zoomBefore = await qa(() => window.__lobbyQA.state.uZoom);
  await page.evaluate(() => window.__qaMidiSend([0xb0, 21, 127]));
  await sleep(150);
  await page.evaluate(() => window.__qaMidiSend([0xb0, 21, 0]));
  await sleep(300);
  check('MIDI knob (CC 21) moves Zoom', (await qa(() => window.__lobbyQA.state.uZoom)) !== zoomBefore);
  await page.evaluate(() => window.__qaMidiSend([0x90, 39, 100]));
  await sleep(300);
  const midiPerf = await qa(() => window.__lobbyQA.performanceOn);
  await page.evaluate(() => window.__qaMidiSend([0x90, 39, 100]));
  await sleep(300);
  check('MIDI pad (note 39) toggles Performance mode', midiPerf && !(await qa(() => window.__lobbyQA.performanceOn)));
  // Mapping: add a row, learn a new knob, point it at a choice list, then remove the row.
  const midiMapping = await page.evaluate(async () => {
    const wait = () => new Promise((r) => setTimeout(r, 100));
    const qa = window.__lobbyQA;
    const folder = [...document.querySelectorAll('.lil-gui .midi-map .lil-gui')][0];
    const rows = () => [...folder.querySelectorAll('.midi-row')];
    const before = rows().length;
    folder.querySelector('.controller.function button').click();
    const added = rows().length === before + 1;
    window.__qaMidiSend([0xb0, 77, 64]);
    const learned = rows().at(-1).querySelector('.name').textContent === 'CC 77';
    const row = () => qa.controllers().find((c) => c.domElement === rows().at(-1));
    const start = qa.state.uColorMode;
    row().setValue('uColorMode');
    window.__qaMidiSend([0xb0, 77, 127]);
    await wait();
    const last = qa.state.uColorMode;
    window.__qaMidiSend([0xb0, 77, 0]);
    await wait();
    const choice = last !== qa.state.uColorMode;
    qa.setValue('uColorMode', start);
    rows().at(-1).querySelector('.midi-remove').click();
    return { added, learned, choice, removed: rows().length === before };
  });
  check('MIDI rows can be added, learned, mapped and removed', Object.values(midiMapping).every(Boolean), JSON.stringify(midiMapping));
  // A turned knob shows in the fps line, and an open menu opens the right section and lights the row up.
  await qa(() => window.__lobbyQA.openMenu());
  const midiShown = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const folders = [...document.querySelectorAll('.lil-gui .lil-gui')];
    const open = folders.filter((el) => !el.classList.contains('closed'));
    open.forEach((el) => el.querySelector(':scope > .title').click());
    await wait(500);
    window.__qaMidiSend([0xb0, 26, 100]);
    await wait(900);
    const line = document.getElementById('perf-readout').textContent;
    const row = document.querySelector('.midi-moved');
    const box = row?.getBoundingClientRect();
    const seen = Boolean(box?.height && row.contains(document.elementFromPoint(box.left + 10, box.top + box.height / 2)));
    window.__qaMidiSend([0xb0, 26, 64]);
    await wait(3400);
    return {
      line: line.startsWith('Contrast: 79'),
      seen,
      gone: !document.querySelector('.midi-moved') && !document.querySelector('.midi-note'),
    };
  });
  check('A MIDI knob shows in the fps line and lights up in the menu', Object.values(midiShown).every(Boolean), JSON.stringify(midiShown));
  // The ready-made Launchkey layout.
  const layout = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const qa = window.__lobbyQA;
    const { keys, daw, lights } = window.__qaLaunchkey;
    const line = () => document.getElementById('perf-readout').textContent;
    const press = (...bytes) => { daw(...bytes, 127); daw(...bytes, 0); };
    const out = { dawMode: lights[0]?.join() === '159,12,127' };
    press(0x90, 96 + 4); // fifth pad: Effects
    press(0x90, 112 + 2); // third section inside it: Post Effects
    await wait(300);
    out.section = line().startsWith('Post Effects: Vignette');
    out.pulses = lights.some(([status, note]) => status === 0x92 && note === 100);
    const grain = qa.state.uGrain;
    daw(0xbf, 22, 60);
    out.noJump = qa.state.uGrain === grain;
    daw(0xbf, 22, 90);
    const turned = qa.state.uGrain;
    out.knob = turned > grain && turned < 100;
    daw(0xbf, 22, 127);
    out.reachesEnd = qa.state.uGrain === 100;
    qa.setValue('uGrain', grain);
    press(0xb0, 105);
    out.nextSliders = line().includes('(2 of 2)');
    press(0xb0, 104);
    out.allOnOnePage = line().startsWith('Pads: Display & Quality – Visual & Presets');
    press(0xbf, 104);
    out.back = line().startsWith('Pads: Display');
    press(0x90, 97);
    press(0x90, 112);
    out.sub = line().includes('settings: ');
    // A held white key raises the picture's value, not the menu's, and it comes back.
    const speed = qa.state.uSpeed;
    const sent = qa.sent('uSpeed');
    keys(0x90, 53, 120);
    await wait(1500);
    out.swell = qa.sent('uSpeed') > sent + 0.05 && qa.state.uSpeed === speed;
    keys(0x80, 53, 0);
    await wait(1300);
    out.swellEnds = Math.abs(qa.sent('uSpeed') - sent) < 1e-6;
    keys(0x90, 54, 120);
    await wait(150);
    out.pop = qa.sent('uFxPixelate') > 0.1;
    await wait(1000);
    out.popEnds = qa.sent('uFxPixelate') < 1e-6;
    keys(0xb0, 1, 127);
    out.modulation = qa.state.uSpeed === 100;
    qa.setValue('uSpeed', speed);
    const preset = qa.presetName;
    keys(0x90, 72, 100);
    await wait(500);
    out.nextPreset = qa.presetName !== preset;
    keys(0x90, 71, 100);
    await wait(500);
    out.previousPreset = qa.presetName === preset;
    const visual = qa.shader;
    keys(0x90, 70, 100);
    await wait(500);
    out.nextVisual = qa.shader !== visual;
    keys(0x90, 68, 100);
    await wait(500);
    out.previousVisual = qa.shader === visual;
    press(0xbf, 115);
    out.pause = qa.paused;
    press(0xbf, 115);
    out.play = !qa.paused;
    // Calm leaves the sudden pops out.
    qa.setCalm(true);
    keys(0x90, 66, 127);
    await wait(100);
    out.calm = !(qa.sent('uInvert') > 0.5);
    qa.setCalm(false);
    return out;
  });
  const layoutBroken = Object.keys(layout).filter((key) => !layout[key]);
  check('Launchkey layout: pads, knobs, buttons, strips and keys', layoutBroken.length === 0, layoutBroken.join(', ') || `${Object.keys(layout).length} parts`);
  // The ready-made minilogue xd layout.
  const xdLayout = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const qa = window.__lobbyQA;
    const { settings, visualizer, state } = qa;
    const { panel, din } = window.__qaMinilogue;
    const knob = (cc, value) => { panel(0xb0, 63, 5); panel(0xb0, cc, value); };
    const line = () => document.getElementById('perf-readout').textContent;
    const out = {};
    // Every knob moves what it should, starts without a jump and reaches both ends.
    const { XD_KNOBS, XD_SWITCHES, XD_VISUAL_KNOBS } = qa.minilogue;
    const stuck = [];
    for (const [cc, key] of Object.entries(XD_KNOBS)) {
      if (!settings.uniformControllers.has(key)) { stuck.push(`${key} missing`); continue; }
      const before = state[key];
      knob(+cc, 60);
      if (state[key] !== before) stuck.push(`${key} jumped`);
      knob(+cc, 127);
      const top = state[key];
      knob(+cc, 0);
      if (!(top > state[key])) stuck.push(key);
      qa.setValue(key, before);
    }
    for (const [cc, [key, positions]] of Object.entries(XD_SWITCHES)) {
      if (!settings.uniformControllers.has(key)) { stuck.push(`${key} missing`); continue; }
      const before = state[key];
      const sent = { 3: [0, 64, 127], 4: [0, 42, 84, 127] }[positions.length];
      sent.forEach((value, i) => {
        panel(0xb0, +cc, value);
        if (state[key] !== positions[i]) stuck.push(`${key} ${value}`);
      });
      settings.uniformControllers.get(key).setValue(before);
    }
    out[`knobs and switches ${stuck}`] = !stuck.length;
    panel(0xb0, 81, 127);
    out.ring = state.uInvert === 1;
    panel(0xb0, 81, 0);
    out.ringOff = state.uInvert === 0;
    knob(XD_VISUAL_KNOBS[0], 60);
    out.ownSlider = line().length > 0 && Boolean(document.querySelector('.midi-moved'));
    const main = state.mainLayer.mix;
    knob(39, 60);
    knob(39, 0);
    out.mixer = state.mainLayer.mix === 0;
    qa.setMainLayer({ mix: main, on: true });
    knob(39, 127);
    // Keys add glow for as long as they are held; no preset or slider changes.
    await wait(1200);
    const preset = qa.presetName;
    const bloom = state.uBloom;
    const sent = qa.sent('uBloom');
    panel(0x90, 60, 110);
    await wait(500);
    out.note = qa.sent('uBloom') > sent + 0.05 && state.uBloom === bloom;
    panel(0x80, 60, 64);
    await wait(1200);
    out.noteEnds = Math.abs(qa.sent('uBloom') - sent) < 1e-6 && qa.presetName === preset;
    panel(0xe0, 127, 127);
    out.stickTurns = visualizer.playSpin > 1;
    panel(0xe0, 0, 64);
    out.stickStops = visualizer.playSpin === 0;
    const zoom = qa.sent('uViewZoom');
    panel(0xb0, 1, 127);
    await wait(700);
    out.stickUp = Math.abs(qa.sent('uViewZoom') - zoom) > 0.05;
    panel(0xb0, 1, 0);
    await wait(900);
    out.stickBack = Math.abs(qa.sent('uViewZoom') - zoom) < 1e-6;
    panel(0xc0, 10);
    await wait(500);
    out.nextPreset = qa.presetName !== preset;
    panel(0xc0, 9);
    await wait(500);
    out.previousPreset = qa.presetName === preset;
    panel(0xb0, 80, 127);
    out.performance = qa.performanceOn;
    panel(0xb0, 80, 0);
    out.performanceOff = !qa.performanceOn;
    await wait(500);
    // Learn hears the knob and not the helper message before it, and a learned row goes before the layout.
    settings.addMidiMapping('cc');
    knob(43, 64);
    const row = settings.midiMap.cc.at(-1);
    out.learn = row.cc === 43 && !settings.midiLearn;
    row.target = 'uContrast';
    knob(43, 127);
    out.ownRow = state.uContrast === 100;
    settings.removeMidiMapping({ kind: 'cc', index: settings.midiMap.cc.length - 1 });
    qa.setValue('uContrast', 50);
    // Off: the lists decide. The synth's MIDI IN port always follows the lists.
    din(0xb0, 26, 127);
    out.midiIn = state.uContrast === 100;
    qa.setValue('uContrast', 50);
    const layout = settings.midiLayoutCtrls[1];
    layout.setValue(false);
    knob(26, 0);
    out.off = state.uContrast === 0;
    layout.setValue(true);
    qa.setValue('uContrast', 50);
    return out;
  });
  const xdBroken = Object.keys(xdLayout).filter((key) => !xdLayout[key]);
  check('Minilogue xd layout: knobs, switches, joystick, keys and Learn', xdBroken.length === 0, xdBroken.join(', ') || `${Object.keys(xdLayout).length} parts`);
  const midiErrors = takeErrors();
  check('MIDI input causes no errors', midiErrors.length === 0, midiErrors.slice(0, 3).join(' | '));

  // ---------- Menu: every button and control ----------
  // Presses the main buttons the way a person would and checks each one does its job,
  // then moves every slider, switch and dropdown once (and puts it back) looking for errors.
  let promptAnswer = 'QA preset';
  page.on('dialog', (dialog) => dialog.accept(dialog.type() === 'prompt' ? promptAnswer : undefined));
  await qa(() => window.__lobbyQA.openMenu());
  await qa(() => window.__lobbyQA.openAllFolders());
  await sleep(300);
  takeErrors();
  const clickButton = (name) =>
    page.evaluate((n) => {
      const row = [...document.querySelectorAll('.lil-gui .controller.function')].find(
        (el) => el.querySelector('.name')?.textContent.trim() === n && el.isConnected,
      );
      if (!row) return false;
      row.querySelector('button').click();
      return true;
    }, name);
  const buttonChecks = [];
  async function buttonCheck(name, read, expect, { again = false, wait = 300 } = {}) {
    const before = await qa(read);
    const found = await clickButton(name);
    await sleep(wait);
    const after = await qa(read);
    let ok = found && expect(before, after);
    if (again) {
      await clickButton(name);
      await sleep(wait);
      ok = ok && JSON.stringify(await qa(read)) === JSON.stringify(before);
    }
    buttonChecks.push(`${ok ? 'ok' : 'BROKEN'}: ${name}${found ? '' : ' (not found)'}`);
    return ok;
  }
  const changed = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
  await buttonCheck('Next preset', () => window.__lobbyQA.presetName, changed, { wait: 600 });
  // Surprise me: another visual, and one undo brings the old look back, and locked Colors stay.
  const surpriseLook = () => { const { shader, presetName, state } = window.__lobbyQA; return [shader, presetName, state.uPalette]; };
  const beforeSurprise = await qa(surpriseLook);
  await buttonCheck('Surprise me', surpriseLook, (a, b) => a[0] !== b[0], { wait: 600 });
  await page.keyboard.press('Control+KeyZ');
  await sleep(600);
  buttonChecks.push(`${JSON.stringify(await qa(surpriseLook)) === JSON.stringify(beforeSurprise) ? 'ok' : 'BROKEN'}: Surprise me, then undo`);
  await qa(() => { window.__lobbyQA.settings.presetOverrides.Colors = true; });
  await buttonCheck('Surprise me', surpriseLook, (a, b) => a[0] !== b[0] && a[2] === b[2], { wait: 600 });
  await qa(() => { window.__lobbyQA.settings.presetOverrides.Colors = false; });
  await page.keyboard.press('Control+KeyZ');
  await sleep(600);
  await buttonCheck('Undo my changes to this preset', () => window.__lobbyQA.presetName, (a, b) => a === b);
  await buttonCheck('Auto', () => window.__lobbyQA.driftAll, changed, { again: true });
  await buttonCheck('Drift', () => window.__lobbyQA.rangeDrift.on, changed, { again: true });
  // Drift: two handles make a slider move between them, the others stay, and off means everything stands still.
  const drift = await qa(async () => {
    const { rangeDrift, state, controllers } = window.__lobbyQA;
    const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
    const button = document.querySelector('.range-button button');
    const before = { ...state };
    const ranges = rangeDrift.ranges;
    const speed = controllers().find((row) => row.property === 'rangeDriftSpeed');
    rangeDrift.setRanges({ uSaturation: { from: 40, to: 60, on: true } });
    button.click();
    speed.setValue(100);
    const lines = document.querySelectorAll('.range-line').length;
    const seen = [];
    for (let i = 0; i < 40; i += 1) {
      seen.push(state.uSaturation);
      await wait(100);
    }
    const others = Object.keys(before).filter((key) => /^u[A-Z]/.test(key) && key !== 'uSaturation' && state[key] !== before[key]);
    button.click();
    const stopped = state.uSaturation;
    await wait(400);
    const result = {
      lines, others, still: state.uSaturation === stopped, gone: !document.querySelector('.range-line'),
      moved: new Set(seen).size, inside: seen.slice(-10).every((value) => value >= 40 && value <= 60),
    };
    speed.setValue(speed._defaultValue ?? 50);
    rangeDrift.setRanges(ranges);
    window.__lobbyQA.setValue('uSaturation', before.uSaturation);
    return result;
  });
  buttonChecks.push(`${drift.lines > 20 && !drift.others.length && drift.still && drift.gone && drift.moved > 5 && drift.inside ? 'ok' : 'BROKEN'}: Drift between two handles ${JSON.stringify(drift)}`);
  // The arrows beside a slider: it creeps that way, stays at the end, and undo brings it back.
  const creep = await qa(async () => {
    const { state, settings, controllers } = window.__lobbyQA;
    const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
    const row = settings.uniformControllers.get('uSaturation');
    const press = (way) => row.domElement.querySelector(`.slider-arrow[data-way="${way}"]`).click();
    const speed = controllers().find((each) => each.property === 'rangeDriftSpeed');
    speed.setValue(100);
    const start = state.uSaturation;
    const way = start > (row._min + row._max) / 2 ? -1 : 1; // the long way
    press(way);
    const seen = [];
    for (let i = 0; i < 200 && settings.creeps.size; i += 1) {
      seen.push(state.uSaturation);
      await wait(100);
    }
    await wait(500);
    const end = state.uSaturation;
    settings.undoLastChange();
    const undone = state.uSaturation;
    press(-way);
    await wait(100);
    press(-way);
    const stopped = state.uSaturation;
    await wait(400);
    const result = { start, end, goal: way < 0 ? row._min : row._max, steps: new Set(seen).size, undone, still: state.uSaturation === stopped };
    settings.undoLastChange();
    speed.setValue(speed._defaultValue ?? 50);
    return result;
  });
  buttonChecks.push(`${creep.end === creep.goal && creep.steps > 5 && creep.undone === creep.start && creep.still ? 'ok' : 'BROKEN'}: Arrows beside a slider ${JSON.stringify(creep)}`);
  await buttonCheck('Smooth transitions', () => window.__lobbyQA.smoothTransitions, changed, { again: true });
  await buttonCheck('Slideshow', () => window.__lobbyQA.autoCycle, changed, { again: true });
  await buttonCheck('Performance (hands-free show)', () => window.__lobbyQA.performanceOn, changed, { again: true });
  await buttonCheck('Tutorial: how it works', () => window.__lobbyQA.tutorialOpen, (a, b) => !a && b);
  await page.keyboard.press('Escape');
  await sleep(200);
  await buttonCheck('Help: explain what I point at', () => document.querySelector('.lil-gui.root').classList.contains('help-mode'), changed, { again: true });
  const layersBefore = await qa(() => window.__lobbyQA.mixerCount);
  await page.evaluate(() => window.__lobbyQA.addLayer('orb'));
  const layersAfter = await qa(() => window.__lobbyQA.mixerCount);
  buttonChecks.push(`${layersAfter === layersBefore + 1 ? 'ok' : 'BROKEN'}: + (add a visual)`);
  await page.evaluate(() => [...document.querySelectorAll('.lil-gui .shader-remove')].pop()?.click());
  await sleep(200);
  await buttonCheck('Save as my own preset', () => window.__lobbyQA.presetName, (a, b) => b === 'QA preset', { wait: 600 });
  promptAnswer = 'QA preset renamed';
  await buttonCheck('Rename my preset…', () => window.__lobbyQA.presetName, (a, b) => a === 'QA preset' && b === 'QA preset renamed');
  await buttonCheck('Delete my preset', () => window.__lobbyQA.presetNames(window.__lobbyQA.shader).includes('QA preset renamed'), (a, b) => a && !b, { wait: 600 });
  promptAnswer = 'QA preset';
  await buttonCheck('Copy link to this look', () => 0, () => true);
  await buttonCheck('Next preset ▶', () => window.__lobbyQA.presetName, changed, { wait: 600 });
  await buttonCheck('Random preset', () => window.__lobbyQA.presetName, () => true, { wait: 600 });
  for (const name of ['Full band', 'Kick and hat', 'Bass zoom', 'Beat pulse']) {
    await buttonCheck(name, () => 0, () => true);
  }
  await qa(() => window.__lobbyQA.openMenu());
  await qa(() => window.__lobbyQA.openAllFolders());
  await buttonCheck('Close all sections', () => window.__lobbyQA.openFolderCount, (a, b) => b < a);
  // Pause / Play in the menu bar: frames stop, then start again; a new preset also starts it.
  const frames = () => qa(() => window.__lobbyQA.framesDrawn);
  const drawing = async () => {
    const from = await frames();
    await sleep(500);
    return (await frames()) > from;
  };
  const pauseBtn = page.locator('.lil-gui.root:not(.phone-bar) .play-pause-btn');
  await pauseBtn.click();
  const pausedStops = !(await drawing());
  await page.screenshot({ path: join(SHOTS, '_paused.png') });
  await pauseBtn.click();
  const playStarts = await drawing();
  await pauseBtn.click();
  await clickButton('Next preset');
  const presetStarts = await drawing();
  await pauseBtn.click();
  await qa(() => window.__lobbyQA.setValue('uSpeed', window.__lobbyQA.state.uSpeed + 0.1));
  await sleep(300);
  const sliderStarts = await drawing();
  await pauseBtn.click();
  await page.locator('#paused-badge').click();
  const badgeStarts = await drawing();
  const pauseOk = pausedStops && playStarts && presetStarts && sliderStarts && badgeStarts;
  buttonChecks.push(`${pauseOk ? 'ok' : 'BROKEN'}: Pause / Play ${JSON.stringify({ pausedStops, playStarts, presetStarts, sliderStarts, badgeStarts })}`);
  const brokenButtons = buttonChecks.filter((line) => !line.startsWith('ok'));
  const buttonErrors = takeErrors();
  results.menuButtons = buttonChecks;
  check(
    'Menu buttons each do their job',
    brokenButtons.length === 0 && buttonErrors.length === 0,
    `${buttonChecks.length - brokenButtons.length}/${buttonChecks.length} ok ${brokenButtons.join(', ')} ${buttonErrors.slice(0, 2).join(' | ')}`,
  );

  // Every slider, switch and dropdown: move it, put it back.
  await qa(() => window.__lobbyQA.openAllFolders());
  const sweep = await page.evaluate(async () => {
    const skip = new Set(['shader', 'preset', 'musicEnabled', 'musicSource', 'pauseWhenInactive', 'liteMode', 'audioLinkNew']);
    const wait = () => new Promise((r) => setTimeout(r, 30));
    let moved = 0;
    for (const c of window.__lobbyQA.controllers()) {
      const el = c.domElement;
      if (!el?.isConnected || c._disabled || skip.has(c.property)) continue;
      if (el.classList.contains('function') || el.classList.contains('string')) continue;
      const start = c.getValue();
      try {
        if (el.classList.contains('boolean')) {
          c.setValue(!start);
        } else if (el.classList.contains('option')) {
          const values = c._values ?? [];
          c.setValue(values[(values.indexOf(start) + 1) % values.length]);
        } else if (el.classList.contains('number')) {
          c.setValue(c._max ?? start);
          await wait();
          c.setValue(c._min ?? start);
        }
        await wait();
        if (c.domElement.isConnected) c.setValue(start);
        moved += 1;
      } catch (err) {
        return { moved, error: `${c._name}: ${err.message}` };
      }
    }
    return { moved };
  });
  await sleep(800);
  const sweepErrors = takeErrors();
  if (sweep.error) sweepErrors.unshift(sweep.error);
  const sweepShot = await page.screenshot({ path: join(SHOTS, '_after-menu-sweep.png') });
  const sweepContrast = await imageContrast(sweepShot);
  check(
    'Every slider, switch and dropdown moves with no errors',
    sweepErrors.length === 0 && sweep.moved > 50 && sweepContrast >= BLANK_CONTRAST,
    `${sweep.moved} controls, contrast ${sweepContrast.toFixed(1)} ${sweepErrors.slice(0, 3).join(' | ')}`,
  );

  // Colors: one row moves all three settings, follows them, and one Ctrl+Z puts them back.
  // Opening a visual shows its preset, and a hands-free show plays presets as they were made.
  const colorAndPreset = await qa(() => {
    const q = window.__lobbyQA;
    const pm = q.presetManager;
    const problems = [];
    const shaderWas = q.shader;
    const look = () => [q.state.uBgRed, q.state.uBgGreen, q.state.uBgBlue].join();
    const row = q.controllers().find((c) => c._name === 'Background' && c.domElement.classList.contains('color-row'));
    const before = look();
    row.setValue('#336699');
    if (look() !== '51,102,153') problems.push(`the color row set ${look()}`);
    q.setValue('uBgRed', 255);
    if (row.getValue() !== '#ff6699') problems.push(`the color row shows ${row.getValue()}`);
    q.setValue('uBgRed', 51);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true }));
    if (look() !== before) problems.push(`undo left ${look()} instead of ${before}`);
    for (const id of q.shaderIds) {
      q.openVisual(id);
      const preset = pm.currentPreset;
      if (preset?.shader !== id || q.state.preset !== preset.name) problems.push(`${id} opened on ${preset?.name}, the menu says ${q.state.preset}`);
    }
    q.openVisual('kaleido');
    const made = pm.getBuiltinOriginal(pm.currentPreset.name, 'kaleido').values.uSegments;
    pm.currentPreset.values.uSegments = made + 3;
    const played = [false, true].map((show) => {
      pm.playOriginals = show;
      return pm.buildState(pm.currentPreset).values.uSegments - made;
    });
    pm.playOriginals = false;
    pm.resetToOriginals({ immediate: true });
    if (pm.currentPreset.values.uSegments !== made) problems.push('Undo my changes to this preset did nothing');
    pm.currentPreset.values.uSegments = made;
    if (played.join() !== '3,0') problems.push(`edited presets play as ${played}`);
    q.openVisual(shaderWas);
    return problems;
  });
  const colorRowErrors = takeErrors();
  check('Color rows, opening on a preset, and shows without edits', colorAndPreset.length === 0 && colorRowErrors.length === 0, `${colorAndPreset.join(', ')} ${colorRowErrors.slice(0, 2).join(' | ')}`);

  // Reaction: a pattern that follows Waves starts fresh, or the screen stays empty for good.
  const afterWaves = await qa(async () => {
    const q = window.__lobbyQA;
    const was = q.shader;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    q.openVisual('reaction');
    const go = (name) => q.presetManager.goToByName(name, { shader: 'reaction', immediate: true, randomize: false });
    go('Chemical Waves');
    await wait(7000); // until the waves have filled the screen
    go('Coral Growth');
    await wait(6000);
    const contrast = await new Promise((done) => {
      requestAnimationFrame(() => {
        const g = Object.assign(document.createElement('canvas'), { width: 64, height: 36 }).getContext('2d');
        g.drawImage(q.canvas, 0, 0, 64, 36);
        const { data } = g.getImageData(0, 0, 64, 36);
        const light = Array.from({ length: 2304 }, (_, i) => data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]);
        const mean = light.reduce((sum, v) => sum + v, 0) / light.length;
        done(Math.round(Math.sqrt(light.reduce((sum, v) => sum + (v - mean) ** 2, 0) / light.length))); // one lonely spot is not enough
      });
    });
    q.openVisual(was);
    return contrast;
  });
  check('Reaction grows again after Chemical Waves', afterWaves > 120, `contrast ${afterWaves}`);

  // ---------- for someone who plays it live: echo, a tapped beat, a second screen, a clip ----------
  {
    const liveContext = await browser.newContext({ viewport: { width: 480, height: 270 }, acceptDownloads: true });
    const live = await liveContext.newPage();
    const liveErrors = [];
    live.on('pageerror', (error) => liveErrors.push(String(error)));
    await live.goto(page.url());
    await live.waitForFunction(() => window.__lobbyQA, null, { timeout: 20000 });
    const echo = await live.evaluate(async () => {
      const { visualizer } = window.__lobbyQA;
      const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
      const before = Boolean(visualizer.echo.out);
      window.__lobbyQA.openVisual('knot');
      window.__lobbyQA.setValue('uFxEcho', 80);
      await wait(2500);
      const during = Boolean(visualizer.echo.out);
      // How far the light reaches past the knot, with and without its echo.
      const light = () => {
        const gl = visualizer.renderer.getContext();
        visualizer.render();
        const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
        const px = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let lit = 0;
        let white = 0;
        for (let i = 0; i < px.length; i += 4) {
          if (Math.max(px[i], px[i + 1], px[i + 2]) > 40) lit += 1;
          if (Math.min(px[i], px[i + 1], px[i + 2]) > 235) white += 1;
        }
        return { lit: lit / (w * h), white: white / (w * h) };
      };
      const withEcho = light();
      window.__lobbyQA.setValue('uFxEcho', 0);
      for (let i = 0; i < 40 && visualizer.echo.out; i += 1) await wait(250); // it fades out
      return { before, during, after: Boolean(visualizer.echo.out), withEcho, without: light() };
    });
    check('Echo lights up more than the picture itself, adds no white, and is gone when it is off',
      !echo.before && echo.during && !echo.after && echo.withEcho.lit > echo.without.lit * 1.05 && echo.withEcho.white < echo.without.white + 0.03,
      `lit ${echo.without.lit.toFixed(3)} → ${echo.withEcho.lit.toFixed(3)}, white ${echo.without.white.toFixed(3)} → ${echo.withEcho.white.toFixed(3)}`);

    // The page draws slowly here, so the taps are given a clock of their own.
    const tapped = await live.evaluate(async () => {
      const real = performance.now.bind(performance);
      const at = real();
      let ms = at;
      performance.now = () => ms;
      for (let i = 0; i < 6; i += 1) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT', key: 't', bubbles: true }));
        ms += 500;
      }
      performance.now = real;
      await new Promise((done) => { setTimeout(done, 300); });
      const mode = window.__lobbyQA.musicMode;
      const from = mode.beatCount;
      await new Promise((done) => { setTimeout(done, 3000); });
      return { on: mode.enabled, source: mode.source, bpm: mode.manualBpm, beats: mode.beatCount - from, mic: Boolean(mode.stream), row: window.__lobbyQA.state.musicDriveBpm };
    });
    check('Tapping T in time gives the picture that beat, without a microphone',
      tapped.on && tapped.source === 'tap' && Math.abs(tapped.bpm - 120) < 1 && tapped.row === 120 && tapped.beats >= 2 && tapped.beats <= 8 && !tapped.mic,
      JSON.stringify(tapped));

    await live.evaluate(() => {
      const words = document.getElementById('hero-text');
      words.classList.remove('is-hidden');
      words.textContent = 'Second screen';
    });
    const [screen] = await Promise.all([
      liveContext.waitForEvent('page'),
      live.evaluate(() => document.dispatchEvent(new CustomEvent('lobby-second-screen'))),
    ]);
    await sleep(1500);
    const shown = await screen.evaluate(() => {
      const inside = document.querySelector('iframe').contentDocument;
      const { width, height } = inside.querySelector('canvas');
      const { data } = inside.querySelector('canvas').getContext('2d').getImageData(0, 0, width, height);
      return { lit: data.some((value, i) => i % 4 !== 3 && value > 40), text: inside.getElementById('hero-text').textContent, menu: Boolean(inside.querySelector('.lil-gui')) };
    });
    await screen.close();
    await sleep(500);
    const closed = await live.evaluate(() => !window.__lobbyQA.secondScreen.on);
    check('The second screen shows the picture and the text, without the menu', shown.lit && shown.text === 'Second screen' && !shown.menu && closed, JSON.stringify({ ...shown, closed }));

    const file = live.waitForEvent('download', { timeout: 20000 }).catch(() => null);
    await live.evaluate(() => document.dispatchEvent(new CustomEvent('lobby-record-clip')));
    await sleep(2500);
    const recording = await live.evaluate(() => !document.getElementById('clip-badge').hidden);
    await live.evaluate(() => document.getElementById('clip-badge').click());
    const clip = await file;
    const size = clip ? statSync(await clip.path()).size : 0;
    check('Record a clip saves a video file', recording && size > 5000 && /\.(mp4|webm)$/.test(clip.suggestedFilename()) && liveErrors.length === 0,
      `${clip?.suggestedFilename()} ${size} bytes ${liveErrors.slice(0, 2).join(' | ')}`);

    // ---------- a mix video: the sound, the picture that follows it, and the names ----------
    {
      const cue = readTracklist('TITLE "Mix"\nFILE "a.mp3" MP3\n  TRACK 01 AUDIO\n    TITLE "One"\n    PERFORMER "A"\n    INDEX 01 00:00:00\n  TRACK 02 AUDIO\n    TITLE "Two"\n    INDEX 01 120:30:00\n');
      const list = readTracklist('My mix\n0:00 A - One\n[1:02:03] B - Two - Remix\nthanks for listening');
      check('Tracklists are read from CUE files and from lists with times',
        cue.length === 2 && cue[0].artist === 'A' && cue[1].at === 7230 && list.length === 2 && list[1].at === 3723 && list[1].title === 'Two - Remix'
          && songAt(cue, 7229).title === 'One' && songAt(list, 4000).artist === 'B', JSON.stringify({ cue, list }));

      // Twelve seconds of kicks, as a WAV file
      const rate = 8000;
      const wav = Buffer.alloc(44 + rate * 12 * 2);
      wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
      wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28);
      wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
      for (let i = 0; i < rate * 12; i += 1) {
        const t = i / rate;
        wav.writeInt16LE(Math.round(24000 * Math.sin(2 * Math.PI * 60 * t) * Math.exp(-9 * (t % 0.5))), 44 + i * 2);
      }
      await live.evaluate(() => {
        window.showSaveFilePicker = undefined; // nobody is there to choose a place
        document.dispatchEvent(new CustomEvent('lobby-mix-video'));
      });
      await live.setInputFiles('.mix-input', [
        { name: 'Test mix.wav', mimeType: 'audio/wav', buffer: wav },
        { name: 'Test mix.txt', mimeType: 'text/plain', buffer: Buffer.from('0:00 First Artist - Opening\n0:06 Second Artist - Next') },
      ]);
      await live.waitForFunction(() => !document.querySelector('.mix-record').disabled, null, { timeout: 10000 });
      await live.evaluate(() => {
        document.querySelector('[data-id="square"]').click();
        const to = document.querySelector('#mix-video [name="to"]');
        to.value = '0:04';
        to.dispatchEvent(new Event('input'));
      });
      const film = live.waitForEvent('download', { timeout: 40000 }).catch(() => null);
      await live.evaluate(() => document.querySelector('.mix-record').click());
      await sleep(2500);
      const during = await live.evaluate(() => {
        const { visualizer, musicMode, mixVideo } = window.__lobbyQA;
        const picture = visualizer.renderer.domElement;
        const names = document.querySelector('.mix-names');
        const box = (el) => { const { left, top, width, height } = el.getBoundingClientRect(); return [left, top, width, height].map(Math.round).join(); };
        return {
          recording: mixVideo.recording, listens: musicMode.enabled && musicMode.source === 'mix', loud: musicMode.smoothed.energy > 0.02,
          pixels: `${picture.width}x${picture.height}`, same: box(picture) === box(names), left: Math.round(picture.getBoundingClientRect().left),
          named: names.getContext('2d').getImageData(0, 0, names.width, names.height).data.some((value) => value > 200),
        };
      });
      const saved = await film;
      const bytes = saved ? statSync(await saved.path()).size : 0;
      check('A mix video follows the mix, names the song and is saved with its shape',
        during.recording && during.listens && during.loud && during.pixels === '1080x1080' && during.same && during.left > 0 && during.named
          && bytes > 20000 && /^Test mix square\.(mp4|webm)$/.test(saved.suggestedFilename()) && liveErrors.length === 0,
        JSON.stringify({ ...during, bytes, name: saved?.suggestedFilename(), errors: liveErrors.slice(0, 2) }));
      await live.waitForFunction(() => !window.__lobbyQA.mixVideo.recording, null, { timeout: 10000 }).catch(() => {});
      const left = await live.evaluate(() => {
        document.querySelector('#mix-video .welcome-close').click();
        const { visualizer, musicMode } = window.__lobbyQA;
        return { width: visualizer.renderer.domElement.clientWidth, on: musicMode.enabled, source: musicMode.source, panel: Boolean(document.getElementById('mix-video')) };
      });
      check('Closing the mix video puts the picture and the music source back', left.width === 480 && left.source !== 'mix' && !left.panel, JSON.stringify(left));
    }
    await liveContext.close();
  }

  // A look saved before Round shapes existed keeps the squeezed shapes; new ones are round.
  const oldContext = await browser.newContext({ viewport: { width: 384, height: 216 } });
  await oldContext.addInitScript(() => localStorage.setItem('lobby-visualizer-saved-presets', JSON.stringify([
    { name: 'QA old stars', shader: 'starspin', values: { uOrbitCount: 30, uZoom: 44, uPointShape: 4 } },
    { name: 'QA old balls', shader: 'metaballs', values: { uBallCount: 6 } },
    { name: 'QA old mirrors', shader: 'kaleido', values: { uSegments: 8, uCenterStrength: 20 } },
  ])));
  const oldPage = await oldContext.newPage();
  await oldPage.goto(`${base}/?qa`, { waitUntil: 'load' });
  await oldPage.waitForFunction(() => window.__lobbyQA, null, { timeout: 20000 });
  const roundness = await oldPage.evaluate(() => [
    ['starspin', 'QA old stars', 'uRoundShapes', 'uPointShape'], ['starspin', 'Star Garden', 'uRoundShapes', 'uPointShape'],
    ['metaballs', 'QA old balls', 'uMetaballsFine'], ['metaballs', 'Mercury Pool', 'uMetaballsFine'],
    ['kaleido', 'QA old mirrors', 'uKaleidoHeavyInk', 'uCenterStrength'],
  ].map(([shader, name, ...keys]) => {
    const q = window.__lobbyQA;
    q.openVisual(shader);
    q.presetManager.goToByName(name, { shader, immediate: true, randomize: false });
    return keys.map((key) => q.values()[key]).join();
  }).join(' '));
  await oldContext.close();
  check('Older saved looks open as they were saved', roundness === '0,10 100,4 1 0 1,65', roundness);

  // Settings that wait for another one are folded away, and come back by themselves (src/menuFolding.js).
  const folding = await qa(async () => {
    const q = window.__lobbyQA;
    const s = q.settings;
    const problems = [];
    const expect = (ok, what) => { if (!ok) problems.push(what); };
    const wait = () => new Promise((r) => setTimeout(r, 40));
    const visibleWas = s.visible !== false;
    s.setVisible(true);
    s.gui.open();
    s.folding.show(false, { remember: false });
    const row = (key) => s.gui.controllersRecursive().find((each) => each.property === key);
    const gone = (key) => Boolean(row(key).domElement.closest('.is-folded'));
    const before = Object.fromEntries(['uFxSnow', 'uFxMirror', 'textBox', 'textEnabled'].map((key) => [key, s.state[key]]));
    const set = async (key, value) => { row(key).setValue(value); await wait(); };
    await set('uFxSnow', 0);
    await set('uFxMirror', 0);
    await set('textEnabled', false);
    expect(gone('uSnowSize') && gone('uMirAngle') && gone('textBoxColor') && gone('textSize'), 'a row that waits is not folded away');
    expect(!gone('uFxSnow') && !gone('uFxMirror') && !gone('textEnabled'), 'a row that works is folded away');
    expect(!s.weatherFolder.$title.querySelector('.section-on'), 'a dot while nothing is on');
    await set('uFxSnow', 40);
    expect(!gone('uSnowSize'), 'Snow settings stay away while it snows');
    expect(s.weatherFolder.$title.querySelector('.section-on') && s.effectsFolder.$title.querySelector('.section-on'), 'no dot while it snows');
    await set('uFxSnow', 0);
    await set('textEnabled', true);
    expect(!gone('textSize') && gone('textBoxColor'), 'text rows do not follow Show the text');
    await set('textBox', 40);
    expect(!gone('textBoxColor'), 'Box color does not follow Background box');
    // A visual that has no use for Scale does not show it, one that does shows it.
    const visualWas = s.state.shader;
    s.openVisual('mandala');
    await wait();
    expect(gone('uScale') && gone('uComplexity'), 'Mandala shows sliders it has no use for');
    s.resetToDefaults();
    s.openVisual('landscape');
    s.resetToDefaults();
    expect(s.state.uOwnSky === 100, 'Reset leaves Landscape without a sky');
    s.openVisual('kaleido');
    await wait();
    expect(!gone('uScale') && !gone('uComplexity'), 'Kaleidoscope hides sliders it uses');
    s.openVisual(visualWas);
    await wait();
    s.setColumns(true);
    expect(!gone('uSnowSize'), 'the columns menu leaves settings out');
    s.setColumns(false);
    expect(gone('uSnowSize'), 'leaving the columns does not fold again');
    s.searchItems().find(({ name }) => name === 'Flake size')?.open();
    expect(!gone('uSnowSize'), 'search did not unfold the setting');
    s.folding.show(false, { remember: false });
    for (const [key, value] of Object.entries(before)) await set(key, value);
    s.closeAllFolders();
    s.gui.close();
    s.setVisible(visibleWas);
    return problems;
  });
  const foldingErrors = takeErrors();
  check('Settings that wait are folded away until they work', folding.length === 0 && foldingErrors.length === 0, `${folding.join(', ')} ${foldingErrors.slice(0, 2).join(' | ')}`);

  // The menu stays short: only music links that exist, and extra looks behind a button.
  const shortMenu = await qa(async () => {
    const q = window.__lobbyQA;
    const s = q.settings;
    const problems = [];
    const wait = () => new Promise((r) => setTimeout(r, 40));
    const visualWas = q.shader;
    const shownWas = s.spareShown;
    const hidden = (key) => s.uniformControllers.get(key).domElement.classList.contains('is-hidden');
    const linksWas = { ...s.musicMode.assignments };
    for (const key of Object.keys(linksWas)) s.musicMode.setAssignment(key, 'off');
    q.openVisual('orb');
    if (s.audioLinks.controllers.length !== 1) problems.push(`${s.audioLinks.controllers.length} music rows without a link`);
    s.audioLinks.controllers.at(-1).setValue('uRim' in s.state ? 'uRim' : s.audioLinks.controllers.at(-1)._values[1]);
    await wait();
    if (s.audioLinks.controllers.length !== 2 || Object.keys(s.musicMode.assignments).length !== 1) problems.push('adding a music link did nothing');
    s.audioLinks.controllers[0].setValue('off');
    await wait();
    if (s.audioLinks.controllers.length !== 1 || Object.keys(s.musicMode.assignments).length) problems.push('Off did not remove the music link');
    for (const [key, channel] of Object.entries(linksWas)) s.musicMode.setAssignment(key, channel);
    s.rebuildAudioLinks();
    const visibleWas = s.visible !== false;
    s.setVisible(true);
    s.setSpareRows(false, { remember: false });
    const key = s.spareKeys[0];
    if (!key || !hidden(key)) problems.push('extra looks are not folded away');
    const item = s.searchItems().find(({ name, place }) => name === s.uniformControllers.get(key)._name && place.includes('Orb'));
    if (!item) problems.push('search does not know a folded look');
    item?.open();
    if (hidden(key)) problems.push('search did not unfold the look');
    s.setSpareRows(false, { remember: false });
    s.setColumns(true);
    if (hidden(key)) problems.push('the columns menu leaves looks out');
    s.setColumns(false);
    const max = s.uniformControllers.get(key)._max;
    s.markSpareRows({ ...s.state, [key]: max });
    if (hidden(key)) problems.push('a look that the preset uses is hidden');
    s.markSpareRows(s.state);
    s.setSpareRows(shownWas, { remember: false });
    s.setVisible(visibleWas);
    q.openVisual(visualWas);
    return problems;
  });
  const shortMenuErrors = takeErrors();
  check('Short menu: music links and extra looks', shortMenu.length === 0 && shortMenuErrors.length === 0, `${shortMenu.join(', ')} ${shortMenuErrors.slice(0, 2).join(' | ')}`);

  // Trails: every overlap choice draws on every visual with trails, and old looks keep their trails.
  const trailShader = await qa(() => window.__lobbyQA.shader);
  const dullTrails = [];
  for (const id of ['spocks', 'spiro', 'flow', 'starspin']) {
    await page.evaluate((s) => window.__lobbyQA.setShader(s), id);
    for (let mode = 0; mode < 7; mode += 1) {
      await page.evaluate((m) => window.__lobbyQA.setValue('uTrailBlend', m), mode);
      await sleep(250);
    }
    if ((await imageContrast(await page.screenshot())) < BLANK_CONTRAST) dullTrails.push(id);
    await qa(() => window.__lobbyQA.setValue('uTrailBlend', 0));
  }
  const openOldLook = async (values) => {
    const look = Buffer.from(JSON.stringify({ s: 'spiro', n: '', v: values })).toString('base64url');
    await page.evaluate((h) => { window.location.hash = `look=${h}`; }, look);
    await sleep(500);
    return qa(() => {
      const v = window.__lobbyQA.values();
      return `${v.uTrailDecay}/${v.uTrailGhost}/${v.uTrailBlend}`;
    });
  };
  const oldForever = await openOldLook({ uTrailDecay: 92 });
  const oldFading = await openOldLook({ uTrailDecay: 70 });
  // Looks saved with something that is gone or renamed since still open as they were.
  const openLink = async (look) => {
    await page.evaluate((h) => { window.location.hash = `look=${h}`; }, Buffer.from(JSON.stringify(look)).toString('base64url'));
    await sleep(500);
    return qa(() => ({ shader: window.__lobbyQA.shader, preset: window.__lobbyQA.presetName, values: window.__lobbyQA.values() }));
  };
  const keptColor = await openLink({ s: 'spocks', n: '', v: { uTrailDecay: 60, uTrailBlend: 0, uTrailPersist: 1 } });
  const notKept = await openLink({ s: 'spocks', n: '', v: { uTrailDecay: 60, uTrailBlend: 0, uTrailPersist: 0 } });
  const nursery = await openLink({ s: 'jelly', n: 'Nursery', v: { uSwimUp: 50, uBellSize: 12 } });
  const removed = [
    keptColor.values.uTrailDecay !== 100 && `Keep trail color opens at ${keptColor.values.uTrailDecay}`,
    notKept.values.uTrailDecay !== 60 && `without Keep trail color it opens at ${notKept.values.uTrailDecay}`,
    ('uTrailPersist' in keptColor.values) && 'the removed setting came back',
    nursery.preset !== 'Tiny Jellyfish' && `Nursery opens as ${nursery.preset}`,
  ].filter(Boolean);
  check('Looks saved with a removed setting or an old preset name open as they were', removed.length === 0, removed.join('; '));
  await page.evaluate((s) => window.__lobbyQA.setShader(s), trailShader);
  const trailErrors = takeErrors();
  check(
    'Trail overlaps draw on every trail visual, and older looks keep their trails',
    dullTrails.length === 0 && trailErrors.length === 0 && oldForever === '100/0/0' && oldFading === '70/1/0',
    `${dullTrails.join(', ')} ${oldForever} ${oldFading} ${trailErrors.slice(0, 2).join(' | ')}`,
  );

  // Liquid looks: every step of them draws, on its own and all together, and switching them off frees their buffers.
  const dullLiquid = [];
  for (const [id, keys] of [
    ['spiro', ['uSpiroMelt', 'uSpiroShine', 'uSpiroFlow']],
    ['tunnel', ['uTunnelWormhole', 'uTunnelLiving', 'uTunnelShine', 'uTunnelOrganic']],
  ]) {
    await page.evaluate((s) => window.__lobbyQA.setShader(s), id);
    for (const on of [...keys.map((key) => [key]), keys]) {
      await page.evaluate(([all, up]) => all.forEach((key) => window.__lobbyQA.setValue(key, up.includes(key) ? 100 : 0)), [keys, on]);
      await sleep(900);
      if ((await imageContrast(await page.screenshot())) < BLANK_CONTRAST) dullLiquid.push(`${id} ${on.join('+')}`);
    }
    await page.evaluate((all) => all.forEach((key) => window.__lobbyQA.setValue(key, 0)), keys);
  }
  await page.evaluate((s) => window.__lobbyQA.setShader(s), trailShader);
  const liquidErrors = takeErrors();
  check(
    'Liquid looks of Spiro Flow and Tunnel draw with no errors',
    dullLiquid.length === 0 && liquidErrors.length === 0,
    `${dullLiquid.join(', ')} ${liquidErrors.slice(0, 2).join(' | ')}`,
  );

  // Opening Spiro Flow or Tunnel by name shows their preset look, and coming back keeps the preset and your changes.
  // On a fresh page: presets remember slider changes until a reload, and the checks above changed some.
  const openPage = await context.newPage();
  const openErrors = [];
  openPage.on('pageerror', (err) => openErrors.push(err.message));
  await openPage.goto(page.url().split('#')[0], { waitUntil: 'load' });
  await openPage.waitForFunction(() => window.__lobbyQA, null, { timeout: 30000 });
  const plainOpens = await openPage.evaluate(async () => {
    const q = window.__lobbyQA;
    const problems = [];
    const list = document.querySelector('.visual-picker-list');
    const pick = (id) => {
      list.value = id;
      list.dispatchEvent(new Event('change', { bubbles: true }));
      return new Promise((r) => { setTimeout(r, 300); });
    };
    for (const [id, key] of [['spiro', 'uSpiroMelt'], ['tunnel', 'uTunnelWormhole']]) {
      await pick('mandala');
      await pick(id);
      if (q.shader !== id || !(q.values()[key] > 0)) problems.push(`${id} opened plain`);
      q.nextPreset();
      const preset = q.presetName;
      q.setValue(key, 33);
      await pick('mandala');
      await pick(id);
      if (q.values()[key] !== 33 || q.presetName !== preset) problems.push(`${id} came back as ${q.presetName} ${q.values()[key]}`);
    }
    return problems;
  });
  await openPage.close();
  check(
    'Spiro Flow and Tunnel open on their preset look, and come back as you left them',
    plainOpens.length === 0 && openErrors.length === 0,
    `${plainOpens.join(', ')} ${openErrors.slice(0, 2).join(' | ')}`,
  );

  // Keyboard only: open the menu, walk it with the arrows, change a value, fold it with Esc.
  await qa(() => window.__lobbyQA.openMenu());
  await sleep(200);
  takeErrors();
  const focusName = () => page.evaluate(() => {
    const el = document.querySelector('.gamepad-menu-focus');
    return el ? (el.querySelector(':scope > .name')?.textContent || el.textContent).trim() : null;
  });
  await page.keyboard.press('Home');
  const firstFocus = await focusName();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter'); // Close all sections, so the walk below meets only closed ones
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowDown');
  const movedFocus = await focusName();
  const speedBefore = await qa(() => window.__lobbyQA.state.uSpeed);
  // Walk to Overall Look → Speed and nudge it.
  let reached = false;
  for (let i = 0; i < 140 && !reached; i += 1) {
    await page.keyboard.press('ArrowDown');
    const name = await focusName();
    if (name?.startsWith('Look & Colors')) {
      await page.keyboard.press('ArrowRight'); // open the group, then the section in it
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowRight');
      for (let j = 0; j < 4 && !reached; j += 1) {
        await page.keyboard.press('ArrowDown'); // Auto for this section, then Speed
        reached = (await focusName()) === 'Speed';
      }
      break;
    }
  }
  await page.keyboard.press('Shift+ArrowRight');
  await sleep(200);
  const speedAfter = await qa(() => window.__lobbyQA.state.uSpeed);
  await page.keyboard.press('Escape');
  await sleep(200);
  const keyErrors2 = takeErrors();
  check(
    'Arrow keys walk the menu and change a slider; Esc folds it',
    Boolean(firstFocus) && movedFocus !== firstFocus && reached && speedAfter !== speedBefore
      && !(await focusName()) && keyErrors2.length === 0,
    `first "${firstFocus}", then "${movedFocus}", Speed ${speedBefore}→${speedAfter} ${keyErrors2.slice(0, 2).join(' | ')}`,
  );

  // Simple shows ten settings on every visual, Pro everything, and nothing in Pro is deeper than two clicks.
  const menuModes = await qa(async () => {
    const problems = [];
    const { settings: s, shaderIds, openMenu } = window.__lobbyQA;
    const seen = () => s.gui.controllersRecursive().filter((row) => row.domElement.getClientRects().length);
    const button = document.querySelector('.menu-mode button');
    openMenu();
    const start = s.state.shader;
    button.click();
    for (const id of shaderIds) {
      s.setShader(id);
      const names = seen().filter((row) => row !== s.menuModeCtrl).map((row) => row._name);
      if (names.length !== 10) problems.push(`${id} shows ${names.length}: ${names.join(', ')}`);
      if (new Set(names).size !== names.length) problems.push(`${id} shows a name twice`);
    }
    if (s.navigableItems.length !== 11) problems.push(`the arrow keys reach ${s.navigableItems.length} rows`);
    s.setShader(start);
    s.setColumns(true);
    if (seen().length < 100) problems.push('columns do not show everything');
    s.setColumns(false);
    if (seen().length !== 11) problems.push('Simple is gone after columns');
    // A knob leaves the menu as it is; a search or a Launchkey pad needs the sections.
    s.goToMidiRow(s.uniformControllers.get('uContrast').domElement, s.globalFolder);
    if (s.menuMode !== 'simple') problems.push('a knob left Simple');
    s.openMidiSection(s.weatherFolder);
    if (s.menuMode !== 'pro' || !s.weatherFolder.$title.getClientRects().length) problems.push('a pad did not open its section');
    for (const top of s.gui.folders) {
      for (const section of top.folders) {
        for (const deep of section.foldersRecursive()) {
          deep.close();
          if (!deep.isHeading || deep._closed) problems.push(`${deep._title} can fold, three clicks deep`);
        }
      }
    }
    const hues = s.gui.folders.map((folder) => getComputedStyle(folder.$title).backgroundColor);
    if (new Set(hues).size !== hues.length) problems.push('two sections have the same color');
    // The two settings picked for a visual are there on every preset, also one that doesn't use them.
    window.__lobbyQA.openVisual('city');
    window.__lobbyQA.goToPreset('Downtown');
    s.markSimpleRows();
    for (const key of ['uCityStyle', 'uCityMusic']) if (!s.simpleRows.some((row) => row.property === key)) problems.push(`${key} is missing in Simple`);
    s.setShader(start);
    s.closeAllFolders();
    s.gui.close();
    return problems;
  });
  const visitor = await browser.newPage({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
  await visitor.goto(`${base}/`, { waitUntil: 'load' });
  await visitor.waitForSelector('.menu-mode', { state: 'attached', timeout: 30000 });
  const simpleNow = () => visitor.evaluate(() => Boolean(document.querySelector('.menu-simple')));
  if (!(await simpleNow())) menuModes.push('someone new does not get Simple');
  // The welcome card makes room for the menu.
  await visitor.waitForSelector('#welcome-card', { timeout: 30000 }).catch(() => menuModes.push('someone new gets no welcome card'));
  // The count belongs to the visual on the screen, and on a small phone the bar keeps its two lines.
  await visitor.setViewportSize({ width: 360, height: 640 });
  await sleep(500);
  menuModes.push(...await visitor.evaluate(() => {
    const problems = [];
    const at = (selector) => document.querySelector(selector).getBoundingClientRect();
    const presets = document.querySelectorAll('.simple-row select')[1]?.options.length;
    const count = document.querySelector('.phone-bar .transport-preset-btn').textContent;
    if (presets && count !== `1/${presets}`) problems.push(`the bar says ${count}, there are ${presets} presets`);
    if (Math.abs(at('.phone-bar .phone-settings-btn').top - at('.phone-bar .transport-preset-btn').top) > 8) problems.push('Settings falls on a line of its own on a small phone');
    return problems;
  }));
  await visitor.setViewportSize({ width: 740, height: 360 });
  await sleep(500);
  if (await visitor.evaluate(() => document.querySelector('#welcome-card').getBoundingClientRect().top < 0)) menuModes.push('the welcome card sticks out above a phone held sideways');
  const barLines = await visitor.evaluate(() => {
    const seen = [...document.querySelectorAll('.phone-bar .transport-btn.phone-action')].filter((button) => button.getClientRects().length);
    return new Set(seen.map((button) => Math.round(button.getBoundingClientRect().top))).size;
  });
  if (barLines !== 1) menuModes.push(`the bar takes ${barLines} lines on a phone held sideways`);
  await visitor.setViewportSize({ width: 390, height: 664 });
  await sleep(500);
  await visitor.tap('.phone-settings-btn');
  if (await visitor.$('#welcome-card')) menuModes.push('Settings leaves the welcome card over the menu');
  // The arrow keys start on a setting: on the Pro button, one press of → would leave Simple.
  if (await visitor.evaluate(() => document.querySelector('.menu-mode').classList.contains('gamepad-menu-focus'))) menuModes.push('the arrow keys start on the Pro button');
  await visitor.evaluate(() => document.querySelector('.menu-mode button').click());
  await visitor.reload({ waitUntil: 'load' });
  await visitor.waitForSelector('.menu-mode', { state: 'attached', timeout: 30000 });
  if (await simpleNow()) menuModes.push('Pro is not remembered');
  await visitor.close();
  const modeErrors = takeErrors();
  check('Simple menu: ten settings; Pro menu: at most two clicks', menuModes.length === 0 && modeErrors.length === 0, `${menuModes.join(', ')} ${modeErrors.slice(0, 2).join(' | ')}`);

  // The Preset list in the menu really changes the look, also while presets glide into each other.
  const listed = await page.evaluate(async () => {
    const q = window.__lobbyQA;
    const before = { shader: q.shader, preset: q.presetName, layers: q.mixerSnapshot() };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    q.openVisual('wormhole');
    await wait(600);
    const pick = (name) => {
      const { $select } = q.settings.presetController;
      $select.value = name;
      $select.dispatchEvent(new Event('change', { bubbles: true }));
    };
    pick('Through the Wormhole and Back');
    await wait(1500);
    const there = q.state.uDeepWay === 1 && q.mixerSnapshot()[0]?.shader === 'marble';
    pick('Stargate Transit');
    await wait(1500);
    const back = q.state.uDeepWay === 0 && q.mixerSnapshot().length === before.layers.length;
    q.openVisual(before.shader);
    q.restoreMixer(before.layers);
    return { there, back };
  });
  check('The Preset list in the menu changes the picture', listed.there && listed.back, JSON.stringify(listed));

  // Rows that come and go above the lit one: the light stays on its row, and never on two.
  const litRows = await qa(() => {
    const { settings } = window.__lobbyQA;
    const lit = () => [...document.querySelectorAll('.gamepad-menu-focus')].map((el) => el.textContent.trim().slice(0, 24)).join(' + ');
    window.__lobbyQA.openMenu();
    settings.refreshNavigableItems();
    const last = settings.navigableItems.findLastIndex((item) => item.kind === 'folder');
    settings.setGamepadFocusIndex(last);
    const start = lit();
    const above = settings.navigableItems.slice(0, last).find((item) => item.kind === 'folder' && item.folder._closed).folder;
    above.open();
    settings.gamepadNavigate(1);
    settings.gamepadNavigate(-1);
    const after = lit();
    above.close();
    settings.gamepadNavigate(1);
    settings.exitGamepadMenu();
    const end = lit();
    settings.gui.close();
    return { start, after, end };
  });
  check(
    'The lit menu row stays the same row when others come and go',
    litRows.start && litRows.after === litRows.start && !litRows.end,
    JSON.stringify(litRows),
  );

  // Share link: copy the look from this page, open it in a fresh tab, and it should match.
  const shareShader = await qa(() => window.__lobbyQA.shaderIds.find((id) => id !== window.__lobbyQA.shader));
  await page.evaluate((id) => window.__lobbyQA.setShader(id), shareShader);
  await sleep(600);
  await qa(() => window.__lobbyQA.setValue('uSpeed', 37));
  await sleep(200);
  const sharedUrl = await qa(() => window.__lobbyQA.shareUrl());
  const sharePage = await context.newPage();
  const shareErrors = [];
  sharePage.on('pageerror', (err) => shareErrors.push(err.message));
  const shareTarget = new URL(sharedUrl);
  shareTarget.searchParams.set('qa', '');
  await sharePage.goto(shareTarget.toString(), { waitUntil: 'load' });
  await sharePage.waitForFunction(() => window.__lobbyQA, null, { timeout: 20000 });
  await sleep(1500);
  const opened = await sharePage.evaluate(() => ({ shader: window.__lobbyQA.shader, speed: window.__lobbyQA.state.uSpeed }));
  await sharePage.close();
  check(
    'A shared look link opens the same mode and settings',
    opened.shader === shareShader && opened.speed === 37 && shareErrors.length === 0,
    `${shareShader} speed 37 -> ${opened.shader} speed ${opened.speed}, link ${sharedUrl.length} chars ${shareErrors.slice(0, 2).join(' | ')}`,
  );

  // Cyclic: every way new squares can appear draws, with and without Smoother steps, and Calm allows no hops.
  await qa(() => window.__lobbyQA.setShader('cyclic'));
  const newSquares = [];
  for (const smoother of [0, 100]) {
    for (const way of [0, 1, 2, 3, 4]) {
      await page.evaluate(([w, m]) => {
        window.__lobbyQA.setValue('uCyclicNew', w);
        window.__lobbyQA.setValue('uCyclicSmoother', m);
      }, [way, smoother]);
      await sleep(250);
      const errors = takeErrors();
      if (errors.length) newSquares.push(`way ${way}, smoother ${smoother}: ${errors[0]}`);
    }
  }
  await qa(() => window.__lobbyQA.setValue('uCyclicNew', 2));
  await qa(() => window.__lobbyQA.setCalm(true));
  await sleep(200);
  if ((await qa(() => window.__lobbyQA.sent('uCyclicNew'))) !== 0) newSquares.push('Calm still bounces');
  await qa(() => window.__lobbyQA.setCalm(false));
  await sleep(200);
  if ((await qa(() => window.__lobbyQA.sent('uCyclicNew'))) !== 2) newSquares.push('Bounce did not come back after Calm');
  await qa(() => ['uCyclicNew', 'uCyclicSmoother'].forEach((key) => window.__lobbyQA.setValue(key, 0)));
  const newSquareErrors = takeErrors();
  check('Cyclic: every way new squares appear draws, and Calm keeps it gentle', newSquares.length === 0 && newSquareErrors.length === 0, `${newSquares.slice(0, 3).join(', ')} ${newSquareErrors.slice(0, 2).join(' | ')}`);

  // Life and Cyclic: the end of the Zoom slider is a real close-up, looks up to 75 keep their size,
  // Calm changes the big cells less often.
  const closeUps = [];
  for (const id of ['life', 'cyclic']) {
    await page.evaluate((s) => window.__lobbyQA.setShader(s), id);
    const zooms = [];
    for (const at of [50, 75, 76, 100]) {
      await page.evaluate((v) => window.__lobbyQA.setValue('uZoom', v), at);
      await sleep(100);
      zooms.push(await qa(() => window.__lobbyQA.sent('uZoom')));
    }
    if (Math.abs(zooms[0] - 1.5) > 0.01 || Math.abs(zooms[1] - 3.122) > 0.01) closeUps.push(`${id}: 50 and 75 gave ${zooms.slice(0, 2)}`);
    if (!(zooms[2] > zooms[1] && zooms[2] < zooms[1] * 1.15) || Math.abs(zooms[3] - 30) > 0.01) closeUps.push(`${id}: 76 and 100 gave ${zooms.slice(2)}`);
    // Life starts from an empty grid here, without seed drops: new cells have to land where you look by themselves.
    if (id === 'life') {
      await qa(() => {
        const sim = window.__lobbyQA.sims.life;
        window.__lobbyQA.setValue('uSeeds', 0);
        sim.initMaterial.uniforms.uDensity.value = 0;
        sim.reseed();
      });
    }
    // Only a few cells fit, so a single look can be empty. A close-up that is really broken stays empty.
    let seen = 0;
    for (let look = 0; look < 12 && seen < BLANK_CONTRAST; look += 1) {
      await sleep(700);
      seen = await imageContrast(await page.screenshot({ clip: { x: 0, y: 100, width: 640, height: 500 } }));
    }
    if (seen < BLANK_CONTRAST) closeUps.push(`${id}: nothing to see at 100 in 12 looks`);
    if (id === 'life') await qa(() => window.__lobbyQA.setValue('uSeeds', window.__lobbyQA.defaultValues().uSeeds));
    const pace = await page.evaluate((s) => {
      const sim = window.__lobbyQA.sims[s];
      const real = sim.runSteps;
      const seen = [];
      sim.runSteps = (dt, perSecond) => seen.push(perSecond);
      const params = { speed: 0.07, aspect: 1.7, uniforms: { uZoom: { value: 30 } } };
      sim.step(0, { ...params, calm: false }, 'qa1');
      sim.step(0, { ...params, calm: true }, 'qa2');
      sim.runSteps = real;
      return seen[1] / seen[0];
    }, id);
    if (Math.abs(pace - 1 / 6) > 0.01) closeUps.push(`${id}: Calm runs at ${pace} of the pace up close`);
    await qa(() => window.__lobbyQA.setValue('uZoom', 50));
  }
  const closeUpErrors = takeErrors();
  check('Life and Cyclic: the Zoom slider ends in a close-up, and Calm keeps it slow', closeUps.length === 0 && closeUpErrors.length === 0, `${closeUps.join(', ')} ${closeUpErrors.slice(0, 2).join(' | ')}`);

  // Calm: with Speed at 90, the speed sent to the picture drops while Calm is on, and the slider stays at 90.
  await qa(() => window.__lobbyQA.setValue('uSpeed', 90));
  await sleep(200);
  const calmBefore = await qa(() => window.__lobbyQA.calmSpeedSent());
  await qa(() => window.__lobbyQA.setCalm(true));
  await sleep(200);
  const calmOn = await qa(() => ({ sent: window.__lobbyQA.calmSpeedSent(), slider: window.__lobbyQA.state.uSpeed }));
  await qa(() => window.__lobbyQA.setCalm(false));
  await sleep(200);
  const calmAfter = await qa(() => window.__lobbyQA.calmSpeedSent());
  const calmErrors = takeErrors();
  check(
    'Calm caps speed and lets go again',
    calmOn.sent < calmBefore && calmOn.slider === 90 && calmAfter === calmBefore && calmErrors.length === 0,
    `speed sent ${calmBefore} -> ${calmOn.sent} (slider ${calmOn.slider}) -> ${calmAfter} ${calmErrors.slice(0, 2).join(' | ')}`,
  );

  // Text overlay: every setting must change how the text is drawn, and the section's reset must bring it back.
  const text = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const el = document.getElementById('hero-text');
    const controls = Object.fromEntries(
      window.__lobbyQA.controllers().filter((c) => /^text[A-Z]/.test(c.property)).map((c) => [c.property, c]),
    );
    const input = document.getElementById('notepad-input');
    const type = async (value) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await wait(260);
    };
    const look = () => `${el.dataset.color}${el.dataset.align}${el.dataset.position}${el.style.cssText}${el.innerHTML}`;
    const reset = () => controls.textFont.parent.$title.querySelector('.section-reset').click();
    const problems = [];
    controls.textEnabled.setValue(true);
    await type('Hello lobby');
    reset();
    const plain = look();
    const needs = {
      textColor1: { textColor: 'custom' }, textColor2: { textColor: 'gradient' },
      textOutlineColor: { textStroke: 50 }, textGlowColor: { textGlow: 50 },
      textBoxColor: { textBox: 50 }, textBoxRound: { textBox: 50 }, textShapeAmount: { textShape: 'arch' },
    };
    const values = { textColor1: '#00ff00', textColor2: '#0000ff', textOutlineColor: 'color2', textGlowColor: 'color2', textBoxColor: 'color2', textOpacity: 40, textSize: 70 };
    const later = new Set(['textEnabled', 'textEffectAmount', 'textEffectSpeed', 'textDrift', 'textDriftSpeed', 'textDriftDirection', 'textBeat', 'textCycle', 'textCycleSeconds', 'textEffect', 'textAutoFit', 'textReact', 'textReactAmount', 'textMusicGlow', 'textMusicColor']);
    for (const [key, ctrl] of Object.entries(controls)) {
      if (later.has(key)) continue;
      for (const [need, value] of Object.entries(needs[key] ?? {})) controls[need].setValue(value);
      const before = look();
      const choices = ctrl._values;
      ctrl.setValue(values[key] ?? (choices ? choices.find((v) => v !== ctrl.getValue()) : typeof ctrl.getValue() === 'boolean' ? !ctrl.getValue() : ctrl._max));
      if (look() === before) problems.push(`${key} changed nothing`);
      reset();
      if (look() !== plain) problems.push(`${key} did not reset`);
    }
    for (const effect of controls.textEffect._values.filter((v) => v !== 'none')) {
      controls.textEffect.setValue(effect);
      controls.textEffectSpeed.setValue(100);
      const seen = new Set();
      for (let i = 0; i < 12; i += 1) {
        await wait(60);
        seen.add(look());
      }
      if (seen.size < 2) problems.push(`animation ${effect} stands still`);
    }
    reset();
    for (const key of ['textLook', 'textShape', 'textStyle']) {
      const seen = new Set();
      for (const value of controls[key]._values) {
        controls[key].setValue(value);
        await wait(30);
        const r = el.getBoundingClientRect();
        if (!Number.isFinite(r.width) || /NaN|undefined/.test(look())) problems.push(`${key} ${value} draws nonsense`);
        seen.add(`${el.dataset.look}${el.style.cssText}${el.innerHTML}`);
      }
      if (seen.size < controls[key]._values.length) problems.push(`two choices of ${key} look the same`);
      reset();
      await wait(30);
      if (look() !== plain) problems.push(`${key} did not reset`);
    }
    for (const key of ['textMusicGlow', 'textMusicColor']) {
      controls[key].setValue(100);
      const before = look();
      await wait(300);
      if (look() === before) problems.push(`${key} stands still`);
      reset();
    }
    // Calm: the wild animations play as a gentle one, and come back afterwards.
    controls.textEffect.setValue('shatter');
    await wait(60);
    const until = async (test) => {
      for (let i = 0; i < 60 && !test(); i += 1) await wait(50);
      return test();
    };
    window.__lobbyQA.setCalm(true);
    if (!(await until(() => !el.querySelector('.text-shard')))) problems.push('Calm still shatters the text');
    window.__lobbyQA.setCalm(false);
    if (!(await until(() => el.querySelector('.text-shard')))) problems.push('Shatter did not come back after Calm');
    reset();
    for (const direction of controls.textDriftDirection._values) {
      controls.textDriftDirection.setValue(direction);
      controls.textDrift.setValue(true);
      const before = look();
      await wait(250);
      if (look() === before) problems.push(`drift ${direction} stands still`);
    }
    reset();
    controls.textSize.setValue(1200);
    const r = el.querySelector('.text-ink').getBoundingClientRect();
    if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) problems.push('auto-fit text runs off the screen');
    reset();
    await type('First\n---\nSecond');
    controls.textCycle.setValue(true);
    controls.textCycleSeconds.setValue(2);
    if (el.textContent !== 'First') problems.push(`first message shows "${el.textContent}"`);
    for (let i = 0; i < 80 && el.textContent !== 'Second'; i += 1) await wait(100);
    if (el.textContent !== 'Second') problems.push('messages do not rotate');
    reset();
    await type('{time}');
    if (!/\d/.test(el.textContent)) problems.push(`{time} shows "${el.textContent}"`);
    await type('');
    controls.textEnabled.setValue(false);
    return { problems, count: Object.keys(controls).length };
  });
  const textErrors = takeErrors();
  check(
    'Text overlay settings all work and reset',
    text.problems.length === 0 && textErrors.length === 0,
    `${text.count} settings ${text.problems.join(', ')} ${textErrors.slice(0, 2).join(' | ')}`,
  );

  // Logos: every drawing of every pack loads, every movement and effect moves, and all of it resets.
  const logos = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const q = window.__lobbyQA;
    const controls = Object.fromEntries(q.controllers().map((c) => [c.property, c]));
    const img = document.querySelector('.hero-logo-mark');
    // A busy computer can take a while to draw the next frame, so wait for the thing itself.
    const until = async (test) => {
      for (let i = 0; i < 60 && !test(); i += 1) await wait(50);
      return test();
    };
    const problems = [];
    const loads = [];
    const row = (key) => q.controllers().find((c) => c.property === key); // the symbol row is rebuilt with each pack
    for (const pack of controls.logoPack._values.filter((v) => v !== 'none')) {
      controls.logoPack.setValue(pack);
      for (const variant of controls.logoPackVariant._values) {
        controls.logoPackVariant.setValue(variant);
        for (const id of row('logoPackSymbol')._values) {
          row('logoPackSymbol').setValue(id);
          const test = new Image();
          test.src = img.getAttribute('src');
          loads.push(test.decode().catch(() => problems.push(`${pack} ${id} ${variant} does not load`)));
        }
      }
    }
    await Promise.all(loads);
    controls.logoPack.setValue('party');
    const small = document.createElement('canvas');
    small.width = 96;
    small.height = 54;
    const pen = small.getContext('2d', { willReadFrequently: true });
    const drawn = () => {
      pen.clearRect(0, 0, 96, 54);
      pen.drawImage(q.logoFx.state.canvas, 0, 0, 96, 54);
      return pen.getImageData(0, 0, 96, 54).data.join();
    };
    const empty = new Array(96 * 54 * 4).fill(0).join();
    controls.logoFxSpeed.setValue(100);
    for (const key of ['logoMove', 'logoFx']) {
      controls.logoMove.setValue('none');
      controls.logoFx.setValue('none');
      if (!(await until(() => !q.logoFx.state.shown && !img.style.visibility))) problems.push('a still logo is not the plain image');
      for (const value of controls[key]._values.filter((v) => v !== 'none' && v !== 'auto')) {
        controls[key].setValue(value);
        const seen = new Set();
        for (let i = 0; i < 40 && seen.size < 3; i += 1) {
          await wait(40);
          if (q.logoFx.state.canvas && q.logoFx.state.shown) seen.add(drawn());
        }
        seen.delete(empty);
        if (seen.size < 2) problems.push(`${key} ${value} stands still`);
      }
    }
    controls.logoCopies.setValue(12);
    controls.logoGlow.setValue(80);
    controls.logoFx.setValue('shatter');
    await wait(200);
    q.setCalm(true);
    if (!(await until(() => q.logoFx.state.playing.includes('flag')))) problems.push(`Calm plays ${q.logoFx.state.playing}`);
    q.setCalm(false);
    controls.logoMove.parent.$title.querySelector('.section-reset').click();
    controls.logoPackVariant.setValue('white');
    controls.logoPack.setValue('pride');
    if (!(await until(() => !q.logoFx.state.shown))) problems.push('the Pride pack no longer stands still by itself');
    controls.logoPack.setValue('none');
    await wait(60);
    return { problems, count: loads.length };
  });
  const logoErrors = takeErrors();
  check(
    'Logo packs all load, and every movement and effect moves',
    logos.problems.length === 0 && logoErrors.length === 0,
    `${logos.count} drawings ${logos.problems.join(', ')} ${logoErrors.slice(0, 2).join(' | ')}`,
  );

  // Click effects: every effect plays on every kind of control and leaves nothing behind.
  await qa(() => window.__lobbyQA.openMenu());
  await qa(() => window.__lobbyQA.openAllFolders());
  await sleep(400);
  const clickFx = await page.evaluate(async () => {
    const q = window.__lobbyQA;
    const fx = q.clickEffects;
    const problems = [];
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const expect = (ok, what) => { if (!ok) problems.push(what); };
    const saved = { ...fx.settings };
    const touched = ['fpsLock', 'uFxBorder'].map((key) => [key, q.state[key]]);
    const smooth = q.smoothTransitions;
    const use = (values) => { Object.assign(fx.settings, values); fx.save(); };
    const ctrl = (key) => q.controllers().find((c) => c.property === key);
    const down = (el, extra) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', ...extra }));
    const press = {
      button: () => ctrl('tryIt').$button.click(),
      switch: () => ctrl('fpsLock').$input.click(),
      choice: () => ctrl('uFxBorder').domElement.querySelector('.option-step').click(),
      slider: () => down(ctrl('clickSize').domElement.querySelector('.slider')),
      section: () => ctrl('uFxLightning').parent.$title.click(), // not the section the choice row is in
      toolbar: () => document.querySelector('.lil-gui.root:not(.phone-bar) .smooth-btn').click(),
    };
    const effects = ctrl('clickEffect')._values.filter((id) => id !== 'off');
    for (const id of effects) {
      use({ clickEffect: id, clickSeconds: 0.2 });
      for (const [kind, go] of Object.entries(press)) {
        go();
        expect(fx.playing === 1, `${id} on ${kind}: ${fx.playing} playing`);
        fx.cancel();
        expect(fx.idle, `${id} on ${kind}: left something behind`);
      }
      press.button();
      await wait(450);
      expect(fx.idle, `${id} did not finish`);
    }
    // Strength is how far an effect reaches, whatever its brightness: measure the farthest drawn pixel.
    ctrl('tryIt').domElement.scrollIntoView({ block: 'center' }); // effects stop on a row that is scrolled away
    await wait(100);
    const reachOf = async (id, clickStrength) => {
      use({ clickEffect: id, clickStrength, clickSeconds: 0.3 });
      press.button();
      const box = ctrl('tryIt').$button.getBoundingClientRect();
      let far = 0;
      while (!fx.idle) {
        const canvas = document.querySelector('#click-effects-layer canvas');
        if (canvas) {
          const scale = canvas.width / canvas.getBoundingClientRect().width;
          const pad = (canvas.height - box.height * scale) / 2;
          const { data, width, height } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
          let top = 0;
          while (top < height && !data.subarray(top * width * 4, (top + 1) * width * 4).some((v, i) => i % 4 === 3 && v > 12)) top += 1;
          far = Math.max(far, (pad - top) / scale);
        }
        await wait(30);
      }
      return far;
    };
    for (const id of effects.filter((e) => e !== 'random')) {
      const near = await reachOf(id, 20);
      const far = await reachOf(id, 90);
      expect(far > near * 1.8, `${id}: strength 20 reaches ${near.toFixed(0)} px, 90 reaches ${far.toFixed(0)} px`);
    }
    use({ clickStrength: saved.clickStrength });

    use({ clickEffect: 'off' });
    for (const go of Object.values(press)) go();
    expect(fx.idle, 'Off still plays');

    // The visual is changed while its sliders are glowing: the old rows go, and the light with them.
    use({ clickEffect: 'glow', clickSeconds: 2 });
    const shader = q.shader;
    down(ctrl('uSpeed').domElement.querySelector('.slider'));
    q.controllers().filter((c) => c.property?.startsWith('u') && c.domElement.offsetParent).slice(0, 3).forEach((c) => fx.play(c.domElement));
    q.setShader(q.shaderIds.find((id) => id !== shader));
    await wait(2300);
    expect(fx.idle, 'rebuilding the menu left an effect running');
    q.setShader(shader);

    // Calm: Blink becomes a glow that fades in, and quick clicks don't restart it.
    use({ clickEffect: 'blink', clickSeconds: 0.2 });
    q.setCalm(true);
    press.button();
    press.button();
    expect(fx.nowPlaying.join() === 'glow', `Calm plays ${fx.nowPlaying.join()}`);
    q.setCalm(false);
    fx.cancel();

    // They belong to the menu: not in the values that presets, links and Randomize use.
    expect(!Object.keys({ ...q.state, ...q.values() }).some((key) => key in saved), 'settings leaked into the look');
    expect(JSON.parse(localStorage.getItem('lobby-click-effects')).clickEffect === 'blink', 'settings were not remembered');
    use(saved);
    for (const key of Object.keys(saved)) ctrl(key).updateDisplay();
    for (const [key, value] of touched) ctrl(key).setValue(value);
    if (q.smoothTransitions !== smooth) press.toolbar();
    fx.cancel();
    return { problems, count: effects.length };
  });
  const clickErrors = takeErrors();
  check(
    'Click effects play on every kind of control and leave nothing behind',
    clickFx.problems.length === 0 && clickErrors.length === 0,
    `${clickFx.count} effects ${clickFx.problems.slice(0, 6).join(', ')} ${clickErrors.slice(0, 2).join(' | ')}`,
  );

  // Its own sound: silent and absent until somebody turns it on, then the soundscape follows the visual, clicks
  // are heard and remembered, and it steps back for Music Mode, Pause and Calm. How it sounds is up to
  // scripts/sound-check.mjs.
  const soundProblems = [];
  const sound = () => qa(() => {
    const own = window.__lobbyQA.ownSound;
    const { engine } = own;
    return {
      on: own.on,
      made: Boolean(engine),
      playing: own.playing,
      clock: engine?.ctx.currentTime ?? 0,
      plays: engine?.current?.visual,
      airs: [...(engine?.airs.running.keys() ?? [])],
      weather: [...(engine?.weather.running.keys() ?? [])],
      played: engine?.memory.notes.length ?? 0,
      scape: engine?.loud.scape,
      clicks: engine?.loud.clicks,
      pressed: document.querySelector('.lil-gui.root:not(.phone-bar) .sound-btn').getAttribute('aria-pressed'),
    };
  });
  /** Wait until it is so: a slow machine takes longer to get there. */
  const soundIs = async (what, test) => {
    let now;
    for (let i = 0; i < 40; i += 1) {
      now = await sound();
      if (test(now)) return;
      await sleep(150);
    }
    soundProblems.push(`${what}: ${JSON.stringify(now)}`);
  };
  const soundVisual = await qa(() => window.__lobbyQA.shader);
  await qa(() => {
    const own = window.__lobbyQA.ownSound;
    own.setOn(false); // the menu sweep above flipped the switch
    window.__lobbyQA.openVisual('fireworks');
  });
  const fresh = await context.newPage();
  await fresh.goto(`${base}/?qa`, { waitUntil: 'load' });
  await fresh.waitForFunction(() => window.__lobbyQA, null, { timeout: 20000 });
  if (await fresh.evaluate(() => window.__lobbyQA.ownSound.on || window.__lobbyQA.ownSound.engine)) soundProblems.push('a new page is not silent');
  await fresh.goto(`${base}/?qa&background&sound`, { waitUntil: 'load' });
  await fresh.waitForFunction(() => window.__lobbyQA, null, { timeout: 20000 });
  if (await fresh.evaluate(() => window.__lobbyQA.ownSound)) soundProblems.push('?background has sound');
  await fresh.close();
  await page.bringToFront();
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('KeyS');
  await soundIs('S turns it on', (s) => s.on && s.playing && s.plays === 'fireworks' && s.airs.includes('crickets') && s.pressed === 'true' && s.scape > 0.5);
  const playedBefore = (await sound()).played;
  await page.mouse.click(640, 300);
  await soundIs('a click is heard and remembered', (s) => s.played === playedBefore + 1);
  await qa(() => { window.__lobbyQA.openVisual('cave'); window.__lobbyQA.setValue('uFxRain', 80); });
  await soundIs('it follows the visual and the weather', (s) => s.plays === 'cave' && s.weather.includes('rain'));
  await qa(() => window.__lobbyQA.setValue('uFxRain', 0));
  // Music Mode with a microphone: silent. Listening to itself: it plays, and the picture hears it.
  await qa(() => Object.assign(window.__lobbyQA.musicMode, { enabled: true, source: 'mic' }));
  await soundIs('silent while Music Mode listens to the room', (s) => s.scape < 0.02 && s.clicks < 0.02);
  await qa(async () => {
    const { musicMode } = window.__lobbyQA;
    musicMode.enabled = false;
    musicMode.source = 'own';
    await musicMode.setEnabled(true, () => window.__lobbyQA.values());
  });
  await soundIs('it plays while the picture listens to it', (s) => s.scape > 0.5);
  let heardItself = 0;
  for (let i = 0; i < 40 && heardItself === 0; i += 1) {
    await sleep(150);
    heardItself = await qa(() => window.__lobbyQA.musicMode.level);
  }
  if (!heardItself) soundProblems.push('the picture does not hear its own sound');
  await qa(async () => {
    const { musicMode } = window.__lobbyQA;
    await musicMode.setEnabled(false, () => window.__lobbyQA.values());
    musicMode.source = 'mic';
  });
  // Pause stops the audio clock, Play starts it again.
  await qa(() => window.__lobbyQA.openMenu());
  await sleep(300);
  await page.locator('.lil-gui.root:not(.phone-bar) .play-pause-btn').click();
  await soundIs('Pause is silent', (s) => s.on && !s.playing);
  await page.locator('.lil-gui.root:not(.phone-bar) .play-pause-btn').click();
  await soundIs('Play brings it back', (s) => s.playing);
  // A visual that blooms (its life cycle) is heard, and the clicks that feed it don't set that off.
  const bloom = await qa(() => {
    const { engine } = window.__lobbyQA.ownSound;
    const scape = engine.current;
    let notes = 0;
    scape.note = (...note) => { notes += 1; return Object.getPrototypeOf(scape).note.apply(scape, note); };
    scape.born = engine.ctx.currentTime - 60;
    engine.lived({ type: 'fed', stage: 'blooming' });
    const fed = notes;
    engine.lived({ type: 'stage', stage: 'blooming' });
    delete scape.note;
    return { fed, notes };
  });
  if (bloom.fed || !bloom.notes) soundProblems.push(`blooming: ${JSON.stringify(bloom)}`);
  const calmLife = await qa(() => {
    const { engine } = window.__lobbyQA.ownSound;
    return engine.current.life(engine.ctx.currentTime + 9999, { full: 1, calm: true });
  });
  if (calmLife > 0.5) soundProblems.push(`Calm lets it get as busy as ${calmLife}`);
  // Layers join in, a text that types is heard, and so are a new look and another visual.
  const calls = await qa(async () => {
    const q = window.__lobbyQA;
    const { engine } = q.ownSound;
    const heard = [];
    for (const name of ['move', 'changed']) {
      const real = engine[name];
      engine[name] = (...about) => { heard.push(`${name} ${typeof about[0] === 'string' ? about[0] : Boolean(about[0]?.visual)}`); real.apply(engine, about); };
    }
    const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
    const text = document.querySelector('#notepad-input');
    const was = text.value;
    const set = (key, value) => q.controllers().find((c) => c.property === key).setValue(value);
    text.value = 'Hello lobby';
    text.dispatchEvent(new Event('input', { bubbles: true }));
    set('textEnabled', true);
    set('textEffect', 'typewriter');
    await pause(1500);
    set('textEffect', 'none');
    set('textEnabled', false);
    text.value = was;
    text.dispatchEvent(new Event('input', { bubbles: true }));
    document.dispatchEvent(new CustomEvent('lobby-preset-next'));
    await pause(400);
    q.openVisual('aurora');
    q.addLayer('city');
    await pause(1200);
    const guests = [...(engine.current?.guests.keys() ?? [])];
    delete engine.move;
    delete engine.changed;
    return { heard: [...new Set(heard)], guests };
  });
  for (const want of ['move typewriter', 'changed false', 'changed true']) if (!calls.heard.includes(want)) soundProblems.push(`not heard: ${want} (${calls.heard})`);
  if (!calls.guests.includes('skycity')) soundProblems.push(`a layer does not join in (${calls.guests})`); // a new City layer has the towers of the future
  await qa(() => [...document.querySelectorAll('.lil-gui .shader-remove')].pop()?.click());
  // Particles that make a galaxy sound like space, each kind its own way and the tour all of them; weather that
  // falls towards you is close by; and a seed always has the same tune.
  const space = await qa(async () => {
    const q = window.__lobbyQA;
    const { engine } = q.ownSound;
    const wrong = [];
    const until = async (what, test) => {
      for (let i = 0; i < 60; i += 1) {
        if (test()) return;
        await new Promise((done) => { setTimeout(done, 100); });
      }
      wrong.push(what);
    };
    q.openVisual('particles');
    q.setValue('uDance', 1);
    q.setValue('uGalaxy', 5);
    await until('a ring galaxy', () => engine.current?.visual === 'galaxy' && engine.current.kind === 'Ring');
    const { current } = engine;
    q.setValue('uGalaxy', 10);
    await until('the jets of the next galaxy, in the same piece', () => engine.current === current && current.kind === 'With jets' && engine.airs.running.has('jets'));
    const tunes = [];
    for (const seed of [12, 40, 12]) {
      q.setValue('uVariant', seed);
      await until(`seed ${seed}`, () => engine.current.seed === seed);
      tunes.push(JSON.stringify(engine.current.newMotif()));
    }
    if (tunes[0] !== tunes[2] || tunes[0] === tunes[1]) wrong.push(`the tunes of seeds: ${tunes}`);
    q.setValue('uVariant', 0);
    q.setValue('uFxSnow', 70);
    q.setValue('uWxFly', 1);
    await until('snow that lands on you', () => engine.falls === 'toward' && engine.sky.next.landSnow);
    q.setValue('uWxFly', 0);
    q.setValue('uFxSnow', 0);
    q.setValue('uDance', 0);
    await until('back to dust', () => engine.current?.visual === 'particles' && engine.falls === 'down');
    return wrong;
  });
  soundProblems.push(...space.map((what) => `not heard: ${what}`));
  // What happens in the picture is heard: towers that rise, jellyfish that come up, the endless zoom that goes
  // from one visual to the next, night over the gardens and the new kinds of gears.
  const events = await qa(async () => {
    const q = window.__lobbyQA;
    const { engine } = q.ownSound;
    const wrong = [];
    const until = async (what, test, tries = 150) => {
      for (let i = 0; i < tries; i += 1) {
        if (test()) return;
        await new Promise((done) => { setTimeout(done, 100); });
      }
      wrong.push(what);
    };
    const heard = { tower: 0, swimIn: 0, melt: 0 };
    for (const name of ['tower', 'swimIn', 'melt']) {
      const real = engine[name];
      engine[name] = (about) => { heard[name] += 1; real.call(engine, about); };
    }
    const { step } = engine.stairs;
    const stairs = [];
    engine.stairs.step = (number, ...rest) => { stairs.push(number); step.call(engine.stairs, number, ...rest); };
    // A preset remembers what is changed, so everything goes back for the checks that come after this one.
    let before = {};
    const back = () => Object.entries(before).forEach(([key, value]) => q.setValue(key, value));
    const change = (values) => {
      before = Object.fromEntries(Object.keys(values).map((key) => [key, q.values()[key]]));
      Object.entries(values).forEach(([key, value]) => q.setValue(key, value));
    };
    q.openVisual('city');
    change({ uCityStyle: 1, uCityMusic: 100, uCityPace: 100 });
    await until('the city of the future', () => engine.current?.visual === 'skycity');
    await until('a tower that rises', () => heard.tower > 0);
    back();
    q.openVisual('jelly');
    change({ uSpeed: 100, uSwimUp: 100, uSwarm: 10 });
    await until('a jellyfish that comes up', () => heard.swimIn > 0);
    back();
    q.openVisual('gears');
    change({ uGearPlanets: 100 });
    await until('planet gears', () => engine.world.scenes.gears?.planets > 0.9);
    back();
    // A drawing that draws itself: a pencil first, then gears that turn, then another drawing.
    change({ uGearsStyle: 4, uGearsDraw: 100, uSpeed: 50 });
    const drawing = q.visualizer.meshes.gears.material.uniforms;
    await until('the pencil', () => engine.world.scenes.gears?.drawing === 1 && drawing.uGearsPen.value < 1);
    if (drawing.uGearsRun.value) wrong.push('gears that wait until they are drawn');
    drawing.uGearsPen.clock = 0.99;
    await until('gears that turn after the pencil', () => engine.world.scenes.gears?.drawing === 0 && drawing.uGearsRun.value > 0.01);
    drawing.uGearsPen.clock = 3.19;
    await until('a new drawing', () => drawing.uGearsSheet.value === 1 && drawing.uGearsPen.value < 1);
    // Nothing is drawn in the first quarter of most drawings, so that must be over soon, also at a calm pace.
    q.setValue('uGearsDraw', 45); // not change(): back() still has to know the values from before the drawing
    q.setValue('uSpeed', 20);
    drawing.uGearsPen.clock = 0.1;
    const emptySince = performance.now();
    await until('the first lines of a new drawing', () => drawing.uGearsPen.clock > 0.28);
    if (performance.now() - emptySince > 3000) wrong.push(`a new drawing that is empty for ${Math.round((performance.now() - emptySince) / 1000)} s`);
    back();
    await until('the whole drawing again', () => drawing.uGearsPen.value === 1 && drawing.uGearsSheet.value === 0);
    // Each way of drawing the gears has something of its own, and only real gears are heavy.
    for (const [style, name] of [[1, 'toy'], [3, 'computer'], [5, 'paper']]) {
      change({ uGearsStyle: style });
      await until(`gears drawn as ${name}`, () => engine.world.scenes.gears?.[name] === 1 && engine.world.scenes.gears.metal < 0.5);
      back();
    }
    await until('real gears', () => engine.world.scenes.gears?.metal === 1);
    // One 3D shape melts into the next; switched off halfway, its sound ends.
    change({ uFx3dShape: 9, uFx3dFlow: 1 });
    await until('a shape that is about to melt', () => q.visualizer.camera.flow?.from === 9 && engine.current);
    await new Promise((done) => { setTimeout(done, 500); });
    Object.assign(q.visualizer.camera.flow, { going: 0.001 });
    await until('a shape that melts', () => heard.melt === 1);
    back();
    await until('the end of the melting', () => heard.melt === 2);
    q.openVisual('skygarden');
    change({ uDayHour: 5 });
    await until('crickets at night, and no birds', () => engine.airs.running.has('crickets') && engine.world.scenes.skygarden?.birds < 0.05);
    back();
    q.openVisual('mandala');
    q.addLayer('marble');
    change({ uDeepWay: 1, uDeepSpeed: 100, uDeepStep: 0 });
    await until('the other visual in the endless zoom', () => engine.current?.page === 'marble');
    await until('stairs that go down', () => stairs.length > 2);
    if (stairs.some((number, i) => i && number >= stairs[i - 1])) wrong.push(`stairs that only go down: ${stairs}`);
    back();
    await until('the end of the zoom', () => !engine.world.deep);
    for (const name of ['tower', 'swimIn', 'melt']) delete engine[name];
    delete engine.stairs.step;
    return wrong;
  });
  soundProblems.push(...events.map((what) => `not heard: ${what}`));
  await qa(() => [...document.querySelectorAll('.lil-gui .shader-remove')].pop()?.click());
  // Every visual has a recipe, and none of the settings end up in a look.
  const noRecipe = await qa(() => {
    const { shaderIds, ownSound, state, label } = window.__lobbyQA;
    const moods = ownSound.moods();
    const leaked = Object.keys(ownSound.settings).filter((key) => key in state);
    return [...shaderIds.filter((id) => !moods.includes(id)).map(label), ...leaked.map((key) => `${key} leaked`)];
  });
  if (noRecipe.length) soundProblems.push(`no soundscape: ${noRecipe.join(', ')}`);
  const soundRows = () => qa(() => window.__lobbyQA.controllers().filter((c) => c.property in window.__lobbyQA.ownSound.settings && !c._hidden && !c.parent._hidden).length);
  if (await soundRows() < 10) soundProblems.push('its settings do not show while it is on');
  await page.locator('.lil-gui.root:not(.phone-bar) .sound-btn').click();
  await soundIs('the button turns it off', (s) => !s.on && !s.playing && !s.plays && s.pressed === 'false');
  if (await soundRows()) soundProblems.push('its settings show while it is off');
  await qa((id) => window.__lobbyQA.openVisual(id), soundVisual);
  await sleep(300);
  const soundErrors = takeErrors();
  check('Sound: silent until turned on, follows the picture, answers clicks, steps back for music and Pause', soundProblems.length === 0 && soundErrors.length === 0, `${soundProblems.join(' ; ')} ${soundErrors.slice(0, 2).join(' | ')}`);

  // Smooth changes: sliders glide, palettes mix and choices blend; off and Change speed 100 are at once.
  const smoothProblems = await page.evaluate(async () => {
    const q = window.__lobbyQA;
    const problems = [];
    const expect = (ok, what) => { if (!ok) problems.push(what); };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const rows = q.controllers();
    const row = (name, near) => {
      let folder = rows.find((c) => c.property === near).parent;
      while (!folder.smoothId) folder = folder.parent;
      return folder.controllers.find((c) => c._name === name);
    };
    const keys = ['uFxMirror', 'uMirSlices', 'uMirAngle', 'uPalette'];
    const before = Object.fromEntries(keys.map((key) => [key, q.state[key]]));
    const idle = () => !q.smoothNow.gliding.length && !q.smoothNow.palette && !q.smoothNow.blending;
    q.setValue('uMirSlices', 6);
    expect(idle() && q.sent('uMirSlices') === 6, 'a change glides while the switch is off');
    for (const near of ['uFxMirror', 'uPalette']) {
      row('Smooth changes', near).setValue(true);
      row('Change speed', near).setValue(80); // 2 seconds for a whole slider
    }
    q.setValue('uMirSlices', 17);
    await wait(500);
    const half = q.sent('uMirSlices');
    expect(half > 6 && half < 17 && half === Math.round(half), `slices half-way: ${half}`);
    await wait(1200);
    expect(q.sent('uMirSlices') === 17, `slices ended at ${q.sent('uMirSlices')}`);
    q.setValue('uFxMirror', before.uFxMirror === 2 ? 3 : 2);
    expect(q.smoothNow.blending, 'a choice did not blend');
    q.setValue('uPalette', before.uPalette === 28 ? 30 : 28);
    expect(q.smoothNow.palette, 'the palette did not mix');
    // 2 seconds of mixing, then on visuals whose trails never fade another 2 to start those over.
    for (let i = 0; i < 30 && !idle(); i += 1) await wait(200);
    expect(idle(), `still busy: ${JSON.stringify(q.smoothNow)}`);
    q.setValue('uMirSlices', 6);
    q.nextPreset();
    await wait(100);
    expect(!q.smoothNow.gliding.length && q.sent('uMirSlices') === q.state.uMirSlices, 'a preset was slowed');
    row('Change speed', 'uFxMirror').setValue(100);
    q.setValue('uMirSlices', 21);
    expect(idle() && q.sent('uMirSlices') === 21, 'Change speed 100 is not at once');
    for (const near of ['uFxMirror', 'uPalette']) {
      row('Change speed', near).setValue(85);
      row('Smooth changes', near).setValue(false);
    }
    for (const key of keys) q.setValue(key, before[key]);
    return problems;
  });
  const smoothErrors = takeErrors();
  check('Smooth changes: sliders glide, colors mix, choices blend', smoothProblems.length === 0 && smoothErrors.length === 0, `${smoothProblems.join(', ')} ${smoothErrors.slice(0, 2).join(' | ')}`);

  // Mixer: third section in the menu, and the active visual is first in it whatever is picked.
  const mixer = await page.evaluate(async () => {
    const q = window.__lobbyQA;
    const before = { shader: q.shader, layers: q.mixerSnapshot() };
    q.addLayer('orb');
    const problems = [];
    const section = document.querySelector('.mixer-faders').closest('.lil-gui');
    const third = [...section.parentElement.children].filter((el) => el.classList.contains('lil-gui')).indexOf(section) + 1;
    if (third !== 3) problems.push(`section is number ${third}`);
    for (const id of ['orb', 'mandala', 'spiro']) {
      q.setShader(id);
      await new Promise((r) => setTimeout(r, 150));
      const names = [...section.querySelectorAll('.mixer-channel-name')].map((el) => el.textContent);
      const folder = section.querySelector(':scope > .children > .lil-gui > .title').firstChild.textContent;
      if (names[0] !== q.label(id)) problems.push(`${id}: first channel is ${names[0]}`);
      if (folder !== `${q.label(id)} settings`) problems.push(`${id}: first folder is ${folder}`);
    }
    q.restoreMixer(before.layers);
    q.setShader(before.shader);
    return problems;
  });
  const mixerErrors = takeErrors();
  // The main visual fades with its own fader, and an empty background lets the visual below through.
  const stack = await page.evaluate(async () => {
    const q = window.__lobbyQA;
    const before = { shader: q.shader, layers: q.mixerSnapshot() };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const light = () => {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 36;
      const ctx = c.getContext('2d');
      return new Promise((done) => requestAnimationFrame(() => {
        ctx.drawImage(q.canvas, 0, 0, 64, 36);
        const d = ctx.getImageData(0, 0, 64, 36).data;
        const edge = [];
        for (let x = 0; x < 6; x += 1) for (let y = 0; y < 36; y += 1) edge.push(d[(y * 64 + x) * 4] + d[(y * 64 + x) * 4 + 1] + d[(y * 64 + x) * 4 + 2]);
        done(edge.reduce((a, b) => a + b, 0) / edge.length);
      }));
    };
    const problems = [];
    q.restoreMixer([]);
    q.openVisual('marble');
    await wait(900);
    const alone = await light();
    // Orb leaves the sides of the screen empty, so there Marble must stay as bright as it was.
    const orb = { on: true, shader: 'orb', mix: 100, audio: false };
    q.restoreMixer([{ ...orb, blend: 'See-through' }]);
    await wait(1500);
    const through = await light();
    if (through < alone * 0.7) problems.push(`see-through: ${alone.toFixed(0)} -> ${through.toFixed(0)}`);
    q.restoreMixer([{ ...orb, blend: 'Cover' }]);
    await wait(1500);
    const covered = await light();
    if (covered > alone * 0.4) problems.push(`cover: ${alone.toFixed(0)} -> ${covered.toFixed(0)}`);
    q.restoreMixer([]);
    q.setMainLayer({ mix: 0 });
    await wait(1800);
    const dark = await light();
    if (dark > 6) problems.push(`main at 0 is still ${dark.toFixed(0)}`);
    q.setMainLayer({ mix: 100, on: true });
    await wait(1500);
    if ((await light()) < alone * 0.7) problems.push('main did not come back');
    q.restoreMixer(before.layers);
    q.openVisual(before.shader);
    return problems;
  });
  const stackErrors = takeErrors();
  check('Layers: the main visual fades, and empty backgrounds are see-through', stack.length === 0 && stackErrors.length === 0, `${stack.join(', ')} ${stackErrors.slice(0, 2).join(' | ')}`);
  check('The mixer is third in the menu and starts with the active visual', mixer.length === 0 && mixerErrors.length === 0, `${mixer.join(', ')} ${mixerErrors.slice(0, 2).join(' | ')}`);

  // Mixer by keyboard: two layers of the same visual (the tricky case), walked with the arrows only.
  const mixerBefore = await qa(() => window.__lobbyQA.mixerSnapshot());
  await qa(() => {
    const layer = { on: true, shader: 'orb', mix: 40, blend: 'See-through', audio: false };
    window.__lobbyQA.restoreMixer([{ ...layer }, { ...layer }]);
    window.__lobbyQA.openMenu();
  });
  await sleep(200);
  const layerNow = (i) => page.evaluate((n) => window.__lobbyQA.mixerSnapshot()[n], i);
  /** Which mixer thing has the blue outline: "fader 1", "layer 1", "1 Visual"… */
  const mixerFocus = () => page.evaluate(() => {
    const el = document.querySelector('.gamepad-menu-focus');
    if (!el) return '';
    const channels = [...document.querySelectorAll('.mixer-channel:not(.is-main)')];
    if (channels.includes(el)) return `fader ${channels.indexOf(el)}`;
    const section = document.querySelector('.mixer-faders').parentElement;
    // The first folder is the active visual's own; the layers' folders follow it.
    const folder = [...section.querySelectorAll(':scope > .lil-gui')].findIndex((f) => f.contains(el)) - 1;
    if (el.classList.contains('title')) return el.closest('.lil-gui').contains(section) ? 'mixer' : `layer ${folder}`;
    return `${folder} ${el.querySelector('.name')?.textContent ?? ''}`;
  });
  const arrowTo = async (wanted, limit = 200) => {
    for (let i = 0; i < limit; i += 1) {
      if ((await mixerFocus()) === wanted) return true;
      await page.keyboard.press('ArrowDown');
    }
    return false;
  };
  const mixerKeys = [];
  const expectMixer = (ok, what) => { if (!ok) mixerKeys.push(what); };
  await page.keyboard.press('Home');
  expectMixer(await arrowTo('mixer'), 'mixer section not reached');
  if (await page.evaluate(() => document.querySelector('.mixer-faders').closest('.lil-gui').classList.contains('closed'))) {
    await page.keyboard.press('ArrowRight');
  }
  for (let i = 0; i < 2; i += 1) {
    expectMixer(await arrowTo(`fader ${i}`), `fader ${i} not reached`);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    expectMixer((await layerNow(i)).mix === 51, `fader ${i} went 40 -> ${(await layerNow(i)).mix}, not 51`);
    await page.keyboard.press('Enter');
    expectMixer(!(await layerNow(i)).on, `Enter did not turn layer ${i} off`);
    await page.keyboard.press('Enter');
    expectMixer((await layerNow(i)).on, `Enter did not turn layer ${i} back on`);
  }
  for (let i = 0; i < 2; i += 1) {
    expectMixer(await arrowTo(`layer ${i}`), `layer ${i} not reached`);
    await page.keyboard.press('ArrowLeft'); // close the section, then open it again
    await page.keyboard.press('ArrowRight');
    expectMixer((await mixerFocus()) === `layer ${i}`, `opening layer ${i} jumped to ${await mixerFocus()}`);
    expectMixer(await arrowTo(`${i} Visual`, 6), `Visual of layer ${i} not reached`);
    await page.keyboard.press('ArrowRight');
    expectMixer((await layerNow(i)).shader !== 'orb', `Visual of layer ${i} did not change`);
    expectMixer((await mixerFocus()) === `${i} Visual`, `changing Visual ${i} jumped to ${await mixerFocus()}`);
  }
  await page.keyboard.press('Escape');
  await page.evaluate((layers) => window.__lobbyQA.restoreMixer(layers), mixerBefore);
  const mixerKeyErrors = takeErrors();
  check(
    'Arrow keys reach the mixer faders and each layer\'s Visual',
    mixerKeys.length === 0 && mixerKeyErrors.length === 0,
    `${mixerKeys.slice(0, 5).join(', ')} ${mixerKeyErrors.slice(0, 2).join(' | ')}`,
  );

  // Mirroring & 3D: freeze a still picture, then check that each choice changes it and the defaults bring it back.
  await qa(() => window.__lobbyQA.setShader('mandala'));
  await qa(() => document.querySelector('.lil-gui.root').style.setProperty('visibility', 'hidden'));
  // Only the picture is measured: the fps line and the little message after a drag fade out by themselves.
  const noNotes = await page.addStyleTag({ content: '#perf-readout, #gamepad-toast { visibility: hidden !important; }' });
  const set = (key, value) => page.evaluate(([k, v]) => window.__lobbyQA.setValue(k, v), [key, value]);
  // Off-center and still, so every fold has something to show.
  // Zoomed in, so the picture reaches its edges: a small mandala on black gives "Past the edges" nothing to show.
  // Camera moves run even at Speed 0, and the random keys tested above may have turned them on.
  const stillLook = {
    uSpeed: 0, uPanX: 56, uPanY: 46, uViewZoom: 40, uFx3dTravel: 50,
    uZoom: 80, uRings: 5,
    uViewRotate: 50, uViewSpin: 50, uViewPulse: 0, uViewOrbit: 0, uViewSway: 0, uViewFollow: 0,
    uBrightness: 60, uBeatPunch: 0, uFxWarp: 0, uFxGlitch: 0, uDeepWay: 0,
  };
  const before3d = await page.evaluate((keys) => Object.fromEntries(keys.map((k) => [k, window.__lobbyQA.state[k]])), Object.keys(stillLook));
  for (const [key, value] of Object.entries(stillLook)) await set(key, value);
  const grab = async () => page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 90;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return [...ctx.getImageData(0, 0, c.width, c.height).data];
  }, (await page.screenshot()).toString('base64'));
  const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
  // Sliders ease toward their new value, so wait until two pictures in a row match.
  // A slow computer can take the same frame twice, so new frames have to be drawn in between.
  const settled = async () => {
    let last = await grab();
    for (let i = 0; i < 40; i += 1) {
      const frame = await qa(() => window.__lobbyQA.visualizer.frameId);
      await sleep(250);
      await page.waitForFunction((from) => window.__lobbyQA.visualizer.frameId > from + 1, frame, { timeout: 20000 });
      const next = await grab();
      if (difference(last, next) < 0.02) return next;
      last = next;
    }
    return last;
  };
  // How much a setting changed the picture. A slider eases in, and a small change can start so slowly that two
  // pictures in a row match before it has really begun: when it seems too little, look again a little later.
  const changeFrom = async (before, enough) => {
    let changed = difference(before, await settled());
    for (let i = 0; i < 5 && changed < enough; i += 1) {
      await sleep(1000);
      changed = difference(before, await grab());
    }
    return changed;
  };
  // The random keys and presets tested above may have left some of these on.
  const defaults = { uSurfShine: 100, uSurfTexture: 0, uSurfBump: 50, uSurfSize: 50, uSurfWear: 50, uFxMirror: 0, uMirSlices: 6, uMirAngle: 50, uMirX: 50, uMirFlip: 0, uFxTile: 1, uFxTileStyle: 0, uFxBorder: 0, uFx3dShape: 0, uFx3dTiltX: 50, uFx3dTiltY: 50, uFx3dRelief: 0, uFx3dGlasses: 0, uFx3dBuild: 0 };
  for (const [key, value] of Object.entries(defaults)) await set(key, value);
  const plain = await settled();
  const looks = [
    ...[1, 2, 3, 4, 5, 6].map((v) => [`Mirror ${v}`, { uFxMirror: v }]),
    ['Slices 12', { uFxMirror: 4, uMirSlices: 12 }],
    ['Mirror turn and center', { uFxMirror: 1, uMirAngle: 60, uMirX: 65 }],
    ['Other side', { uFxMirror: 1, uMirFlip: 1 }],
    ...[0, 1, 2].map((v) => [`Repeat style ${v}`, { uFxTile: 3, uFxTileStyle: v }]),
    ...[1, 2, 3].map((v) => [`Past the edges ${v}`, { uFxBorder: v }]),
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((v) => [`3D shape ${v}`, { uFx3dShape: v }]),
    ['Tilt', { uFx3dTiltX: 75, uFx3dTiltY: 30 }],
    ...[1, 2, 3].map((v) => [`Stand out in 3D ${v}`, { uFx3dBuild: v }]),
    ['Raised surface', { uFx3dRelief: 100 }],
    ['3D glasses', { uFx3dGlasses: 100 }],
    ['Shine', { uSurfShine: 0 }],
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((v) => [`Texture ${v}`, { uSurfTexture: v }]),
    ['Bump height', { uSurfTexture: 4, uSurfBump: 0 }],
    ['Texture size', { uSurfTexture: 4, uSurfSize: 100 }],
    ['Wear', { uSurfTexture: 4, uSurfWear: 100 }],
  ];
  const unchanged = [];
  const seen = new Map();
  for (const [name, values] of looks) {
    for (const [key, value] of Object.entries(values)) await set(key, value);
    const picture = await settled();
    await page.screenshot({ path: join(SHOTS, `_look-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`) });
    const same = [['plain', plain], ...seen].find(([, other]) => difference(picture, other) < 0.1);
    if (same) unchanged.push(`${name} looks like ${same[0]}`);
    seen.set(name, picture);
    for (const key of Object.keys(values)) await set(key, defaults[key]);
  }
  // Flow into the next: halfway it is neither shape, at the end it is the next one, and switched off it is the chosen one again.
  const flowProblems = [];
  // A 3D shape rocks a little all the time: hold its clock, or two pictures of the same shape differ.
  await page.evaluate(() => Object.defineProperty(window.__lobbyQA.visualizer.camera, 'clock', { configurable: true, get: () => 3, set() {} }));
  await set('uFx3dShape', 9);
  const knotAlone = await settled();
  // A changed shape comes in under a fade, and a busy computer takes longer over it: look until it is so, 8 seconds at most.
  const soon = async (isSo) => {
    for (let i = 0; i < 32; i += 1) {
      if (isSo(await grab())) return true;
      await sleep(250);
    }
    return false;
  };
  const isKnot = (picture) => difference(knotAlone, picture) < 0.1;
  await set('uFx3dStay', 100);
  await set('uFx3dFlow', 1);
  await sleep(1000);
  if (!(await soon(isKnot))) flowProblems.push('it does not start as the chosen shape');
  const flowTo = (at, going) => page.evaluate(([a, g]) => Object.assign(window.__lobbyQA.visualizer.camera.flow, { at: a, going: g, rested: 0 }), [at, going]);
  await flowTo(2, 0);
  await sleep(500);
  const coil = await settled();
  if (isKnot(coil)) flowProblems.push('the next shape looks like the one before');
  await flowTo(1, 0.4);
  if (!(await soon((picture) => difference(picture, knotAlone) > 0.5 && difference(picture, coil) > 0.5))) flowProblems.push('halfway looks like one of the two');
  await flowTo(1, 0.99);
  await page.waitForFunction(() => window.__lobbyQA.visualizer.camera.flow.at === 2, null, { timeout: 20000 }).catch(() => flowProblems.push('it does not arrive at the next shape'));
  if (!(await soon((picture) => difference(picture, coil) < 0.1))) flowProblems.push('it arrives as another shape');
  await set('uFx3dFlow', 0);
  if (!(await soon(isKnot))) flowProblems.push('switched off, the chosen shape does not come back');
  await set('uFx3dStay', 30);
  await set('uFx3dShape', 0);
  await page.evaluate(() => Object.defineProperty(window.__lobbyQA.visualizer.camera, 'clock', { configurable: true, enumerable: true, writable: true, value: 3 }));
  const flowErrors = takeErrors();
  check('Flow into the next: one 3D shape melts into another', flowProblems.length === 0 && flowErrors.length === 0, `${flowProblems.join(', ')} ${flowErrors.slice(0, 2).join(' | ')}`);
  const restored = difference(plain, await settled());

  // Weather: the settings all effects share each change still snow, and do nothing without weather.
  const shared = {
    uWxDepth: [0, 100],
    uWxDirection: [50, 75], uWxSize: [50, 100], uWxCount: [50, 100], uWxRandom: [50, 0], uWxSoft: [50, 0],
    uWxStrength: [100, 30], uWxGlow: [0, 60], uWxSwirl: [0, 60], uWxColor: [0, 2], uWxFly: [0, 1],
  };
  const weatherProblems = [];
  for (const [key, [, value]] of Object.entries(shared)) await set(key, value);
  if (difference(plain, await settled()) > 0.1) weatherProblems.push('changed the picture with no weather on');
  for (const [key, [normal]] of Object.entries(shared)) await set(key, normal);
  await set('uFxSnow', 70);
  await sleep(1500);
  const falling = await grab();
  await sleep(500);
  if (difference(falling, await grab()) < 0.1) weatherProblems.push('snow does not fall');
  await set('uWxSpeed', 0);
  const snow = await settled();
  if (difference(plain, snow) < 0.1) weatherProblems.push('no snow');
  for (const [key, [normal, value]] of Object.entries(shared)) {
    await set(key, value);
    const changed = await changeFrom(snow, 0.1);
    if (changed < 0.1) weatherProblems.push(`${key} changed nothing (${changed.toFixed(2)})`);
    await set(key, normal);
  }
  // Falls: towards you and away from you are two different pictures, and what lands on you can be seen.
  await set('uWxFly', 1);
  const towards = await settled();
  await set('uWxLand', 0);
  if (await changeFrom(towards, 0.05) < 0.05) weatherProblems.push('nothing lands on you');
  await set('uWxLand', 50);
  await set('uWxFly', 2);
  if (await changeFrom(towards, 0.1) < 0.1) weatherProblems.push('away from you looks like towards you');
  await set('uWxFly', 0);
  // My color: the picker waits until the color is on it, and then colors the snow.
  const picker = () => page.evaluate(() => {
    const { settings } = window.__lobbyQA;
    return settings.uniformControllers.get('uSnowMineR').domElement.previousElementSibling.classList.contains('is-idle');
  });
  if (!(await picker())) weatherProblems.push('the snow color picker does not wait for My color');
  await set('uSnowColor', 11);
  if (await picker()) weatherProblems.push('the snow color picker still waits on My color');
  const mine = await settled();
  await set('uSnowMineG', 0);
  if (difference(mine, await settled()) < 0.1) weatherProblems.push('My color does not color the snow');
  await set('uSnowMineG', 200);
  await set('uSnowColor', 0);
  const snowBack = difference(snow, await settled());
  if (snowBack > 0.1) weatherProblems.push(`normal values did not bring the snow back (${snowBack.toFixed(2)})`);
  // Wind right of the middle blows to the right, as its help text says: the pattern under the pixels goes left, so its count runs down.
  await set('uWxSpeed', 50);
  const blown = async (value) => {
    await set('uFxWind', value);
    await sleep(3500); // the slider eases in
    const carried = () => page.evaluate(() => window.__lobbyQA.windCarried);
    const from = await carried();
    await sleep(1000);
    return (await carried()) - from;
  };
  const right = await blown(100);
  const left = await blown(0);
  if (!(right < -0.05 && left > 0.05)) weatherProblems.push(`wind blows the wrong way (${right}, ${left})`);
  await set('uFxWind', 50);
  await set('uFxSnow', 0);
  await settled();
  const weatherErrors = takeErrors();
  check('Shared weather settings each change the snow, and nothing without weather', weatherProblems.length === 0 && weatherErrors.length === 0, `${weatherProblems.join(', ')} ${weatherErrors.slice(0, 2).join(' | ')}`);

  // Each effect's own settings change that effect and nothing else.
  const own = {
    uFxSnow: { uSnowColor: [0, 7], uSnowSize: [50, 100], uSnowCount: [50, 100], uSnowShape: [0, 4], uSnowSway: [0, 100], uSnowGround: [0, 60] },
    uFxRain: { uRainColor: [0, 7], uRainSize: [50, 100], uRainCount: [50, 100], uRainLength: [50, 0], uRainSplash: [0, 100], uRainGlass: [0, 100], uFxWind: [50, 90] },
    uFxConfetti: { uConfColor: [0, 8], uConfSize: [50, 100], uConfCount: [50, 100], uConfShape: [0, 4], uConfShine: [0, 100] },
    uFxSparkle: { uTwinkleColor: [0, 7], uTwinkleSize: [50, 100], uTwinkleCount: [50, 100], uTwinkleShape: [0, 3], uTwinkleRays: [50, 100] },
    uFxBokeh: { uLightsColor: [0, 7], uLightsSize: [50, 100], uLightsCount: [50, 100], uLightsShape: [0, 2], uLightsRim: [0, 100] },
    uFxLeak: { uLeakSize: [50, 0], uLeakColors: [0, 1], uLeakRays: [0, 100] },
  };
  const ownProblems = [];
  await set('uWxSpeed', 0);
  for (const settings of Object.values(own)) for (const [key, [, value]] of Object.entries(settings)) await set(key, value);
  if (difference(plain, await settled()) > 0.1) ownProblems.push('changed the picture with no weather on');
  for (const settings of Object.values(own)) for (const [key, [normal]] of Object.entries(settings)) await set(key, normal);
  for (const [effect, settings] of Object.entries(own)) {
    await set(effect, 80);
    await sleep(9000); // the effect eases in; an earlier picture is still a little too faint to compare with
    const before = await settled();
    if (difference(plain, before) < 0.02) ownProblems.push(`${effect} shows nothing`);
    for (const [key, [normal, value]] of Object.entries(settings)) {
      await set(key, value);
      const changed = await changeFrom(before, 0.03);
      if (changed < 0.03) ownProblems.push(`${key} changed nothing (${changed.toFixed(2)})`);
      await set(key, normal);
    }
    // Sliders ease in for a few seconds, and the last bit is too slow for settled() to notice.
    let back = Infinity;
    for (let i = 0; i < 12 && back > 0.1; i += 1) {
      await sleep(1000);
      back = difference(before, await grab());
    }
    if (back > 0.1) ownProblems.push(`normal values did not bring ${effect} back (${back.toFixed(2)})`);
    // The next effect starts from the plain picture, with nothing left of this one fading out.
    await set(effect, 0);
    for (let i = 0; i < 12 && difference(plain, await grab()) > 0.02; i += 1) await sleep(1000);
  }
  await set('uWxSpeed', 50);
  await settled();
  const ownErrors = takeErrors();
  check('Each weather effect has settings of its own that change it', ownProblems.length === 0 && ownErrors.length === 0, `${ownProblems.join(', ')} ${ownErrors.slice(0, 2).join(' | ')}`);

  // Auto mouse: moves this still picture, and Off brings it back to where it was.
  const mouseProblems = [];
  await set('uMouseSpeed', 50);
  for (const action of [0, 1]) {
    await set('uMouseAction', action);
    await set('uMousePath', 1);
    await sleep(1500);
    const first = await grab();
    await sleep(700);
    const moved = difference(first, await grab());
    if (moved < 1) mouseProblems.push(`action ${action} did not move (${moved.toFixed(2)})`);
    await set('uMousePath', 0);
    await sleep(3500);
    const left = difference(plain, await settled());
    if (left > 0.1) mouseProblems.push(`action ${action} left the picture shifted (${left.toFixed(2)})`);
  }
  await set('uMouseAction', 0);
  const mouseErrors = takeErrors();
  check('Auto mouse moves the picture and Off brings it back', mouseProblems.length === 0 && mouseErrors.length === 0, `${mouseProblems.join(', ')} ${mouseErrors.slice(0, 2).join(' | ')}`);

  // Ripples: a real click with each option shows, fades away again, and a drag leaves a trail only when asked.
  const rippleProblems = [];
  const rippleDefaults = {
    uViewRipple: 35, uViewRippleStyle: 0, uViewRippleSize: 50, uViewRippleGlow: 0, uViewRippleAuto: 0, uViewRippleSpeed: 50,
    uViewRippleLast: 50, uViewRippleRings: 1, uViewRippleColor: 0, uViewRippleLight: 0, uViewRippleDrag: 0, uViewRippleRain: 50,
  };
  const setAll = async (values) => {
    for (const [key, value] of Object.entries(values)) if (!(await set(key, value))) rippleProblems.push(`no control for ${key}`);
  };
  const clickAndWait = async (values, ms) => {
    await setAll({ ...rippleDefaults, ...values });
    await sleep(1500); // sliders glide to their new values
    await page.mouse.click(500, 330);
    await sleep(ms);
    return difference(plain, await grab());
  };
  for (const [name, values, ms, shows] of [
    ['default', {}, 400, true],
    ['Rainbow', { uViewRippleColor: 1 }, 400, true],
    ['Only light', { uViewRippleLight: 1 }, 400, true],
    // At normal speed a ring has run off the screen after about 2.2 s, whatever its length, so look sooner.
    ['Length 0', { uViewRippleLast: 0, uViewRippleColor: 3 }, 1500, false],
    ['Length 100', { uViewRippleLast: 100, uViewRippleColor: 3 }, 1500, true],
    ['Speed 100', { uViewRippleSpeed: 100, uViewRippleColor: 3 }, 2200, false],
    ['Speed 0', { uViewRippleSpeed: 0, uViewRippleColor: 3 }, 2200, true],
  ]) {
    const seen = await clickAndWait(values, ms);
    if (seen > 0.1 !== shows) rippleProblems.push(`${name}: difference ${seen.toFixed(2)} after ${ms} ms`);
    await setAll({ uViewRippleLast: 0, uViewRippleSpeed: 100 });
    if (difference(plain, await settled()) > 0.1) rippleProblems.push(`${name} did not fade away`);
  }
  for (const drag of [0, 60]) {
    // Slow ripples, so the trail is still on screen once the drag has stopped gliding.
    await setAll({ ...rippleDefaults, uViewRippleDrag: drag, uViewRippleSpeed: 20, uViewRippleLast: 100, uViewRippleColor: 1 });
    await sleep(1500);
    await page.mouse.move(400, 300);
    await page.mouse.down();
    for (let i = 1; i <= 20; i += 1) {
      await page.mouse.move(400 + i * 12, 300);
      await sleep(30);
    }
    await page.mouse.up();
    await sleep(2200);
    const trail = await grab();
    await setAll({ uViewRippleLast: 0 });
    const left = difference(trail, await settled());
    if (left > 0.15 !== drag > 0) rippleProblems.push(`dragging at ${drag}: difference ${left.toFixed(2)}`);
    await setAll({ uPanX: stillLook.uPanX, uPanY: stillLook.uPanY });
  }
  await setAll(rippleDefaults);
  const rippleErrors = takeErrors();
  check('Ripple options show on a click, fade away, and follow a drag only when on', rippleProblems.length === 0 && rippleErrors.length === 0, `${rippleProblems.join(', ')} ${rippleErrors.slice(0, 2).join(' | ')}`);

  // Surface & Texture on a visual that puts it on its own shapes instead of on the finished picture.
  const surfaceProblems = [];
  await qa(() => window.__lobbyQA.setShader('knot'));
  for (const [key, value] of Object.entries(stillLook)) await set(key, value);
  const smooth = await settled();
  for (const [name, key, value] of [['Shine', 'uSurfShine', 0], ['Texture', 'uSurfTexture', 4]]) {
    await set(key, value);
    if (difference(smooth, await settled()) < 0.1) surfaceProblems.push(`${name} does nothing`);
    await set(key, defaults[key]);
  }
  const smoothAgain = difference(smooth, await settled());
  if (smoothAgain > 0.1) surfaceProblems.push(`not back to normal (${smoothAgain.toFixed(3)})`);
  const surfaceErrors = takeErrors();
  check(
    'Shine and Texture work on a visual with its own surfaces',
    surfaceProblems.length === 0 && surfaceErrors.length === 0,
    `${surfaceProblems.join(', ')} ${surfaceErrors.slice(0, 2).join(' | ')}`,
  );
  await qa(() => window.__lobbyQA.setShader('mandala'));
  for (const [key, value] of Object.entries(before3d)) await set(key, value);

  // Clicks inside a visual (src/taps.js): they land on the spot that is shown there, whatever the camera and the
  // mirror do, and only a real click counts. Then one click on every visual that reacts, looking for errors.
  const tapProblems = [];
  const shaderBefore = await qa(() => window.__lobbyQA.shader);
  await qa(() => window.__lobbyQA.openVisual('fireworks'));
  await sleep(1500);
  const tapsNow = () => qa(() => window.__lobbyQA.taps.map(({ x, y }) => [x, y]));
  const tapAt = async (name, values, wanted) => {
    for (const [key, value] of Object.entries(values)) await set(key, value);
    await sleep(4000); // sliders glide to their new values
    await page.mouse.click(1000, 200);
    const all = await tapsNow();
    const [x, y] = all.at(-1) ?? [];
    if (!(Math.hypot(x - wanted[0], y - wanted[1]) < 0.05)) tapProblems.push(`${name}: landed at ${x}, ${y}`);
  };
  // 1280 × 720: this click is half a picture height right of the middle and 0.222 above it.
  await tapAt('plain', { uViewRipple: 0 }, [0.5, 0.222]);
  await tapAt('mirrored', { uFxMirror: 1 }, [-0.5, 0.222]);
  await tapAt('turned', { uFxMirror: 0, uViewRotate: 75 }, [-0.222, 0.5]);
  await set('uViewRotate', 50);
  await sleep(1500);
  await page.waitForFunction(() => window.__lobbyQA.taps.length === 0, null, { timeout: 60000 });
  await page.mouse.click(700, 300, { button: 'right' });
  await page.mouse.click(700, 300, { button: 'middle' });
  await page.mouse.move(600, 300);
  await page.mouse.down();
  await page.mouse.move(700, 340, { steps: 4 });
  await page.mouse.up();
  if ((await tapsNow()).length) tapProblems.push('a drag or another button counted as a click');
  await set('uViewTap', 0);
  await sleep(1500);
  await page.mouse.click(700, 300);
  if ((await tapsNow()).length) tapProblems.push('Click action 0 still did something');
  await set('uViewTap', 50);
  await sleep(1500);
  for (const id of ['fireworks', 'life', 'cyclic', 'reaction', 'frost', 'flow', 'metaballs', 'marble', 'aurora', 'water', 'rain', 'jelly', 'particles', 'skygarden', 'sunwindow', 'gardentown']) {
    await qa((name) => window.__lobbyQA.openVisual(name), id);
    await sleep(600);
    await page.mouse.click(700, 500);
    if (!(await tapsNow()).length) tapProblems.push(`${id} did not get the click`);
    await sleep(400);
  }
  await qa(() => window.__lobbyQA.setCalm(true));
  await qa(() => window.__lobbyQA.openVisual('fireworks'));
  await sleep(600);
  for (let i = 0; i < 4; i += 1) await page.mouse.click(300 + i * 150, 300);
  if ((await tapsNow()).length > 3) tapProblems.push('Calm let a quick row of clicks through');
  await qa(() => window.__lobbyQA.setCalm(false));
  await set('uViewRipple', 35);
  await qa((id) => window.__lobbyQA.openVisual(id), shaderBefore);
  await sleep(600);
  const tapErrors = takeErrors();
  check('Clicks set off something in the visual, at the right spot', tapProblems.length === 0 && tapErrors.length === 0, `${tapProblems.join(', ')} ${tapErrors.slice(0, 2).join(' | ')}`);

  await qa(() => document.querySelector('.lil-gui.root').style.removeProperty('visibility'));
  await noNotes.evaluate((el) => el.remove());
  const lookErrors = takeErrors();
  check(
    'Mirroring and 3D options each change the picture, and resetting brings it back',
    unchanged.length === 0 && restored < 0.1 && lookErrors.length === 0,
    `${looks.length} looks, difference after reset ${restored.toFixed(3)} ${unchanged.join(', ')} ${lookErrors.slice(0, 2).join(' | ')}`,
  );

  // Switching presets: nothing from the look before may be left over, in any section.
  const leftovers = await page.evaluate(async () => {
    const q = window.__lobbyQA;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    q.setShader('orb');
    await wait(200);
    const [first, second] = q.presetNames('orb');
    q.goToPreset(second);
    await wait(100);
    const clean = { ...q.values() };
    q.goToPreset(first);
    await wait(100);
    // Only what the menu shows for this visual: other visuals' sliders are reset when you go to them.
    // The logo is not part of a preset, so its settings stay on purpose.
    const shown = new Set(q.controllers().map((c) => c.property));
    const keys = Object.keys(clean).filter((key) => /^u(?!Logo)/.test(key) && shown.has(key) && typeof clean[key] === 'number');
    for (const key of keys) q.state[key] = clean[key] > 0 ? clean[key] - 1 : clean[key] + 1;
    q.setValue('uSpeed', q.state.uSpeed);
    q.goToPreset(second);
    await wait(100);
    const after = q.values();
    return { count: keys.length, left: keys.filter((key) => after[key] !== clean[key]) };
  });
  const leftoverErrors = takeErrors();
  check(
    'Picking a preset leaves nothing over from the look before',
    leftovers.count > 80 && leftovers.left.length === 0 && leftoverErrors.length === 0,
    `${leftovers.count} settings ${leftovers.left.slice(0, 8).join(', ')} ${leftoverErrors.slice(0, 2).join(' | ')}`,
  );

  // Key list (/), Instrument mode (I), and how they get along with the tutorial and Kiosk.
  const press = async (key) => {
    await page.keyboard.press(key);
    await sleep(250);
  };
  // A keyboard where / and ? sit on other keys (Finnish: Shift+7 and Shift+plus).
  const typeKey = async (key, code) => {
    await page.evaluate(([k, c]) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, shiftKey: true, bubbles: true })), [key, code]);
    await sleep(150);
  };
  const helpState = () => qa(() => `${window.__lobbyQA.keysHelpOpen ? 'keys' : ''}${window.__lobbyQA.tutorialOpen ? 'tutorial' : ''}`);
  const keyProblems = [];
  const expectHelp = async (want, what) => {
    const got = await helpState();
    if (got !== want) keyProblems.push(`${what}: "${got}" is open, not "${want}"`);
  };
  await page.mouse.click(640, 360);
  await press('Slash');
  await expectHelp('keys', '/');
  await page.screenshot({ path: join(SHOTS, '_key-list.png') });
  await press('Shift+Slash');
  await expectHelp('tutorial', '? over the key list');
  await press('Slash');
  await expectHelp('keys', '/ over the tutorial');
  await press('Escape');
  await expectHelp('', 'Esc');
  await typeKey('/', 'Digit7');
  await expectHelp('keys', 'Finnish /');
  await typeKey('?', 'Minus');
  await expectHelp('tutorial', 'Finnish ?');
  await press('Escape');
  await press('KeyI');
  if (!(await qa(() => window.__lobbyQA.instrumentOn))) keyProblems.push('I did not start Instrument mode');
  await press('Digit2');
  const played = await qa(() => window.__lobbyQA.presetName === window.__lobbyQA.presetNames(window.__lobbyQA.shader)[1]);
  if (!played) keyProblems.push('2 did not play the second preset');
  await press('KeyK');
  if (await qa(() => window.__lobbyQA.kioskOn)) keyProblems.push('K started Kiosk while it should play a preset');
  await qa(() => window.__lobbyQA.startKiosk(null));
  await sleep(300);
  if (await qa(() => window.__lobbyQA.instrumentOn)) keyProblems.push('Instrument mode stayed on in Kiosk');
  await press('KeyK');
  if (await qa(() => window.__lobbyQA.kioskOn)) keyProblems.push('K did not leave Kiosk');
  await press('KeyI');
  await press('Escape');
  if (await qa(() => window.__lobbyQA.instrumentOn)) keyProblems.push('Esc did not stop Instrument mode');
  // Letters typed in a menu text box stay in the box.
  await qa(() => window.__lobbyQA.openMenu());
  await qa(() => window.__lobbyQA.openAllFolders());
  await sleep(300);
  await page.evaluate(() => window.__lobbyQA.controllers().find((c) => c.property === 'uSpeed').domElement.querySelector('input').focus());
  await press('KeyI');
  await press('KeyP');
  if (await qa(() => window.__lobbyQA.instrumentOn || window.__lobbyQA.performanceOn)) keyProblems.push('typing in a menu box ran a shortcut');
  await page.evaluate(() => document.activeElement?.blur());
  const instrumentErrors = takeErrors();
  check('Key list, tutorial, Instrument mode and Kiosk work together', keyProblems.length === 0 && instrumentErrors.length === 0, `${keyProblems.join(', ')} ${instrumentErrors.slice(0, 2).join(' | ')}`);

  // Dragging the picture: small moves count (no jumps), and Mouse sensitivity scales them.
  const dragPan = async (sensitivity, px) => {
    await page.evaluate((v) => {
      window.__lobbyQA.controllers().find((c) => c.property === 'mouseSensitivity').setValue(v);
      window.__lobbyQA.setValue('uPanX', 50);
      window.__lobbyQA.setValue('uPanY', 50);
    }, sensitivity);
    await page.mouse.move(640, 360);
    await page.mouse.down();
    const steps = [];
    let last = 50;
    for (let i = 1; i <= px; i += 1) {
      await page.mouse.move(640 + i, 360);
      const now = await qa(() => window.__lobbyQA.state.uPanX);
      steps.push(now - last);
      last = now;
    }
    await page.mouse.up();
    return { total: last - 50, smallest: Math.min(...steps), largest: Math.max(...steps) };
  };
  await qa(() => document.querySelector('.lil-gui.root').style.setProperty('visibility', 'hidden'));
  // The click-effects check above pressed with made-up pointers that never let go; release them.
  await qa(() => document.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 0 })));
  await qa(() => window.__lobbyQA.setShader('kaleido'));
  const dragSlow = await dragPan(25, 24);
  const dragNormal = await dragPan(50, 24);
  const dragFast = await dragPan(75, 24);
  await qa(() => {
    window.__lobbyQA.controllers().find((c) => c.property === 'mouseSensitivity').setValue(50);
    window.__lobbyQA.setValue('uPanX', 50);
    document.querySelector('.lil-gui.root').style.removeProperty('visibility');
  });
  const dragErrors = takeErrors();
  check(
    'Dragging moves the picture evenly and Mouse sensitivity changes how far',
    dragNormal.smallest > 0 && dragNormal.largest < dragNormal.smallest * 1.5
      && dragFast.total > dragNormal.total * 2 && dragSlow.total < dragNormal.total / 2 && dragErrors.length === 0,
    `24 px moves Pan by ${[dragSlow, dragNormal, dragFast].map((d) => d.total.toFixed(2)).join(' / ')} at 25 / 50 / 75 ${dragErrors.slice(0, 2).join(' | ')}`,
  );

  // The mouse does the same on every visual: the left button moves the picture the way the hand goes, the
  // scroll wheel zooms, and dragging with the wheel pressed turns (going round past the end of the slider).
  const turnProblems = [];
  await qa(() => document.querySelector('.lil-gui.root').style.setProperty('visibility', 'hidden'));
  const dragBy = async (dx, dy, button = 'left') => {
    await page.mouse.move(640, 360);
    await page.mouse.down({ button });
    for (let i = 1; i <= 10; i += 1) await page.mouse.move(640 + (dx * i) / 10, 360 + (dy * i) / 10);
    await page.mouse.up({ button });
  };
  const valuesOf = (keys) => page.evaluate((ks) => ks.map((key) => window.__lobbyQA.state[key]), keys);
  for (const [id, turn, panSign] of [['orb', 'uOrbTurnX', 1], ['illusions', 'uIllusionsTurn', 1], ['kaleido', 'uViewRotate', 1], ['spiro', 'uViewRotate', -1], ['knot', 'uTurnX', 1], ['lace', 'uViewRotate', 1], ['marble', 'uViewRotate', 1], ['mirrors', 'uViewRotate', -1], ['blocks', 'uViewRotate', -1], ['cave', 'uViewRotate', -1], ['frost', 'uViewRotate', 1], ['gem', 'uTurnX', 1], ['particles', 'uTurnX', 1]]) {
    const keys = ['uPanX', 'uPanY', turn, 'uZoom'];
    await page.evaluate((s) => window.__lobbyQA.setShader(s), id);
    await page.evaluate((ks) => ks.forEach((key) => window.__lobbyQA.setValue(key, 50)), [...keys, 'uViewRotate']);
    await sleep(200);
    await dragBy(100, 0);
    const moved = await valuesOf(keys);
    if ((moved[0] - 50) * panSign <= 0) turnProblems.push(`${id}: drag right gave pan ${moved[0]}`);
    if (moved[2] !== 50) turnProblems.push(`${id}: a plain drag turned it`);
    await dragBy(100, 0, 'middle');
    const turned = await valuesOf(keys);
    if (!(turned[2] > 52)) turnProblems.push(`${id}: dragging with the wheel pressed did not turn it (${turned[2]})`);
    if (turned[0] !== moved[0] || turned[1] !== moved[1]) turnProblems.push(`${id}: turning also moved it`);
    await page.evaluate((key) => window.__lobbyQA.setValue(key, 99), turn);
    await dragBy(100, 0, 'middle');
    const [round] = await valuesOf([turn]);
    if (!(round >= 0 && round < 50)) turnProblems.push(`${id}: turning past the end gave ${round}`);
    await page.mouse.wheel(0, -100);
    await sleep(50);
    const [closer] = await valuesOf(['uZoom']);
    // Two scrolls: qa-cloud.mjs draws at a quarter size, where a scroll counts four times and one big one is cut off.
    await page.mouse.wheel(0, 100);
    await sleep(50);
    await page.mouse.wheel(0, 100);
    await sleep(50);
    const after = await valuesOf(keys);
    if (!(closer > 50 && after[3] < 50)) turnProblems.push(`${id}: the scroll wheel gave zoom ${closer}, then ${after[3]}`);
    if (after[0] !== moved[0] || after[1] !== moved[1]) turnProblems.push(`${id}: the scroll wheel moved it`);
    await page.evaluate((ks) => ks.forEach((key) => window.__lobbyQA.setValue(key, window.__lobbyQA.defaultValues()[key] ?? 50)), [...keys, 'uViewRotate']);
  }
  // Around you, turning goes against the hand, as if you take hold of the wall: the tunnel, and any picture on a shape.
  for (const [id, shape, turn, way] of [['tunnel', 0, 'uTunnelLookX', -1], ['kaleido', 1, 'uFx3dTurnX', 1], ['kaleido', 8, 'uFx3dTurnX', -1]]) {
    await page.evaluate((s) => window.__lobbyQA.setShader(s), id);
    await page.evaluate(([key, value]) => { window.__lobbyQA.setValue(key, 50); window.__lobbyQA.setValue('uFx3dShape', value); }, [turn, shape]);
    await sleep(200);
    await dragBy(100, 0, 'middle');
    const [turned] = await valuesOf([turn]);
    if (!((turned - 50) * way > 1)) turnProblems.push(`${id} on shape ${shape}: dragging with the wheel pressed gave ${turned}`);
    await page.evaluate((key) => { window.__lobbyQA.setValue('uFx3dShape', 0); window.__lobbyQA.setValue(key, 50); }, turn);
  }
  // A right click, or a press whose release the page never saw, must not leave the picture stuck to the mouse.
  const stuck = await page.evaluate(() => {
    const q = window.__lobbyQA;
    const send = (type, init) => q.canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', ...init }));
    for (const button of [2, 0]) {
      send('pointerdown', { button, buttons: button ? 2 : 1, clientX: 600, clientY: 300 });
      send('pointermove', { button: -1, buttons: 0, clientX: 700, clientY: 300 });
      send('pointermove', { button: -1, buttons: 0, clientX: 800, clientY: 300 });
    }
    return q.state.uPanX !== 50;
  });
  if (stuck) turnProblems.push('the picture follows the mouse with no button pressed');
  await qa(() => document.querySelector('.lil-gui.root').style.removeProperty('visibility'));
  const turnErrors = takeErrors();
  check('Mouse: drag moves, scroll wheel zooms, dragging with the wheel pressed turns', turnProblems.length === 0 && turnErrors.length === 0, `${turnProblems.join(', ')} ${turnErrors.slice(0, 2).join(' | ')}`);

  // Colors: every palette and every Color along choice gives a different picture, and Custom is last.
  await qa(() => window.__lobbyQA.setShader('mandala'));
  await qa(() => window.__lobbyQA.setValue('uSpeed', 0));
  const colorLists = await qa(() => ['uPalette', 'uColorMode'].map((key) => window.__lobbyQA.controllers().find((c) => c.property === key)._values));
  const colorTwins = [];
  for (const [index, key] of ['uPalette', 'uColorMode'].entries()) {
    const seen = new Map();
    for (const value of colorLists[index]) {
      await page.evaluate(([k, v]) => window.__lobbyQA.setValue(k, v), [key, value]);
      await sleep(150);
      const shot = (await page.locator('canvas').first().screenshot()).toString('base64');
      if (seen.has(shot)) colorTwins.push(`${key} ${value} looks like ${seen.get(shot)}`);
      seen.set(shot, value);
    }
    await page.evaluate(([k, v]) => window.__lobbyQA.setValue(k, v), [key, index === 0 ? 10 : 0]);
  }
  const colorErrors = takeErrors();
  check(
    'Every color palette and Color along choice looks different',
    colorLists[0].length === 56 && colorLists[0].at(-1) === 25 && colorTwins.length === 0 && colorErrors.length === 0,
    `${colorLists[0].length} palettes, ${colorLists[1].length} patterns ${colorTwins.slice(0, 4).join(', ')} ${colorErrors.slice(0, 2).join(' | ')}`,
  );

  // The way out of Kiosk without a keyboard, and nothing but the picture until then.
  const exitProblems = [];
  const visible = (selector) => page.evaluate((s) => getComputedStyle(document.querySelector(s)).display !== 'none', selector);
  await qa(() => window.__lobbyQA.startKiosk(null));
  await page.mouse.dblclick(500, 300);
  await sleep(300);
  if (await qa(() => window.__lobbyQA.menuVisible)) exitProblems.push('a double-click opened the menu');
  if (await visible('#perf-readout')) exitProblems.push('the fps line shows');
  const exitBox = await page.locator('.kiosk-exit').boundingBox();
  if (exitBox) {
    await page.mouse.click(exitBox.x + 20, exitBox.y + 20);
    if (!(await qa(() => window.__lobbyQA.kioskOn))) exitProblems.push('a short press left Kiosk');
    await page.mouse.down();
    await sleep(1800);
    await page.mouse.up();
  } else exitProblems.push('no button after moving the mouse');
  if (await qa(() => window.__lobbyQA.kioskOn)) exitProblems.push('holding the button did not leave Kiosk');
  if (await visible('.kiosk-exit')) exitProblems.push('the button stays after Kiosk');
  const exitErrors = takeErrors();
  check('Kiosk: only the picture, and holding the corner button leaves it', exitProblems.length === 0 && exitErrors.length === 0, `${exitProblems.join(', ')} ${exitErrors.slice(0, 2).join(' | ')}`);

  // The menu: 8 groups, every visual in a family, and the search box.
  await qa(() => window.__lobbyQA.openMenu());
  await sleep(300);
  const searchProblems = await page.evaluate(() => {
    const problems = [];
    const groups = document.querySelectorAll('.lil-gui.root:not(.phone-bar) > .children > .lil-gui').length;
    if (groups !== 8) problems.push(`${groups} top sections`);
    const list = document.querySelector('.lil-gui.root:not(.phone-bar) .visual-picker-list');
    const loose = [...list.options].filter((o) => o.parentElement.tagName !== 'OPTGROUP').map((o) => o.textContent);
    if (loose.length) problems.push(`no family: ${loose.join(', ')}`);
    return problems;
  });
  const find = async (text) => {
    await page.click('.menu-search input');
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await sleep(500);
  };
  // Only the settings that were there before: a visual opened for the first time adds its own, which change nothing here.
  const lookNow = () => qa(() => ({ shader: window.__lobbyQA.shader, preset: window.__lobbyQA.presetName, ...window.__lobbyQA.values() }));
  const changedFrom = (was, now) => Object.keys(was).filter((key) => was[key] !== now[key]).slice(0, 4).join(', ');
  await find('snow');
  if (!(await page.evaluate(() => document.querySelector('.search-hit > .name, .search-hit .name')?.textContent.includes('Snow')))) searchProblems.push('snow did not light up its row');
  const lookBefore = await lookNow();
  await find('golden willow');
  if ((await qa(() => window.__lobbyQA.presetName)) !== 'Golden Willow') searchProblems.push('did not open the preset Golden Willow');
  await page.mouse.click(640, 360);
  await page.keyboard.press('Control+KeyZ');
  await sleep(400);
  const afterPreset = changedFrom(lookBefore, await lookNow());
  if (afterPreset) searchProblems.push(`undo of a preset missed ${afterPreset}`);
  await page.keyboard.press('KeyB');
  await sleep(300);
  if (!changedFrom(lookBefore, await lookNow())) searchProblems.push('B changed nothing');
  await page.click('.lil-gui.root:not(.phone-bar) .undo-btn');
  await sleep(400);
  const afterBurst = changedFrom(lookBefore, await lookNow());
  if (afterBurst) searchProblems.push(`undo of B missed ${afterBurst}`);
  // G reaches the box from a hidden menu, and the arrow keys then change the row that was found.
  await page.evaluate(() => document.activeElement?.blur());
  await qa(() => window.__lobbyQA.settings.setVisible(false));
  await page.keyboard.press('KeyG');
  const box = () => page.evaluate(() => ({ on: document.activeElement?.matches('.menu-search input'), text: document.querySelector('.menu-search input').value }));
  const boxNow = await box();
  if (!(await qa(() => window.__lobbyQA.menuVisible)) || !boxNow.on || boxNow.text) searchProblems.push(`G did not open an empty search box (${JSON.stringify(boxNow)})`);
  const bloomWas = await qa(() => window.__lobbyQA.values().uBloom);
  await page.keyboard.type('bloom gg');
  if ((await box()).text !== 'bloom gg') searchProblems.push('g can not be typed in the search box');
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  const bloomNow = await qa(() => window.__lobbyQA.values().uBloom);
  if (!(bloomNow > bloomWas)) searchProblems.push(`the arrow key after a search did not change Bloom (${bloomWas} -> ${bloomNow})`);
  await page.keyboard.press('ArrowLeft');
  const searchErrors = takeErrors();
  check('Menu: 8 groups, families, search, and undo for presets and random looks', searchProblems.length === 0 && searchErrors.length === 0, `${searchProblems.join(', ')} ${searchErrors.slice(0, 2).join(' | ')}`);

  // Grow & change: every visual has a story, and one life goes from seed to a new seed.
  await qa(() => window.__lobbyQA.openVisual('jelly'));
  await sleep(300);
  const lifeProblems = await page.evaluate(async () => {
    const api = window.__lobbyQA;
    const { visualizer } = api;
    const { life } = visualizer;
    const problems = [];
    const frames = async (n) => { for (let i = 0; i < n; i += 1) await new Promise((r) => requestAnimationFrame(r)); };
    const until = async (done, ms = 9000) => {
      for (const from = performance.now(); performance.now() - from < ms && !done(); ) await frames(1);
      return done();
    };
    const uniform = (key) => visualizer.materials[api.shader].uniforms[key]?.value;
    const untold = api.shaderIds.filter((id) => !(life.story(id)?.is && life.story(id).stages?.length === 5));
    if (untold.length) problems.push(`no story: ${untold.join(', ')}`);
    // Someone who picks presets by hand meets a living one in every visual, and can see which it is.
    const lifeless = api.shaderIds.filter((id) => !api.presetNames(id).some((name) => api.lives(name, id)));
    if (lifeless.length) problems.push(`no living preset: ${lifeless.join(', ')}`);
    const signs = [...document.querySelectorAll('.lil-gui option')].filter((option) => option.textContent.startsWith('🌱')).map((option) => option.textContent.slice(3));
    if (!signs.length || signs.some((name) => !api.lives(name, api.shader))) problems.push(`marked as living: ${signs.join(', ') || 'none'}`);
    for (const id of api.shaderIds) {
      const specs = visualizer.specsOf(id);
      const unknown = life.moves(id).filter((key) => !specs[key]);
      if (unknown.length) problems.push(`${id} has no ${unknown.join(', ')}`);
    }
    // A random look tested above may have been a living one: a life fades out over some seconds.
    if (!(await until(() => !life.running, 15000))) problems.push('it runs while Life cycle is 0');
    const before = JSON.stringify(api.values());
    const events = [];
    const stop = life.on((event) => events.push(event.type));
    api.setValue('uLifeAmount', 100);
    if (!(await until(() => life.strength > 0.6))) problems.push('did not start');
    life.age = 0.2;
    await frames(3);
    const young = uniform('uLifeGrow');
    visualizer.tap(0.5, 0.5);
    await frames(3);
    if (life.plants.length !== 1 || !events.includes('planted') || !events.includes('fed')) problems.push(`a click planted ${life.plants.length}`);
    const age = life.age;
    life.age = 0.55;
    await frames(3);
    if (!(uniform('uLifeGrow') > young && uniform('uLifeBloom') > 0.5)) problems.push('did not bloom');
    life.age = 0.86;
    await frames(3);
    if (!(uniform('uLifeOld') > 0.2)) problems.push('did not get old');
    if (!(age > 0.2)) problems.push('stood still');
    const { generation } = life;
    life.endNow();
    await until(() => life.generation > generation, 3000);
    if (life.generation !== generation + 1 || !events.includes('born')) problems.push('no new life after the old one');
    if (life.plants.length) problems.push('old plants in a new life');
    // Lives that follow each other never look alike.
    const looks = [2, 3, 4, 5, 6].map((number) => {
      life.generation = number;
      const { uPalette = 0, uGlobalHue = 0 } = life.steps(api.shader, visualizer.specsOf(api.shader), api.values());
      return `${uPalette} ${Math.round(uGlobalHue)}`;
    });
    if (looks.some((look, i) => look === looks[i + 1])) problems.push(`two lives alike: ${looks.join(' | ')}`);
    if (!(uniform('uLifeKind') > 0)) problems.push('a new life with the old layout');
    api.setValue('uLifeAmount', 0);
    if (!(await until(() => !life.running))) problems.push('did not stop');
    await frames(3);
    if (JSON.stringify(api.values()) !== before) problems.push('it moved a slider');
    stop();
    return problems;
  });
  const lifeErrors = takeErrors();
  check('Grow & change: every visual has a story, clicks plant, and a life ends in a new one', lifeProblems.length === 0 && lifeErrors.length === 0, `${lifeProblems.join(', ')} ${lifeErrors.slice(0, 2).join(' | ')}`);

  // The Seed slider: every visual has other versions of itself, the same number gives the same one, 0 is the look as made.
  const seedProblems = await page.evaluate(async (steps) => {
    const api = window.__lobbyQA;
    const { visualizer: viz } = api;
    const problems = [];
    const was = api.shader;
    const frames = async (n) => { for (let i = 0; i < n; i += 1) await new Promise((r) => requestAnimationFrame(r)); };
    const seedTo = async (seed) => { api.setValue('uVariant', seed); viz.endSmoothChanges(); await frames(3); };
    for (const id of api.shaderIds) {
      const specs = viz.specsOf(id);
      const unknown = Object.keys(steps[id] ?? {}).filter((key) => !specs[key]);
      if (unknown.length) problems.push(`${id} has no ${unknown.join(', ')}`);
      const inShader = (viz.materials[id]?.fragmentShader ?? '').split('uLifeKind').length + (viz.materials[id]?.vertexShader ?? '').split('uLifeKind').length > 3;
      if (!steps[id] && !inShader && !viz.sims[id]) {
        api.openVisual(id); // its simulation was put away
        await frames(3);
      }
      if (!steps[id] && !inShader && !viz.sims[id]?.plant) problems.push(`nothing differs in ${id}`);
    }
    api.openVisual('ribbons');
    await seedTo(0);
    const uniform = (key) => viz.materials.ribbons.uniforms[key]?.value;
    const look = () => [uniform('uLifeKind'), uniform('uShapeWaves'), uniform('uShapeCurl')].map((v) => Math.round(v * 1000)).join();
    const before = look();
    const sliders = JSON.stringify({ ...api.values(), uVariant: 0 });
    await seedTo(7);
    const seven = look();
    await seedTo(8);
    const eight = look();
    if (new Set([before, seven, eight]).size !== 3) problems.push(`versions alike: ${[before, seven, eight].join(' | ')}`);
    await seedTo(7);
    if (look() !== seven) problems.push('7 is not the same twice');
    if (JSON.stringify({ ...api.values(), uVariant: 0 }) !== sliders) problems.push('it moved another slider');
    await seedTo(0);
    if (look() !== before) problems.push('0 is not the look as made');
    // A simulation starts from the seed.
    const start = async (seed) => {
      await seedTo(seed);
      for (let i = 0; i < 60 && !(viz.sims.frost.spots?.length >= 3); i += 1) await frames(1); // the number of crystals glides
      return viz.sims.frost.spots.slice(0, 3).map((spot) => spot.map((v) => v.toFixed(3))).join(' ');
    };
    api.openVisual('frost');
    api.setValue('uIceSeeds', 9);
    await frames(3);
    const [one, two, again] = [await start(1), await start(2), await start(1)];
    if (one === two || one !== again) problems.push('frost does not start from the seed');
    // Its row stands with the settings for every visual, not folded away, and a new preset starts at 0.
    const row = [...document.querySelectorAll('.lil-gui .controller')].find((el) => el.querySelector('.name')?.textContent.trim().startsWith('Seed'));
    if (!row || row.classList.contains('is-spare')) problems.push('no Seed row in the menu');
    api.nextPreset();
    await frames(3);
    if (api.values().uVariant !== 0) problems.push('the seed stays when a preset is picked');
    api.openVisual(was);
    await frames(3);
    return problems;
  }, SEED_STEPS);
  const seedErrors = takeErrors();
  check('Seed: every visual has other versions, the same number gives the same one, 0 is the look as made', seedProblems.length === 0 && seedErrors.length === 0, `${seedProblems.join(', ')} ${seedErrors.slice(0, 2).join(' | ')}`);

  // Endless zoom (src/endlessZoom.js): nothing jumps when the next picture takes over, all visuals get their turn,
  // no more than two are drawn a frame, and clicks land in the picture that is there.
  const deepProblems = await page.evaluate(async () => {
    const api = window.__lobbyQA;
    const { visualizer: viz } = api;
    const { deep } = viz;
    const problems = [];
    const expect = (ok, what) => { if (!ok) problems.push(what); };
    const was = api.shader;
    const layersWere = api.mixerSnapshot();
    const canvas = new OffscreenCanvas(96, 54);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const realDelta = viz.clock.getDelta;
    // Drawn by hand, one frame at a time, with the clock standing still where the pictures are compared.
    const draw = (dt = 0) => { viz.clock.getDelta = () => dt; viz.render(); };
    const shot = (into) => {
      deep.into = into;
      draw();
      ctx.drawImage(viz.renderer.domElement, 0, 0, 96, 54);
      return ctx.getImageData(0, 0, 96, 54).data;
    };
    const differ = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
    try {
      for (const [name, layers, way, twist] of [['one', [], 1, 70], ['two', ['orb'], 1, 40], ['three', ['orb', 'kaleido'], 1, 60], ['out', ['orb', 'kaleido'], 2, 50]]) {
        api.openVisual('mandala');
        api.restoreMixer([]);
        for (const id of layers) api.addLayer(id);
        for (const [key, value] of Object.entries({ uDeepWay: way, uDeepTwist: twist, uDeepShape: 0 })) api.setValue(key, value);
        viz.endSmoothChanges({ pictureToo: true });
        for (let i = 0; i < 40; i += 1) draw(0.05);
        const order = [];
        for (let i = 0; i <= layers.length; i += 1) {
          const last = shot(0.9999);
          const { next } = deep;
          order.push(deep.top.split(' ').at(-1));
          deep.top = next;
          const first = shot(0.0001);
          const jump = differ(last, first);
          expect(jump < 1.5, `${name}: a jump of ${jump.toFixed(1)} when ${next} takes over`);
          expect(deep.needed.length <= 2, `${name}: ${deep.needed.length} visuals in one frame`);
        }
        expect(order.length === new Set(order).size, `${name}: went ${order.join(', ')}`);
        expect(deep.top.split(' ').at(-1) === order[0], `${name}: does not come back to the first`);
        // By itself it goes on, the right way.
        deep.into = 0.5;
        deep.pace = 0;
        draw(0.05);
        expect((deep.into > 0.5) === (way === 1) && deep.into !== 0.5, `${name}: went the wrong way`);
      }
      // A click in the middle is for the picture in the middle, one at the edge for the one around it.
      deep.into = 0.4;
      const inner = deep.find(0.5, 0.5, 16 / 9);
      const outer = deep.find(0.02, 0.5, 16 / 9);
      expect(inner.page === deep.next && outer.page === deep.top, 'a click goes to the wrong picture');
      expect(Math.abs(inner.x - 0.5) < 0.01 && outer.x > 0.1 && outer.x < 0.5, 'a click lands on the wrong spot');
      // Scenery stays on the main visual, and All together makes one picture of everything.
      api.restoreMixer([]);
      api.addLayer('city');
      draw();
      expect(deep.pages.length === 1, 'the city got a turn of its own');
      api.addLayer('orb');
      draw();
      expect(deep.pages.length === 2, 'a new layer got no turn');
      expect(deep.next.endsWith('orb'), 'a new layer is not the next to come');
      api.setValue('uDeepWhat', 1);
      for (let i = 0; i < 3; i += 1) draw(0.05);
      expect(deep.pages.length === 1, 'All together still takes turns');
      api.openVisual('ribbons');
      draw(0.05);
      draw(0.05);
      expect(!deep.on && deep.small.length === 0, 'it goes on after another visual was opened');
    } finally {
      viz.clock.getDelta = realDelta;
      api.restoreMixer(layersWere);
      api.openVisual(was);
    }
    return problems;
  });
  const deepErrors = takeErrors();
  check('Endless zoom: no jumps, every visual gets its turn, at most two drawn at once', deepProblems.length === 0 && deepErrors.length === 0, `${deepProblems.join(', ')} ${deepErrors.slice(0, 2).join(' | ')}`);

  // Scenes: a preset brings its own layers, and takes them along when the next one comes.
  const sceneProblems = await page.evaluate(async () => {
    const api = window.__lobbyQA;
    const { visualizer, presetManager: pm } = api;
    const problems = [];
    const expect = (ok, what) => { if (!ok) problems.push(what); };
    const layers = () => [...api.mixerSnapshot()].map((layer) => layer.shader).join('+');
    const go = (name, shader) => {
      api.openVisual(shader);
      pm.goToByName(name, { shader, immediate: true, randomize: false });
    };
    const remembered = () => JSON.parse(localStorage.getItem('lobby-overlay') || '{}').mixers ?? [];
    api.restoreMixer([]);
    go('Lapland Night', 'aurora');
    expect(layers() === '', `a plain preset brought ${layers()}`);
    go('City under Northern Lights', 'aurora');
    expect(layers() === 'city+water', `the scene has ${layers()}`);
    const [city] = api.mixerSnapshot();
    expect(city?.values.uSkylineLevel === 30 && city.values.uOwnSky === 0, 'the city lost its settings');
    expect(remembered().length === 0, 'the layers of a preset were remembered as your own');
    go('Lapland Night', 'aurora');
    expect(layers() === '', `${layers()} stayed after the scene`);
    // Layers made by hand: a plain preset leaves them, a scene gives them back.
    api.addLayer('kaleido');
    go('Green Fire', 'aurora');
    expect(layers() === 'kaleido', `a plain preset changed your layer to ${layers()}`);
    go('Harbor Fireworks', 'fireworks');
    expect(layers() === 'city+water', `the second scene has ${layers()}`);
    go('New Year', 'fireworks');
    expect(layers() === 'kaleido', `your layer came back as ${layers()}`);
    // Saved with its layers, and an older one without.
    const saved = api.savePreset('QA scene');
    expect(saved.layers?.length === 1 && saved.layers[0].shader === 'kaleido', 'saving lost the layer');
    go('Lapland Night', 'aurora');
    expect(layers() === '', `${layers()} stayed after your own scene`);
    go('QA scene', 'fireworks');
    expect(layers() === 'kaleido', `your own scene has ${layers()}`);
    go('Lapland Night', 'aurora');
    api.restoreMixer([]);
    pm.deleteSaved('QA scene');
    // Scenery on its own is not dark.
    for (const id of ['landscape', 'city', 'water']) {
      api.openVisual(id);
      expect(api.values().uOwnSky === 100, `${id} opens without a sky`);
    }
    visualizer.endSmoothChanges({ pictureToo: true });
    return problems;
  });
  // City: a beat makes buildings rise, slowly, and silence lets them sink. Older cities keep their houses.
  sceneProblems.push(...await qa(async () => {
    const problems = [];
    const { visualizer, openVisual, goToPreset, addLayer, mixerSnapshot, restoreMixer } = window.__lobbyQA;
    openVisual('city');
    goToPreset('Skyline of Sound');
    await new Promise((done) => setTimeout(done, 800));
    const { uCityRise } = visualizer.materials.city.uniforms;
    const heard = { enabled: true, source: 'mic', sensitivity: 65, analyser: { getByteFrequencyData() {} }, freqData: new Uint8Array(1024), freqStamp: 1 };
    const listen = (seconds, beats) => {
      let fastest = 0;
      for (let t = 0; t < seconds; t += 1 / 30) {
        heard.freqData.fill(0);
        heard.freqData.fill(90, 200, 300); // the room is never quite silent, or the picture goes by its own clock
        if (beats) heard.freqData.fill(Math.round(230 * Math.exp(-(t % 0.5) * 8)), 0, 8);
        const was = [...uCityRise.value];
        visualizer.updateSpectrum(1 / 30, heard);
        uCityRise.value.forEach((height, i) => { fastest = Math.max(fastest, Math.abs(height - was[i]) * 30); });
      }
      return { fastest, up: [...uCityRise.value].slice(0, 12).filter((height) => height > 0.3).length };
    };
    const quiet = listen(45, false);
    const loud = listen(25, true);
    if (loud.up < quiet.up + 3) problems.push(`the bass raised ${loud.up} towers, ${quiet.up} stood before it`);
    if (Math.max(quiet.fastest, loud.fastest) > 0.7) problems.push(`a building came up at ${loud.fastest.toFixed(2)} of its height a second`);
    addLayer('city');
    const [fresh] = mixerSnapshot().map((layer) => layer.values);
    if (fresh?.uCityStyle !== 3) problems.push('a new city layer does not start with the towers');
    restoreMixer(mixerSnapshot().map((layer) => ({ ...layer, values: { uSkylineHeight: 48 } })));
    const [old] = mixerSnapshot().map((layer) => layer.values);
    if (old?.uCityStyle !== 0 || old.uCityMusic !== 0 || old.uSkylineWidth !== 40 || old.uSkylineHeight !== 48) problems.push(`an older city layer changed: ${JSON.stringify(old)}`);
    restoreMixer([]);
    goToPreset('Lapland Night');
    return problems;
  }));
  // One Ctrl+Z takes a scene away again, with its layers.
  const sceneLayers = () => qa(() => [...window.__lobbyQA.mixerSnapshot()].map((layer) => layer.shader).join('+'));
  const beforeScene = await sceneLayers();
  await find('harbor fireworks');
  await sleep(1500);
  if ((await sceneLayers()) !== 'city+water') sceneProblems.push(`searching for a scene gave ${await sceneLayers()}`);
  await page.mouse.click(640, 360);
  await page.keyboard.press('Control+KeyZ');
  await sleep(600);
  if ((await sceneLayers()) !== beforeScene) sceneProblems.push(`after undo the layers are ${await sceneLayers()}`);
  const sceneErrors = takeErrors();
  check('Scenes: a preset brings its layers and gives yours back', sceneProblems.length === 0 && sceneErrors.length === 0, `${sceneProblems.join(', ')} ${sceneErrors.slice(0, 2).join(' | ')}`);

  // A show that follows the time of day (src/dayShow.js): the plan, the switch, the preview, and everything back afterwards.
  const dayPage = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const dayErrors = [];
  dayPage.on('pageerror', (error) => dayErrors.push(error.message));
  await dayPage.goto(`${base}/?qa`, { waitUntil: 'load' });
  await dayPage.waitForFunction(() => window.__lobbyQA?.framesDrawn > 3, null, { timeout: 20000 });
  const dayShow = await dayPage.evaluate(async () => {
    const q = window.__lobbyQA;
    const { presetManager: pm, settings, dayPlan } = q;
    const problems = [];
    const row = (name) => settings.gui.controllersRecursive().find((each) => each.property === name);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const at = (month, day, hour, minute = 0) => new Date(2027, month - 1, day, hour, minute);
    if (settings.state.performanceDay) problems.push('it is on at the start');
    // Every line of the plan can be played on every kind of day, and no visual follows itself.
    const parts = new Set();
    for (const [month, day] of [[1, 1], [4, 20], [7, 20], [10, 20], [12, 10], [12, 31]]) {
      for (let hour = 0; hour < 24; hour += 1) {
        dayPlan.stop();
        dayPlan.now = () => at(month, day, hour, 1);
        let last = null;
        for (let i = 0; i < (hour % 4 ? 3 : 45); i += 1) {
          const next = dayPlan.next(last);
          if (!next) { problems.push(`nothing to show on ${day}.${month}. at ${hour}`); break; }
          if (!pm.presets.some((p) => p.shader === next.visual && p.name === next.preset)) problems.push(`there is no ${next.preset}`);
          if (next.first && next.visual === last) problems.push(`${next.visual} twice in a row at ${hour}`);
          last = next.visual;
          parts.add(next.part.id);
        }
      }
    }
    if (parts.size !== 6) problems.push(`parts of the day: ${[...parts]}`);
    // The switch while a show is running, and the colors, Seed and weather it brings.
    q.openVisual('kaleido');
    q.goToPreset(q.presetNames('kaleido')[0]);
    dayPlan.stop();
    dayPlan.now = () => at(1, 15, 23);
    document.dispatchEvent(new CustomEvent('lobby-performance'));
    row('performanceDay').setValue(true);
    if (q.shader !== 'particles') problems.push(`at night it starts with ${q.shader}`);
    if (Math.abs(pm.cycleInterval - 18 * 1.4) > 0.01) problems.push(`a look at night stays ${pm.cycleInterval} s`);
    const inNight = dayPlan.part.palettes.includes(settings.state.uPalette);
    if (!inNight) problems.push(`palette ${settings.state.uPalette} at night`);
    dayPlan.now = () => at(1, 16, 8);
    const seen = [];
    for (let i = 0; i < 4; i += 1) {
      pm.elapsed = 999;
      pm.isTransitioning = false;
      await wait(250);
      seen.push(q.shader);
    }
    if (seen.join() !== 'particles,particles,water,water') problems.push(`from night to dawn: ${seen}`);
    if (!(settings.state.uFxSnow > 0)) problems.push('no snow over the water in winter');
    document.dispatchEvent(new CustomEvent('lobby-performance'));
    row('performanceDay').setValue(false);
    if (dayPlan.item || pm.dress) problems.push('something of the day is left after the show');
    // The preview goes through the whole day, says what time it is, and puts the old look back.
    await wait(300);
    q.openVisual('mandala');
    q.goToPreset('Temple Mandala');
    await wait(100);
    pm.isTransitioning = false;
    settings.setValue?.('uZoom', 61);
    const before = { shader: q.shader, preset: q.presetName, interval: pm.cycleInterval, auto: pm.autoCycle, palette: settings.state.uPalette };
    dayPlan.now = () => at(7, 20, 12);
    const clocks = [];
    row('dayPreview').getValue()();
    for (let i = 0; i < 25 && q.performanceOn; i += 1) {
      await wait(260);
      clocks.push(document.getElementById('day-label')?.textContent.slice(0, 5));
      pm.elapsed = 999;
      await wait(60);
    }
    if (q.performanceOn) problems.push('the preview does not end');
    if (new Set(clocks).size < 17 || clocks[0] < '05:00' || clocks[0] > '06:00') problems.push(`clock ${clocks}`);
    if (!document.getElementById('day-label').hidden) problems.push('the clock stays');
    await wait(400);
    const after = { shader: q.shader, preset: q.presetName, interval: pm.cycleInterval, auto: pm.autoCycle, palette: settings.state.uPalette };
    if (JSON.stringify(after) !== JSON.stringify(before)) problems.push(`before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`);
    // P during a preview stops everything; a second press of the button stops the preview alone.
    row('dayPreview').getValue()();
    document.dispatchEvent(new CustomEvent('lobby-performance'));
    if (q.performanceOn || dayPlan.preview) problems.push('P does not stop the preview');
    return problems;
  });
  await dayPage.goto(`${base}/?qa&background&day`, { waitUntil: 'load' });
  await dayPage.waitForFunction(() => window.__lobbyQA?.framesDrawn > 3, null, { timeout: 20000 });
  if (!(await dayPage.evaluate(() => window.__lobbyQA.dayPlan.item))) dayShow.push('?background&day does not follow the day');
  await dayPage.close();
  check('Follow the time of day: every part has its looks, the switch and the preview work, and everything comes back', dayShow.length === 0 && dayErrors.length === 0, [...dayShow, ...dayErrors].slice(0, 6).join(' | ') || 'dawn to night, four seasons');

  // Undo: a menu press, then Speed moves to 55; Ctrl+Z puts the old value back.
  await qa(() => window.__lobbyQA.setValue('uSpeed', 30));
  await page.evaluate(() => document.querySelector('.lil-gui.root').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await qa(() => window.__lobbyQA.setValue('uSpeed', 55));
  await page.mouse.click(640, 360);
  await page.keyboard.press('Control+KeyZ');
  await sleep(200);
  const undoSpeed = await qa(() => window.__lobbyQA.state.uSpeed);
  const undoErrors = takeErrors();
  check('Ctrl+Z undoes the last slider change', undoSpeed === 30 && undoErrors.length === 0, `Speed 30 -> 55 -> undo -> ${undoSpeed} ${undoErrors.slice(0, 2).join(' | ')}`);

  // Toolbar: the visual's name steps on a click and its list picks one; Reset and its undo.
  const barProblems = [];
  await qa(() => window.__lobbyQA.openMenu());
  await sleep(300);
  const ids = await qa(() => window.__lobbyQA.shaderIds);
  await qa(() => window.__lobbyQA.setShader('mandala'));
  await page.click('.lil-gui.root:not(.phone-bar) .visual-picker-name');
  await sleep(300);
  const stepped = await qa(() => window.__lobbyQA.shader);
  if (stepped !== ids[(ids.indexOf('mandala') + 1) % ids.length]) barProblems.push(`click went to ${stepped}`);
  await page.selectOption('.lil-gui.root:not(.phone-bar) .visual-picker-list', 'kaleido');
  await sleep(300);
  const picked = await qa(() => ({
    shader: window.__lobbyQA.shader,
    name: document.querySelector('.lil-gui.root:not(.phone-bar) .visual-picker-name').textContent,
    label: window.__lobbyQA.label('kaleido'),
  }));
  if (picked.shader !== 'kaleido' || picked.name !== picked.label) barProblems.push(`list gave ${picked.shader} (${picked.name})`);
  const resetState = () => qa(() => {
    const defaults = window.__lobbyQA.defaultValues();
    const values = window.__lobbyQA.values();
    return { off: Object.keys(defaults).filter((key) => key in values && values[key] !== defaults[key]), values };
  });
  const lockColors = () => page.evaluate(() => document.querySelector('.lil-gui.root').querySelectorAll('.preset-override input').forEach((input) => {
    if (input.closest('.title').textContent.includes('Colors')) input.click();
  }));
  await lockColors();
  await qa(() => window.__lobbyQA.setValue('uSpeed', 77));
  await qa(() => window.__lobbyQA.setValue('uSaturation', 13));
  const beforeReset = await resetState();
  await page.click('.lil-gui.root:not(.phone-bar) .reset-btn');
  await sleep(300);
  const lockedReset = await resetState();
  if (lockedReset.off.includes('uSpeed') || lockedReset.values.uSaturation !== 13) barProblems.push('Reset ignored the Colors lock or left Speed');
  await page.keyboard.press('Control+KeyZ');
  await sleep(200);
  const undone = await resetState();
  const notBack = Object.keys(beforeReset.values).filter((key) => undone.values[key] !== beforeReset.values[key]);
  if (notBack.length) barProblems.push(`undo missed ${notBack.slice(0, 4).join(', ')}`);
  await lockColors();
  await page.click('.lil-gui.root:not(.phone-bar) .reset-btn');
  await sleep(300);
  const fullReset = await resetState();
  if (fullReset.off.length) barProblems.push(`Reset left ${fullReset.off.slice(0, 4).join(', ')}`);
  const barErrors = takeErrors();
  check('Toolbar: the visual name steps and picks, Reset goes to defaults and undoes', barProblems.length === 0 && barErrors.length === 0, `${barProblems.join(', ')} ${barErrors.slice(0, 2).join(' | ')}`);

  // ?background inside another website: only the picture, still moving, and deaf to keys, while the
  // website on top has the focus. With a shared look it stays on that look.
  const site = await context.newPage();
  const siteErrors = [];
  site.on('pageerror', (err) => siteErrors.push(err.message));
  await site.route('**/qa-website', (route) => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><body><h1>Website</h1><input autofocus><iframe src="/?qa&background" style="position:fixed;inset:0;width:100%;height:100%;border:0;z-index:-1;pointer-events:none"></iframe></body>`,
  }));
  await site.goto(`${base}/qa-website`, { waitUntil: 'load' });
  const inner = site.frames().find((frame) => frame.url().includes('background'));
  await inner.waitForFunction(() => window.__lobbyQA, null, { timeout: 20000 });
  await sleep(1500);
  const backgroundState = () => inner.evaluate(() => ({
    shown: [...document.body.children].filter((el) => getComputedStyle(el).display !== 'none').map((el) => el.tagName).join(),
    frames: window.__lobbyQA.framesDrawn,
    show: window.__lobbyQA.performanceOn,
    menu: window.__lobbyQA.menuVisible,
  }));
  const bg1 = await backgroundState();
  await inner.evaluate(() => { for (const code of ['KeyP', 'KeyK', 'Space']) document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); });
  await sleep(500);
  const bg2 = await backgroundState();
  await site.screenshot({ path: join(SHOTS, '_background-mode.png') });
  await site.setViewportSize({ width: 390, height: 760 }); // the phone bar must stay hidden too
  await sleep(500);
  const bgPhone = await backgroundState();
  const lookUrl = new URL(sharedUrl);
  lookUrl.searchParams.set('qa', '');
  lookUrl.searchParams.set('background', '');
  await site.goto(lookUrl.toString(), { waitUntil: 'load' });
  await site.waitForFunction(() => window.__lobbyQA, null, { timeout: 20000 });
  await sleep(500);
  const bgShared = await site.evaluate(() => !window.__lobbyQA.performanceOn && window.__lobbyQA.state.uSpeed === 37);
  // Drags, swipes and scrolls must not move the picture, even right on it.
  const stateNow = () => site.evaluate(() => JSON.stringify({ ...window.__lobbyQA.state, perfNote: '' })); // the FPS readout changes by itself
  const beforeDrag = await stateNow();
  await site.mouse.move(100, 300);
  await site.mouse.down();
  await site.mouse.move(300, 500, { steps: 8 });
  await site.mouse.up();
  await site.mouse.wheel(0, 200);
  await sleep(400);
  const bgStill = (await stateNow()) === beforeDrag;
  await site.close();
  check(
    'Background mode shows only the moving picture behind a website',
    bg1.shown === 'CANVAS' && bg2.shown === 'CANVAS' && bgPhone.shown === 'CANVAS' && bg2.frames > bg1.frames && bg1.show && bg2.show && bgShared && bgStill && siteErrors.length === 0,
    `${JSON.stringify(bg1)} -> ${JSON.stringify(bg2)}, phone ${bgPhone.shown}, shared look kept ${bgShared}, drags ignored ${bgStill} ${siteErrors.slice(0, 2).join(' | ')}`,
  );

  // Nothing jumps when the visual, preset or layer changes, also after days of running. A jump is one
  // frame that differs much more from the one before than its neighbors do.
  const calmContext = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const smoothPage = await calmContext.newPage();
  const smoothPageErrors = [];
  smoothPage.on('pageerror', (err) => smoothPageErrors.push(err.message));
  await smoothPage.goto(`${base}/?qa`, { waitUntil: 'load' });
  await smoothPage.waitForFunction(() => window.__lobbyQA, null, { timeout: 20000 });
  await sleep(1000);
  const jumps = await smoothPage.evaluate(async () => {
    const q = window.__lobbyQA;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const set = (key, value) => q.controllers().find((c) => c.property === key).setValue(value);
    const canvasOf = (width, height) => {
      const g = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      return g;
    };
    const half = canvasOf(240, 135);
    const small = canvasOf(48, 27);
    let last = null;
    let steps = [];
    let on = true;
    const look = () => {
      half.drawImage(q.canvas, 0, 0, 240, 135);
      small.drawImage(half.canvas, 0, 0, 48, 27);
      const { data } = small.getImageData(0, 0, 48, 27);
      if (last) steps.push(data.reduce((sum, v, i) => sum + Math.abs(v - last[i]), 0) / (48 * 27 * 3));
      last = data;
      if (on) requestAnimationFrame(look);
    };
    const worst = () => {
      const jump = Math.max(...steps.slice(1, -1).map((step, i) => step - Math.max(steps[i], steps[i + 2])));
      steps = [];
      return Math.round(jump * 10) / 10;
    };
    requestAnimationFrame(look);
    const out = {};
    for (const id of ['mandala', 'orb', 'spiro', 'wormhole']) {
      q.openVisual(id);
      await wait(1500);
      out[id] = worst();
    }
    set('transitionDuration', 1);
    set('performanceInterval', 5);
    q.openVisual('kaleido');
    await wait(1500);
    steps = [];
    q.clock = 5000; // as if it had been running for a day
    document.dispatchEvent(new CustomEvent('lobby-performance'));
    await wait(18500);
    out.performance = worst();
    out.visual = q.shader;
    on = false;
    return out;
  });
  await calmContext.close();
  const { visual: performanceVisual, ...jumpSizes } = jumps;
  check(
    'Nothing jumps when visuals and presets change, and Performance goes on to the next visual',
    Object.values(jumpSizes).every((size) => size < 12) && performanceVisual !== 'kaleido' && smoothPageErrors.length === 0,
    `largest jumps ${JSON.stringify(jumpSizes)}, Performance reached ${performanceVisual} ${smoothPageErrors.slice(0, 2).join(' | ')}`,
  );

  // A show: three presets of a visual, then the next one, and other presets when it comes round again.
  const showPage = await browser.newPage({ viewport: { width: 320, height: 180 } });
  await showPage.goto(`${base}/?qa`, { waitUntil: 'load' });
  await showPage.waitForFunction(() => window.__lobbyQA?.framesDrawn > 3, null, { timeout: 20000 });
  const show = await showPage.evaluate(async () => {
    const q = window.__lobbyQA;
    const { presetManager: pm, settings } = q;
    const problems = [];
    const seen = [];
    pm.subscribe((event, detail) => {
      if (event === 'preset' || event === 'transitionStart') seen.push((detail.to ?? detail.preset).name);
      if (event === 'transitionStart' && !pm.presets.includes(pm.currentPreset)) problems.push('no preset');
    });
    const until = async (done, ms) => {
      for (const from = performance.now(); performance.now() - from < ms && !done(); ) await new Promise((r) => setTimeout(r, 20));
      return done();
    };
    const [first, second] = ['flow', 'kaleido'].map((id) => q.presetNames(id));
    q.openVisual('flow');
    q.goToPreset(first[0]);
    settings.state.performanceInterval = 0.8;
    pm.transitionDuration = 0.2;
    document.dispatchEvent(new CustomEvent('lobby-performance'));
    seen.length = 0;
    await until(() => seen.length >= 6, 20000);
    const expected = [first[1], first[2], ...second.slice(0, 3)].join();
    if (seen.slice(0, 5).join() !== expected) problems.push(`it showed ${seen.slice(0, 5)}, not ${expected}`);
    // As if the last visual of the round were on for the third time.
    const last = Object.keys(q.visualizer.meshes).filter((id) => !['landscape', 'city', 'water'].includes(id)).at(-1);
    q.openVisual(last);
    pm.next();
    pm.next();
    seen.length = 0;
    await until(() => seen.length >= 1, 5000);
    if (q.shader === 'flow' && seen[0] !== first[3]) problems.push(`the second round starts with ${seen[0]}, not ${first[3]}`);
    if (q.presetName !== settings.state.preset) problems.push(`the menu says ${settings.state.preset}, the show plays ${q.presetName}`);
    document.dispatchEvent(new CustomEvent('lobby-performance'));
    // Calm: the new look is there at once, under a still of the old one, instead of gliding there.
    settings.setCalm(true);
    q.openVisual('layers');
    await new Promise((r) => setTimeout(r, 300));
    pm.transitionDuration = 3;
    pm.goToByName('Forest Ripple', { shader: 'layers', randomize: false });
    if (pm.isTransitioning || !q.smoothNow.blending) problems.push('Calm glides from preset to preset');
    settings.setCalm(false);
    return problems;
  });
  await showPage.close();
  check('A show plays three presets of each visual, and others the next round; Calm fades plainly', show.length === 0, show.join(', '));

  // Phone: the bar's layout, Hide, one-finger turn, two-finger drag and pinch, on a visual of each zoom and pan direction.
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  const phone = await phoneContext.newPage();
  const phoneErrors = [];
  phone.on('pageerror', (err) => phoneErrors.push(err.message));
  await phone.goto(`${base}/?qa`, { waitUntil: 'load' });
  await phone.waitForFunction(() => window.__lobbyQA, null, { timeout: 20000 });
  await sleep(1000);
  const phoneProblems = await phone.evaluate(() => {
    const problems = [];
    const top = (selector) => document.querySelector(`.phone-bar ${selector}`).getBoundingClientRect().top;
    if (!window.__lobbyQA.smoothTransitions) problems.push('Smooth transitions starts off');
    if (window.__lobbyQA.controllers().some((c) => c._name === 'Smooth changes' && !c.getValue())) problems.push('Smooth changes starts off');
    if (Math.abs(top('.phone-settings-btn') - top('.transport-preset-btn')) > 8) problems.push('Settings is not in the top row');
    if (document.querySelector('.phone-bar .play-pause-btn').nextElementSibling !== document.querySelector('.phone-hide-btn')) problems.push('Pause is not right before Hide');
    return problems;
  });
  const shown = () => phone.evaluate(() => ['.phone-bar', '#perf-readout'].map((s) => getComputedStyle(document.querySelector(s)).display !== 'none'));
  await phone.tap('.phone-hide-btn');
  if ((await shown()).some(Boolean)) phoneProblems.push('Hide left the bar or the fps line');
  await phone.tap('.phone-show-btn');
  if (!(await shown()).every(Boolean)) phoneProblems.push('Menu did not bring them back');
  // Help reads out what is tapped without pressing it, and a section opened at the bottom moves into sight.
  await phone.tap('.phone-bar .help-btn');
  await phone.tap('.phone-bar .play-pause-btn');
  if (await phone.evaluate(() => window.__lobbyQA.paused || document.querySelector('.help-tip').hidden)) phoneProblems.push('Help on a phone does not read out what is tapped');
  await phone.tap('.phone-bar .help-btn');
  await phone.tap('.phone-settings-btn');
  await phone.tap('.section-title:has-text("Text & Logo")');
  await sleep(1200);
  const inSight = await phone.evaluate(() => {
    const menu = window.__lobbyQA.settings.gui.$children.getBoundingClientRect();
    const section = [...document.querySelectorAll('.lil-gui.section-top')].at(-1).getBoundingClientRect();
    return section.bottom <= menu.bottom + 4 || section.top < menu.top + menu.height / 2;
  });
  if (!inSight) phoneProblems.push('a section opened at the bottom stays out of sight');
  await phone.evaluate(() => window.__lobbyQA.settings.closeAllFolders());
  await phone.tap('.phone-settings-btn');
  const cdp = await phoneContext.newCDPSession(phone);
  const fingers = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const look = () => phone.evaluate(() => ({ pan: window.__lobbyQA.state.uPanX, zoom: window.__lobbyQA.state.uZoom, spin: window.__lobbyQA.state[{ orb: 'uOrbSpinX', illusions: 'uIllusionsSpin', knot: 'uTurnSpinX' }[window.__lobbyQA.shader] ?? 'uViewSpin'] }));
  for (const [id, panSign] of [['kaleido', 1], ['spiro', -1], ['spocks', 1], ['life', -1], ['orb', 1], ['illusions', 1], ['knot', 1]]) {
    await phone.evaluate((s) => {
      window.__lobbyQA.setShader(s);
      window.__lobbyQA.setValue('uZoom', window.__lobbyQA.defaultValues().uZoom);
    }, id);
    await sleep(300);
    const start = await look();
    const swipe = async (dir) => {
      await fingers('touchStart', [[195, 300]]);
      for (let i = 1; i <= 8; i += 1) await fingers('touchMove', [[195 + dir * i * 12, 300]]);
      await fingers('touchEnd', []);
      return look();
    };
    const swiped = await swipe(1);
    if (!(swiped.spin > 53) || swiped.pan !== start.pan) phoneProblems.push(`${id}: swipe right gave turning ${swiped.spin}, pan ${start.pan} to ${swiped.pan}`);
    const stopped = await swipe(-1);
    if (stopped.spin !== 50) phoneProblems.push(`${id}: swiping back left turning at ${stopped.spin}`);
    const other = await swipe(-1);
    if (!(other.spin < 47)) phoneProblems.push(`${id}: swipe left gave turning ${other.spin}`);
    await swipe(1);
    // The camera is now a little turned; straighten it, so right is right again.
    await phone.evaluate(() => window.__lobbyQA.straighten());
    await sleep(2500);
    await fingers('touchStart', [[150, 300], [230, 300]]);
    for (let i = 1; i <= 5; i += 1) await fingers('touchMove', [[150 + i * 12, 300], [230 + i * 12, 300]]);
    await fingers('touchEnd', []);
    const dragged = await look();
    if (dragged.zoom !== start.zoom || dragged.spin !== 50) phoneProblems.push(`${id}: two fingers also changed zoom to ${dragged.zoom} or turning to ${dragged.spin}`);
    if ((dragged.pan - start.pan) * panSign <= 0) phoneProblems.push(`${id}: drag went ${start.pan} to ${dragged.pan}`);
    await fingers('touchStart', [[195, 250], [195, 400]]);
    for (let i = 1; i <= 5; i += 1) await fingers('touchMove', [[195, 250 - i * 6], [195, 400 + i * 6]]);
    await fingers('touchEnd', []);
    const zoomed = await look();
    if (zoomed.zoom - dragged.zoom < 3) phoneProblems.push(`${id}: pinching apart went ${dragged.zoom} to ${zoomed.zoom}`);
  }
  // Phone motion: tilting slides and leans the picture, a shake gives the next preset (not with Calm), and off puts it back.
  const motionProblems = [];
  const hold = (alpha, beta, gamma) => cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha, beta, gamma });
  const motionNow = () => phone.evaluate(() => {
    const { x, y, leanY, roll, zoom } = window.__lobbyQA.phoneMotion;
    return { x, y, leanY, roll, zoom, preset: window.__lobbyQA.presetName, pan: window.__lobbyQA.state.uPanX };
  });
  const shake = () => phone.evaluate(async () => {
    for (const x of [18, 0, -18, 0, 18, 0]) {
      window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x, y: 0, z: 0 } }));
      await new Promise((r) => setTimeout(r, 90));
    }
  });
  await phone.evaluate(() => window.__lobbyQA.setShader('kaleido'));
  await hold(0, 60, 0);
  await phone.tap('.motion-btn');
  await sleep(400);
  const heldStill = await motionNow();
  if (Math.abs(heldStill.x) > 0.01 || heldStill.zoom < 1.05) motionProblems.push(`held still: ${JSON.stringify(heldStill)}`);
  await hold(0, 60, 25);
  await sleep(400);
  const tilted = await motionNow();
  if (!(tilted.x > 0.08 && tilted.leanY < -0.08) || tilted.pan !== heldStill.pan) motionProblems.push(`tilted: ${JSON.stringify(tilted)}`);
  await phone.evaluate(() => window.__lobbyQA.controllers().find((c) => c.property === 'phoneLevel').setValue(true));
  await hold(0, 0, 80);
  await sleep(700);
  const level = await motionNow();
  if (Math.abs(level.roll + Math.PI / 2) > 0.2) motionProblems.push(`on its side it turned ${level.roll}`);
  await shake();
  const shaken = await motionNow();
  if (shaken.preset === tilted.preset) motionProblems.push('a shake did not change the preset');
  await phone.evaluate(() => window.__lobbyQA.setCalm(true));
  await sleep(1300);
  await shake();
  if ((await motionNow()).preset !== shaken.preset) motionProblems.push('a shake changed the preset with Calm on');
  await phone.evaluate(() => window.__lobbyQA.setCalm(false));
  await phone.tap('.motion-btn');
  await sleep(900);
  const motionOff = await motionNow();
  if (Math.abs(motionOff.x) + Math.abs(motionOff.roll) + Math.abs(motionOff.zoom - 1) > 0.01) motionProblems.push(`off: ${JSON.stringify(motionOff)}`);
  check('Phone motion: tilt, stay level, shake, Calm and off', motionProblems.length === 0 && phoneErrors.length === 0, `${motionProblems.join(', ')} ${phoneErrors.slice(0, 2).join(' | ')}`);

  // Turning the phone, losing the graphics memory (phones do that to pages in the background), and drawing fewer pixels.
  const deviceProblems = [];
  await phone.setViewportSize({ width: 760, height: 390 });
  await sleep(500);
  const shapeOf = () => phone.evaluate(() => {
    const { canvas } = window.__lobbyQA;
    return { drawn: canvas.width / canvas.height, seen: canvas.clientWidth / canvas.clientHeight, width: canvas.width, frames: window.__lobbyQA.framesDrawn };
  });
  const turned = await shapeOf();
  if (Math.abs(turned.drawn / turned.seen - 1) > 0.02) deviceProblems.push(`squashed after turning: ${JSON.stringify(turned)}`);
  await phone.setViewportSize({ width: 1180, height: 820 }); // a tablet held sideways
  await sleep(300);
  if (!(await phone.locator('.motion-btn').isVisible())) deviceProblems.push('no phone bar on a tablet held sideways');
  await phone.setViewportSize({ width: 760, height: 390 });
  await sleep(300);
  await phone.evaluate(() => {
    const auto = window.__lobbyQA.autoQuality;
    window.__lobbyQA.autoQualityAllowed = true;
    // 30 frames a second for four seconds, as told by a slow device.
    const known = [];
    const scales = new auto.constructor();
    for (let i = 0; i < 120; i += 1) known.push(scales.frame('slow', 1 / 30));
    window.__qaSlow = known.at(-1);
  });
  await sleep(200); // it learns what is on screen with the next frame
  await phone.evaluate(() => {
    const auto = window.__lobbyQA.autoQuality;
    auto.known.get(auto.id).step = 3;
  });
  await sleep(300);
  const lighter = await shapeOf();
  if (!(await phone.evaluate(() => window.__qaSlow < 1))) deviceProblems.push('Auto quality did not react to 30 fps');
  if (Math.abs(lighter.width / turned.width - 0.6) > 0.02) deviceProblems.push(`Auto quality drew ${lighter.width} instead of 60% of ${turned.width}`);
  await phone.evaluate(() => {
    window.__lobbyQA.autoQualityAllowed = false;
    window.__lobbyQA.setShader('life');
    const lose = window.__lobbyQA.canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    lose.loseContext();
    setTimeout(() => lose.restoreContext(), 300);
  });
  await sleep(1500);
  if ((await imageContrast(await phone.screenshot({ clip: { x: 0, y: 40, width: 760, height: 200 } }))) < BLANK_CONTRAST) deviceProblems.push('no picture after the graphics memory was lost');
  await phoneContext.close();
  check('Turning the phone, Auto quality and lost graphics memory', deviceProblems.length === 0 && phoneErrors.length === 0, `${deviceProblems.join(', ')} ${phoneErrors.slice(0, 2).join(' | ')}`);
  check('Phone: bar layout, Hide, swipe to turn, two-finger drag and pinch', phoneProblems.length === 0 && phoneErrors.length === 0, `${phoneProblems.join(', ')} ${phoneErrors.slice(0, 2).join(' | ')}`);
} catch (err) {
  check('QA run finished', false, String(err?.stack || err).slice(0, 800));
} finally {
  await browser?.close();
  server.kill();
}

finish();

function machineId() {
  return `${process.platform}-${process.arch}-${process.env.QA_MACHINE || ''}${REAL_GPU ? '-gpu' : ''}`;
}

function finish() {
  results.finishedAt = new Date().toISOString();
  results.passed = !failed;
  results.machine = machineId();
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(results, null, 2));

  const lines = [`# QA report ${stamp}`, '', `**${failed ? 'FAILED' : 'PASSED'}** · ${results.browser || ''} · ${machineId()}`, ''];
  for (const c of results.checks) lines.push(`- ${c.ok ? '✅' : '❌'} ${c.name}${c.detail ? ` — ${c.detail}` : ''}`);
  if (results.menuButtons?.length) lines.push('', '## Menu buttons', ...results.menuButtons.map((b) => `- ${b}`));
  if (results.warnings.length) lines.push('', '## Warnings', ...results.warnings.map((w) => `- ${w}`));
  if (Object.keys(results.fps).length) {
    lines.push('', '## FPS', '', '| Shader | FPS | Baseline |', '| --- | --- | --- |');
    const was = results.fpsCompare?.rows ?? [];
    for (const [id, fps] of Object.entries(results.fps)) lines.push(`| ${id} | ${fps} | ${was.find((r) => r.id === id)?.was ?? '–'} |`);
  }
  writeFileSync(join(OUT, 'report.md'), `${lines.join('\n')}\n`);

  // FPS is saved even when another check failed, so a known failure doesn't block a fresh baseline.
  if (UPDATE_BASELINE && Object.keys(results.fps).length) {
    mkdirSync(dirname(BASELINE_PATH), { recursive: true });
    writeFileSync(BASELINE_PATH, JSON.stringify({ savedAt: results.finishedAt, machine: machineId(), browser: results.browser, checksPassed: !failed, fps: results.fps }, null, 2));
    console.log(`Saved FPS baseline to ${BASELINE_PATH}`);
  }
  console.log(`\n${failed ? 'FAILED' : 'PASSED'} · report: ${join(OUT, 'report.md')}`);
  process.exit(failed ? 1 : 0);
}
