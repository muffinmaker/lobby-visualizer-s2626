#!/usr/bin/env node
// The test page: one address that always shows the version being tried out.
//
//   node test-page.mjs serve                 start the page (Captain J runs this once and leaves it on)
//   node test-page.mjs show "what to try"    put the version of the folder you are in on the page
//   node test-page.mjs show --online "…"     the same, and also publish it on the Netlify branch `test`
//   node test-page.mjs done                  Captain J is finished with it: the next version may come
//   node test-page.mjs status                what is on the page now
//
// `show` refuses while another branch is still being tried. `--replace` overrides that: only use
// it when Captain J says so.
//
// How it works: the version is checked out in its own folder (.worktrees/test) with its own
// libraries. A small server stands in front of Vite, so the address stays up while Vite is
// stopped for a swap, and the open page reloads once, when the new version is ready.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const MAC_PORT = 5173;
const PHONE_PORT = 5443;
const VITE_PORT = 5199;
const ONLINE_BRANCH = 'test';
const ONLINE_URL = 'https://test--s2626.netlify.app';
const PRESETS = 'presets/saved-presets.json';

const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const fail = (text) => {
  console.error(text);
  process.exit(1);
};

// The main project folder, from any of its worktrees (or from the copy in .worktrees/test-tools).
function mainFolder() {
  const here = path.dirname(fs.realpathSync(process.argv[1]));
  return path.dirname(git(here, 'rev-parse', '--path-format=absolute', '--git-common-dir'));
}

const ROOT = mainFolder();
const TEST = path.join(ROOT, '.worktrees/test');
const DATA = path.join(ROOT, '.worktrees/test-data');
const STATE = path.join(DATA, 'state.json');
const LOCK = path.join(DATA, 'lock');
fs.mkdirSync(DATA, { recursive: true });

const readState = () => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const writeState = (state) => fs.writeFileSync(STATE, `${JSON.stringify(state, null, 2)}\n`);
const describe = (s) => `${s.branch} (${s.commit?.slice(0, 7)}): ${s.note || 'no note'}`;
const shownAt = (s) => new Date(s.at).toLocaleString('en-GB');

// ---------------------------------------------------------------- test folder

function installLibraries() {
  const wanted = fs.readFileSync(path.join(TEST, 'package-lock.json'), 'utf8');
  const stamp = path.join(TEST, 'node_modules/.installed-lock.json');
  if (fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === wanted) return;
  console.log('Installing the libraries of this version…');
  execFileSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: TEST, stdio: 'inherit' });
  fs.writeFileSync(stamp, wanted);
}

function ensureTestFolder() {
  if (fs.existsSync(path.join(TEST, '.git'))) return;
  git(ROOT, 'worktree', 'add', '--detach', TEST, 'origin/main');
}

