import { upgradeSavedLook } from './uniformMap.js';
import { cleanScene } from './presetLayers.js';

// Share a look as one link: mode, preset name and every slider value, packed into the URL hash
// (…/#look=…). The hash never reaches the server, so links work on Netlify and offline copies alike.

const HASH_KEY = 'look';

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Round numbers so the link stays short; 4 decimals is finer than any slider step. */
function compactValues(values) {
  const out = {};
  for (const [key, value] of Object.entries(values)) {
    if (!key.startsWith('u')) continue;
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = Math.round(value * 10000) / 10000;
    else if (typeof value === 'boolean' || typeof value === 'string') out[key] = value;
  }
  return out;
}

/** Build a full link for the current look, keeping any ?kiosk style options already in the address. */
export function buildShareUrl({ shader, presetName, values, scene }, base = window.location.href) {
  const payload = { s: shader, n: presetName || '', v: compactValues(values) };
  if (scene) Object.assign(payload, { l: scene.layers.map((layer) => ({ ...layer, values: compactValues(layer.values) })), m: scene.main });
  const url = new URL(base);
  url.searchParams.delete('qa');
  url.hash = `${HASH_KEY}=${toBase64Url(JSON.stringify(payload))}`;
  return url.toString();
}

/** Read a shared look from a hash like "#look=…". Returns null when there is none or it is damaged. */
export function readShareHash(hash = window.location.hash) {
  const params = new URLSearchParams(String(hash).replace(/^#/, ''));
  const packed = params.get(HASH_KEY);
  if (!packed) return null;
  try {
    const data = JSON.parse(fromBase64Url(packed));
    if (!data || typeof data.s !== 'string' || !data.v || typeof data.v !== 'object') return null;
    return { shader: data.s, presetName: typeof data.n === 'string' ? data.n : '', values: upgradeSavedLook(compactValues(data.v), data.s), scene: cleanScene({ layers: data.l, main: data.m }) };
  } catch {
    return null;
  }
}

/** Put text on the clipboard; falls back to a prompt the user can copy from. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt('Copy this link:', text);
    return false;
  }
}
