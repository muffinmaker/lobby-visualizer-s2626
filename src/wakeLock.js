// Keeps the screen awake while the visualizer is running (Screen Wake Lock API).
// The browser drops the lock whenever the tab is hidden, so we ask again when it
// comes back. Browsers without the API (or plain-http pages) just skip it.

export function createWakeLock() {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  let lock = null;
  let wanted = true; // set false while the visualizer is paused

  let asking = false;

  async function acquire() {
    if (!supported || !wanted || lock || asking || document.visibilityState !== 'visible') return;
    asking = true;
    try {
      const next = await navigator.wakeLock.request('screen');
      // Only forget the lock if it's still the current one (an old lock's
      // release event can arrive after a new one was granted).
      next.addEventListener('release', () => { if (lock === next) lock = null; });
      lock = next;
      if (!wanted) release(); // paused while we were waiting
    } catch {
      // e.g. battery saver or browser policy; we try again on the next click or tab switch
    } finally {
      asking = false;
    }
  }

  function release() {
    lock?.release().catch(() => {});
    lock = null;
  }

  document.addEventListener('visibilitychange', acquire);
  // Some browsers only grant the lock after a click or key press.
  window.addEventListener('pointerdown', acquire);
  window.addEventListener('keydown', acquire);
  acquire();

  return {
    supported,
    get held() { return Boolean(lock); },
    // Call setActive(false) when the visualizer pauses, setActive(true) when it resumes.
    setActive(active) {
      wanted = Boolean(active);
      if (wanted) acquire(); else release();
    },
  };
}