// Presets saved on the page are written into the test folder: keep a copy before each swap.
function clearTestFolder() {
  const changed = git(TEST, 'status', '--porcelain').split('\n').filter(Boolean).map((line) => line.trim().replace(/^\S+\s+/, ''));
  const other = changed.filter((file) => file !== PRESETS);
  if (other.length) throw new Error(`The test folder has edits that are not in git: ${other.join(', ')}. Nobody should edit files there; ask before removing them.`);
  if (!changed.length) return;
  const copy = path.join(DATA, `saved-presets-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.copyFileSync(path.join(TEST, PRESETS), copy);
  git(TEST, 'checkout', '--', PRESETS);
  console.log(`Presets saved on the test page are kept in ${copy}`);
}

function withLock(work) {
  try {
    fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' });
  } catch {
    const pid = Number(fs.readFileSync(LOCK, 'utf8'));
    let alive = true;
    try { process.kill(pid, 0); } catch { alive = false; }
    if (alive) fail('Another thread is putting a version on the page right now. Try again in a minute.');
    fs.writeFileSync(LOCK, String(process.pid));
  }
  return work().finally(() => fs.rmSync(LOCK, { force: true }));
}

// Tells the running server to stop or start Vite. Resolves to false when the server is off.
function tellServer(action) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port: MAC_PORT, path: `/__test-page/${action}`, method: 'POST', headers: { 'x-test-page': '1' } },
      (res) => {
        res.resume();
        res.on('end', () => (res.statusCode === 200 ? resolve(true) : reject(new Error(`Something else answers on port ${MAC_PORT}, not the test page.`))));
      },
    );
    req.on('error', () => resolve(false));
    req.end();
  });
}

async function show(args) {
  const replace = args.includes('--replace');
  const online = args.includes('--online');
  const note = args.filter((a) => !a.startsWith('--')).join(' ');
  const from = git(process.cwd(), 'rev-parse', '--show-toplevel');
  if (from === TEST) fail('Run this from your own folder, not from the test folder.');
  if (git(from, 'status', '--porcelain', '--untracked-files=normal')) fail('Your folder has changes that are not committed. Commit them first (named files only).');
  const commit = git(from, 'rev-parse', 'HEAD');
  const branch = git(from, 'branch', '--show-current') || path.basename(from);
  const before = readState();
  if (before.trying && before.branch !== branch && !replace) {
    fail(`Captain J is still trying ${describe(before)}, since ${shownAt(before)}.\nWait until they are done with it (then: done), or use --replace if they say so.`);
  }

  ensureTestFolder();
  git(TEST, 'fetch', '--quiet', '--no-tags', from, commit);
  let running = false;
  try {
    clearTestFolder();
    running = await tellServer('stop');
    git(TEST, 'checkout', '--quiet', '--detach', commit);
    installLibraries();
    writeState({ branch, commit, note, trying: true, at: new Date().toISOString() });
  } finally {
    if (running) await tellServer('start');
  }
  console.log(`On the test page: ${describe(readState())}`);
  console.log(running ? 'The open page reloads by itself.' : 'The test page is not running: Captain J has to start it (serve).');

  if (online) {
    // A new commit with exactly this version's files, on top of what is there: no force push.
    git(from, 'fetch', '--quiet', 'origin');
    let parents = ['-p', commit];
    try { parents = ['-p', git(from, 'rev-parse', '--verify', '--quiet', `origin/${ONLINE_BRANCH}`), ...parents]; } catch { /* first time */ }
    const merged = git(from, 'commit-tree', `${commit}^{tree}`, ...parents, '-m', `Test version: ${branch}`, '-m', note || 'No note');
    git(from, 'push', '--quiet', 'origin', `${merged}:refs/heads/${ONLINE_BRANCH}`);
    console.log(`Pushed to ${ONLINE_BRANCH}. Netlify needs a minute or two: ${ONLINE_URL}`);
  }
}

// ---------------------------------------------------------------- server

// iPhones only give a page the motion sensors over https, so the phone address has a home-made
// certificate. Phones don't know who made it: they warn once, and the person taps through.
function certificate(names, ips) {
  const key = path.join(DATA, 'key.pem');
  const cert = path.join(DATA, 'cert.pem');
  const wanted = [...names.map((n) => `DNS:${n}`), ...ips.map((ip) => `IP:${ip}`)].join(',');
  const stamp = path.join(DATA, 'cert-names.txt');
  const fresh = fs.existsSync(cert) && Date.now() - fs.statSync(cert).mtimeMs < 300 * 864e5;
  if (!fresh || !fs.existsSync(stamp) || fs.readFileSync(stamp, 'utf8') !== wanted) {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365', '-keyout', key, '-out', cert,
      '-subj', '/CN=Visualizer test page', '-addext', `subjectAltName=${wanted}`, '-addext', 'extendedKeyUsage=serverAuth'], { stdio: 'pipe' });
    fs.chmodSync(key, 0o600);
    fs.writeFileSync(stamp, wanted);
  }
  return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
}

const WAIT_PAGE = '<!doctype html><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="1"><title>Test page</title><body style="background:#000;color:#999;font:18px system-ui;display:grid;place-items:center;height:100vh;margin:0">Getting the next version…';

// Safari refuses Vite's own reload connection when the certificate is home-made, so on the phone
// the page asks every 2 seconds if there is a new version.
const phoneScript = (version) => `<script>setInterval(async()=>{try{const r=await fetch('/__test-page/version',{cache:'no-store'});if(r.ok&&await r.text()!=='${version}')location.reload()}catch{}},2000)</script>`;

const isThisMac = (socket) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(socket.remoteAddress);

async function serve() {
  if (await tellServer('ping').catch(() => true)) fail(`Port ${MAC_PORT} is already in use: the test page (or another npm run dev) is already running. Look for its Terminal window.`);
  ensureTestFolder();
  installLibraries();

  let vite = null;
  let ready = false;
  let wanted = true;
  let version = '';

  const viteAnswers = () => new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port: VITE_PORT, path: '/@vite/client' }, (res) => { res.resume(); resolve(res.statusCode === 200); }).on('error', () => resolve(false));
  });

  async function startVite() {
    wanted = true;
    if (vite) return;
    const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(VITE_PORT), '--strictPort', '--clearScreen', 'false', '--logLevel', 'warn'], { cwd: TEST, stdio: ['ignore', 'inherit', 'inherit'] });
    vite = child;
    child.on('exit', () => {
      if (vite === child) vite = null;
      ready = false;
      if (wanted) setTimeout(() => wanted && startVite(), 2000); // it crashed: try again
    });
    for (let i = 0; i < 150 && vite === child; i++) {
      if (await viteAnswers()) {
        ready = true;
        version = `${readState().commit ?? 'main'}-${Date.now()}`;
        const state = readState();
        console.log(`${new Date().toLocaleTimeString('en-GB')}  Now showing ${state.commit ? describe(state) : 'the live version'}`);
        return;
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  function stopVite() {
    wanted = false;
    ready = false;
    const child = vite;
    if (!child) return Promise.resolve();
    return new Promise((resolve) => {
      child.on('exit', resolve);
      child.kill();
    });
  }

  function handle(req, res, phone) {
    const url = req.url.split('?')[0];
    if (url.startsWith('/__test-page/')) {
      const action = url.slice('/__test-page/'.length);
      const end = (code, text) => res.writeHead(code, { 'Content-Type': 'text/plain' }).end(text);
      if (action === 'version') return end(ready ? 200 : 503, version);
      if (phone || req.method !== 'POST' || req.headers['x-test-page'] !== '1') return end(403, 'no');
      if (action === 'stop') return stopVite().then(() => end(200, 'ok'));
      if (action === 'start') return startVite().then(() => end(200, 'ok'));
      return end(200, 'ok');
    }
    // Other people on the Wi-Fi can open the phone address: they may look, not write files.
    if (phone && !['GET', 'HEAD'].includes(req.method)) return res.writeHead(403).end();

    const wait = () => {
      if (res.headersSent) return res.destroy();
      return res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(WAIT_PAGE);
    };
    if (!ready) return wait();
    const headers = { ...req.headers, host: `localhost:${VITE_PORT}` };
    if (phone) {
      delete headers['accept-encoding'];
      delete headers['if-none-match'];
    }
    const up = http.request({ host: '127.0.0.1', port: VITE_PORT, path: req.url, method: req.method, headers }, (from) => {
      if (phone && String(from.headers['content-type']).startsWith('text/html')) {
        const parts = [];
        from.on('data', (part) => parts.push(part));
        from.on('end', () => {
          const page = Buffer.from(Buffer.concat(parts).toString().replace('</head>', `${phoneScript(version)}</head>`));
          const out = { ...from.headers, 'content-length': page.length, 'cache-control': 'no-store' };
          delete out.etag;
          delete out['transfer-encoding'];
          res.writeHead(from.statusCode, out).end(page);
        });
        return;
      }
      res.writeHead(from.statusCode, from.headers);
      from.pipe(res);
    });
    up.on('error', wait);
    return req.pipe(up);
  }

  const mac = http.createServer((req, res) => handle(req, res, false));
  // Listen on every address so another `npm run dev` picks its own port, but answer only this Mac.
  mac.on('connection', (socket) => { if (!isThisMac(socket)) socket.destroy(); });
  mac.on('upgrade', (req, socket, head) => {
    if (!ready) return socket.destroy();
    const up = net.connect(VITE_PORT, '127.0.0.1', () => {
      const lines = [`${req.method} ${req.url} HTTP/1.1`];
      for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
      up.write(`${lines.join('\r\n')}\r\n\r\n`);
      if (head.length) up.write(head);
      socket.pipe(up).pipe(socket);
    });
    up.on('error', () => socket.destroy());
    socket.on('error', () => up.destroy());
    return undefined;
  });

  const name = `${execFileSync('scutil', ['--get', 'LocalHostName'], { encoding: 'utf8' }).trim()}.local`;
  const ips = Object.values(os.networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal).map((a) => a.address);
  const phone = https.createServer(certificate([name], ips), (req, res) => handle(req, res, true));
  phone.on('upgrade', (req, socket) => socket.destroy());

  const listen = (server, port) => new Promise((resolve) => {
    server.on('error', (error) => fail(`Can't use port ${port}: ${error.message}`));
    server.listen(port, resolve);
  });
  const quit = () => stopVite().then(() => process.exit(0));
  process.on('SIGINT', quit);
  process.on('SIGTERM', quit);
  process.on('SIGHUP', quit);

  await listen(mac, MAC_PORT);
  await listen(phone, PHONE_PORT);
  console.log(`
Test page is on. Leave this window open; Ctrl+C stops it.

  On this Mac:            http://localhost:${MAC_PORT}
  On a phone, same Wi-Fi: https://${name}:${PHONE_PORT}${ips.map((ip) => `\n                     or:  https://${ip}:${PHONE_PORT}`).join('')}

  The phone warns once about the certificate, because this Mac made it itself.
  Others on the same Wi-Fi can open the phone address too while this runs.
`);
  await startVite();
}

// ---------------------------------------------------------------- commands

const [command, ...rest] = process.argv.slice(2);
try {
  if (command === 'serve') {
    await serve();
  } else if (command === 'show') {
    await withLock(() => show(rest));
  } else if (command === 'done') {
    writeState({ ...readState(), trying: false });
    console.log('Free: the next version may go on the test page.');
  } else if (command === 'status') {
    const state = readState();
    console.log(state.commit ? `${state.trying ? 'Being tried' : 'Free. Last shown'}: ${describe(state)}, since ${shownAt(state)}` : 'Free: nothing shown yet.');
    console.log(`Test page is ${(await tellServer('ping')) ? 'running' : 'not running'}.`);
  } else {
    fail('Use: serve | show [--online] [--replace] "what to try" | done | status');
  }
} catch (error) {
  fail(error.stderr?.toString() || error.message);
}
