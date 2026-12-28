#!/usr/bin/env node
/**
 * Opens the visualizer in a hidden Chrome, does the steps you list, in order, and takes screenshots.
 *
 *   node .claude/skills/run-lobby-visualizer/driver.mjs visual=orb set=uZoom:80 shot=orb
 *
 * Run with no steps for the list. See SKILL.md next to this file.
 * Exit code: 0 = fine, 1 = a step failed, the page logged an error, or a shot was blank, 2 = bad usage.
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const BLANK_CONTRAST = 3; // same limit as scripts/qa.mjs
const USAGE = `Usage: driver.mjs [options] step [step ...]

Options
  --url URL        use a running site instead of starting this folder's code
  --size WxH       window size (default 1280x720)
  --phone          phone size with touch, so the bottom bar shows (390x844)
  --query TEXT     extra address options, e.g. --query kiosk or --query "calm"
  --out DIR        where screenshots go (default qa-output/run)

Steps, done in order
  list             ids of all visuals          presets          presets of the current visual
  visual=ID        open a visual               preset=NAME      pick a preset of this visual
  set=KEY:VALUE    move a menu control         get=TEXT         controls whose key contains TEXT
  key=KEY          press a key (Space, KeyP, Shift+Slash, Control+KeyZ ...)
  click=SELECTOR   click (Playwright selector, e.g. 'text="Look & Colors"' or '.undo-btn')
  drag=X1,Y1,X2,Y2 drag with the mouse         wait=MS          let the picture run
  menu=on|off      unfold or hide the menu     shot=NAME        save NAME.png and check it isn't blank
  state            what is on right now        fps              frames per second over 3 s
  eval=JS          run JavaScript in the page; the test hook is 'qa' (window.__lobbyQA)`;

const options = { size: '1280x720', out: join(ROOT, 'qa-output', 'run') };
const steps = [];
const argv = process.argv.slice(2);
while (argv.length) {
  const arg = argv.shift();
  if (arg === '--phone') options.phone = true;
  else if (/^--(url|size|query|out)$/.test(arg)) options[arg.slice(2)] = argv.shift();
  else if (arg.startsWith('--')) usage(`Unknown option ${arg}`);
  else {
    const eq = arg.indexOf('=');
    steps.push(eq < 0 ? [arg, ''] : [arg.slice(0, eq), arg.slice(eq + 1)]);
  }
}

function usage(problem) {
  console.error(problem ? `${problem}\n\n${USAGE}` : USAGE);
  process.exit(2);
}

function browserPath() {
  return [
    process.env.QA_CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
  ].find((path) => path && existsSync(path)); // none: Playwright's own Chromium
}

let server;
let browser;
let cacheDir;
let failed = false;
const fail = (text) => {
  failed = true;
  console.log(`FAIL  ${text}`);
};

/** This folder's code on a free port. Its own cache, so a dev server that is already running isn't disturbed. */
async function startServer() {
  const { createServer } = await import('vite');
  cacheDir = mkdtempSync(join(tmpdir(), 'lobby-run-'));
  server = await createServer({
    root: ROOT,
    configFile: join(ROOT, 'vite.config.js'),
    cacheDir,
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 5290, strictPort: false, hmr: false, watch: null },
  });
  await server.listen();
  return server.resolvedUrls.local[0];
}

