// What this browser remembers. Storage can be full or blocked (a private window): then nothing is
// remembered and everything starts from its normal value.

export function recall(key, normal = null) {
  try {
    return localStorage.getItem(key) ?? normal;
  } catch {
    return normal;
  }
}

export function recallJson(key, normal = null) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? normal;
  } catch {
    return normal;
  }
}

export function recallNumber(key, normal, min = 0, max = 100) {
  const stored = recall(key);
  const n = Number(stored);
  return stored === null || !Number.isFinite(n) ? normal : Math.max(min, Math.min(max, n));
}

export function recallChoice(key, choices, normal) {
  const stored = recall(key);
  return choices.includes(stored) ? stored : normal;
}

/** Older settings are kept as 1 and 0, newer ones as true and false. */
export function recallSwitch(key, normal = false) {
  const stored = recall(key);
  return stored === '1' || stored === 'true' || (normal && stored !== '0' && stored !== 'false');
}

/** Returns false when it could not be saved. */
export function keep(key, value) {
  try {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
