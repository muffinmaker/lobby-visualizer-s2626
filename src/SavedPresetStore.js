import projectPresetFile from '../presets/saved-presets.json';
import { upgradeSavedLook } from './uniformMap.js';
import { cleanScene } from './presetLayers.js';

// Saved presets live in two places:
// 1. presets/saved-presets.json, a project file kept in git (and on GitHub). It is
//    built into the page, so every computer and the live site start with these.
//    While `npm run dev` runs, saving writes straight into that file.
// 2. This browser's localStorage, as a backup and for the live site, which can't
//    write files.
const STORAGE_KEY = 'lobby-visualizer-saved-presets';
// Names from the project file that this browser renamed or deleted, so they stay gone.
const HIDDEN_KEY = 'lobby-visualizer-hidden-file-presets';
const SAVE_URL = '/__save-presets';

/** True while running `npm run dev`: saves go into presets/saved-presets.json. */
export const CAN_SAVE_TO_PROJECT = Boolean(import.meta.env?.DEV);

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function filePresets() {
  const list = Array.isArray(projectPresetFile?.presets) ? projectPresetFile.presets : [];
  return list.filter((entry) => entry?.name && entry.shader);
}

/**
 * Presets from the project file plus any this browser saved that the file lacks.
 * When both have the same name, the newer save wins.
 */
export function loadSavedPresets() {
  const hidden = new Set(readJson(HIDDEN_KEY, []));
  const byName = new Map();
  for (const entry of filePresets()) {
    if (!hidden.has(entry.name)) byName.set(entry.name, entry);
  }
  for (const entry of readJson(STORAGE_KEY, [])) {
    if (!entry?.name || !entry.shader) continue;
    const other = byName.get(entry.name);
    if (!other || (entry.savedAt ?? 0) >= (other.savedAt ?? 0)) byName.set(entry.name, entry);
  }
  return [...byName.values()];
}

/** True when this browser holds presets the project file doesn't have yet. */
export function projectFileIsBehind(presets) {
  const file = new Map(filePresets().map((p) => [p.name, JSON.stringify(p)]));
  if (file.size !== presets.length) return true;
  return presets.some((p) => file.get(p.name) !== JSON.stringify(p));
}

/**
 * Keep the list in this browser and, under `npm run dev`, in the project file.
 * Resolves to true when the project file was written.
 */
export function writeSavedPresets(presets) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
    const names = new Set(presets.map((p) => p.name));
    const hidden = filePresets().map((p) => p.name).filter((name) => !names.has(name));
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden));
  } catch {
    // Storage full or blocked: the project file below still works.
  }
  if (!CAN_SAVE_TO_PROJECT) return Promise.resolve(false);
  return fetch(SAVE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ presets }),
  })
    .then((res) => res.ok)
    .catch(() => false);
}

export function toStoredPreset(preset) {
  return {
    id: preset.id,
    name: preset.name,
    shader: preset.shader,
    values: { ...preset.values },
    ...(preset.layers ? { layers: preset.layers, main: preset.main } : {}),
    savedAt: preset.savedAt ?? Date.now(),
  };
}

export function presetsFromImport(data) {
  const list = Array.isArray(data) ? data : Array.isArray(data?.presets) ? data.presets : [data];
  return list
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry) => ({
      name: typeof entry.name === 'string' ? entry.name.trim() : '',
      shader: typeof entry.shader === 'string' ? entry.shader : '',
      values: entry.values && typeof entry.values === 'object' ? upgradeSavedLook({ ...entry.values }, entry.shader) : null,
      scene: cleanScene(entry),
    }))
    .filter((entry) => entry.name && entry.shader && entry.values);
}

export function downloadPresetFile(preset) {
  const stored = toStoredPreset(preset);
  const blob = new Blob([JSON.stringify(stored, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  const safe = String(stored.name || 'preset').replace(/[^\w.-]+/g, '-');
  link.href = URL.createObjectURL(blob);
  link.download = `${safe}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}