/** Spread of brightness, worked out in the page: near 0 means a blank picture. */
const contrastOf = (page, png) =>
  page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, 160, 90);
    const d = ctx.getImageData(0, 0, 160, 90).data;
    let sum = 0;
    let sq = 0;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      sum += l;
      sq += l * l;
    }
    const n = d.length / 4;
    return Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2));
  }, png.toString('base64'));

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const actions = {
  list: (page) => page.evaluate(() => __lobbyQA.shaderIds.map((id) => `${id} (${__lobbyQA.label(id)})`).join('\n')),
  presets: (page) => page.evaluate(() => __lobbyQA.presetNames(__lobbyQA.shader).join('\n')),
  async visual(page, id) {
    const ids = await page.evaluate(() => __lobbyQA.shaderIds);
    if (!ids.includes(id)) throw new Error(`no visual "${id}". Known: ${ids.join(', ')}`);
    await page.evaluate((s) => __lobbyQA.openVisual(s), id);
    await page.waitForTimeout(1500);
  },
  async preset(page, name) {
    const names = await page.evaluate(() => __lobbyQA.presetNames(__lobbyQA.shader));
    if (!names.includes(name)) throw new Error(`no preset "${name}" here. Known: ${names.join(', ')}`);
    await page.evaluate((n) => __lobbyQA.goToPreset(n), name);
    await page.waitForTimeout(1500);
  },
  async set(page, text) {
    const at = text.indexOf(':');
    const key = text.slice(0, at);
    const value = parse(text.slice(at + 1));
    const now = await page.evaluate(([k, v]) => __lobbyQA.setValue(k, v) && { v: __lobbyQA.state[k] }, [key, value]);
    if (!now) throw new Error(`no control "${key}" on this visual. Look it up with get=`);
    await page.waitForTimeout(800);
    if (now.v !== value) throw new Error(`${key} is ${JSON.stringify(now.v)}, not ${JSON.stringify(value)}`);
  },
  get: (page, text) =>
    page.evaluate((t) => {
      const hits = Object.entries(__lobbyQA.values()).filter(([k]) => k.toLowerCase().includes(t.toLowerCase()));
      return hits.map(([k, v]) => `${k} = ${JSON.stringify(v)}`).join('\n') || '(none)';
    }, text),
  async key(page, key) {
    await page.keyboard.press(key);
    await page.waitForTimeout(500); // two quick Spaces would move the menu
  },
  async click(page, selector) {
    // Menu texts also sit in closed lists and folders: only the one a person can see.
    await page.locator(selector).filter({ visible: true }).first().click({ timeout: 15000 });
    await page.waitForTimeout(500);
  },
  async drag(page, text) {
    const [x1, y1, x2, y2] = text.split(',').map(Number);
    await page.mouse.move(x1, y1);
    await page.mouse.down();
    await page.mouse.move(x2, y2, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(500);
  },
  wait: (page, ms) => page.waitForTimeout(Number(ms)),
  async menu(page, want) {
    // At start the menu is visible but folded to its toolbar, and menuVisible is already true. Open it anyway.
    if (want === 'on') await page.evaluate(() => __lobbyQA.openMenu());
    else if (await page.evaluate(() => __lobbyQA.menuVisible)) await page.keyboard.press('KeyH');
    await page.waitForTimeout(500);
  },
  async shot(page, name) {
    const path = join(resolve(options.out), `${name || 'shot'}.png`);
    let contrast = 0;
    for (let i = 0; i < 4 && contrast < BLANK_CONTRAST; i += 1) {
      if (i) await page.waitForTimeout(1500); // some visuals fade in
      contrast = await contrastOf(page, await page.screenshot({ path }));
    }
    if (contrast < BLANK_CONTRAST) fail(`${path} looks blank (contrast ${contrast.toFixed(1)})`);
    return `${path} (contrast ${contrast.toFixed(1)})`;
  },
  state: (page) =>
    page.evaluate(() => {
      const q = __lobbyQA;
      return JSON.stringify({
        visual: q.shader, preset: q.presetName, menu: q.menuVisible, performance: q.performanceOn, kiosk: q.kioskOn,
        calm: q.calmOn, paused: q.paused, instrument: q.instrumentOn, mixerLayers: q.mixerCount, framesDrawn: q.framesDrawn,
      });
    }),
  fps: (page) =>
    page.evaluate(async () => {
      const from = __lobbyQA.framesDrawn;
      const t0 = performance.now();
      await new Promise((done) => setTimeout(done, 3000));
      return `${(((__lobbyQA.framesDrawn - from) * 1000) / (performance.now() - t0)).toFixed(1)} fps`;
    }),
  eval: async (page, js) =>
    JSON.stringify(await page.evaluate((code) => new Function('qa', `return (${code})`)(window.__lobbyQA), js)),
};

if (!steps.length) usage();
for (const [name] of steps) if (!Object.hasOwn(actions, name)) usage(`Unknown step "${name}"`);

try {
  const { chromium } = await import('playwright');
  mkdirSync(resolve(options.out), { recursive: true });
  const url = new URL(options.url || (await startServer()));
  for (const [k, v] of new URLSearchParams(options.query || '')) url.searchParams.set(k, v);
  url.searchParams.set('qa', ''); // turns on window.__lobbyQA and skips the welcome card

  browser = await chromium.launch({
    executablePath: browserPath(),
    args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  });
  const [width, height] = options.phone ? [390, 844] : options.size.split('x').map(Number);
  const context = await browser.newContext({
    viewport: { width, height },
    ...(options.phone && { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }),
  });
  // Under the dev server, saving a preset rewrites presets/saved-presets.json. Not from here.
  await context.route('**/__save-presets', (route) => route.fulfill({ json: { ok: true, count: 0 } }));

  const page = await context.newPage();
  page.on('pageerror', (err) => fail(`page error: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/favicon\.ico$/.test(msg.location()?.url || '')) fail(`console error: ${msg.text()}`);
  });
  await page.goto(url.href, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__lobbyQA, null, { timeout: 30000 });
  await page.waitForTimeout(1500);

  for (const [name, value] of steps) {
    const label = value ? `${name}=${value}` : name;
    try {
      const out = await actions[name](page, value);
      console.log(out ? `${label}\n  ${String(out).replaceAll('\n', '\n  ')}` : label);
    } catch (error) {
      fail(`${label}: ${error.message.split('\n')[0]}`);
      break; // later steps count on this one
    }
  }
} catch (error) {
  fail(error.message);
} finally {
  await browser?.close();
  await server?.close();
  if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
