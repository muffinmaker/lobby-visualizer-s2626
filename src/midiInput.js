/**
 * Web MIDI for a DDJ-FLX4, a Launchkey Mini and a minilogue xd, plus any similar controller. `layouts` are
 * the ready-made ones: each gets a message first, and what none of them uses goes to the lists.
 */
export function createMidiInput({ onNote, onCc, onStatus, layouts = [] }) {
  let access = null;
  let enabled = false;

  function handleMessage(event) {
    const [status, data1, data2] = event.data;
    const command = status & 0xf0;
    if (command === 0x90 && data2 > 0) onNote?.(data1, data2, true);
    else if (command === 0x80 || (command === 0x90 && data2 === 0)) onNote?.(data1, 0, false);
    else if (command === 0xb0) onCc?.(data1, data2);
  }

  function attachAll() {
    access?.inputs.forEach((input) => {
      input.onmidimessage = (event) => {
        if (!layouts.some((layout) => layout.handle(input.name, event.data))) handleMessage(event);
      };
    });
    connectLayouts();
  }

  const connectLayouts = () => layouts.forEach((layout) => layout.connect(access));
  const disconnectLayouts = () => layouts.forEach((layout) => layout.disconnect());

  async function start() {
    if (!navigator.requestMIDIAccess) {
      onStatus?.('MIDI is not available in this browser');
      return false;
    }
    try {
      access = await navigator.requestMIDIAccess();
    } catch (error) {
      console.warn('MIDI could not start:', error);
      onStatus?.(await whyMidiFailed());
      return false;
    }
    enabled = true;
    attachAll();
    access.onstatechange = () => attachAll();
    const count = access.inputs.size;
    onStatus?.(count ? `MIDI on · ${count} input${count === 1 ? '' : 's'}` : 'MIDI on · plug in a controller');
    return true;
  }

  function stop() {
    enabled = false;
    disconnectLayouts();
    if (access) access.onstatechange = null;
    access?.inputs.forEach((input) => {
      input.onmidimessage = null;
    });
    onStatus?.('MIDI off');
  }

  // The Launchkey stays in the mode we put it in, so give it back when the page closes.
  window.addEventListener('pagehide', disconnectLayouts);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && enabled) connectLayouts();
  });

  return {
    start,
    stop,
    /** A ready-made layout was switched on or off. */
    refresh() {
      if (enabled) connectLayouts();
    },
    get enabled() {
      return enabled;
    },
  };
}

/** A blocked site, a closed question and a failing MIDI system look the same to the page, so ask which it was. */
async function whyMidiFailed() {
  const state = await navigator.permissions?.query({ name: 'midi' }).then((found) => found.state, () => null);
  if (state === 'denied') return 'MIDI is blocked for this site · allow it in the browser’s site settings, then reload';
  if (state === 'prompt') return 'MIDI was not allowed · press MIDI again and choose Allow';
  return 'MIDI could not start · unplug the controller, plug it in again and restart the browser';
}

export const MIDI_MAP_NOTE =
  'Turn on to play the visuals from a MIDI controller (built in: Launchkey Mini, Korg minilogue xd, DDJ-FLX4 fader). Open MIDI controller setup below to see or change what each knob and pad does.';

const MIDI_MAP_KEY = 'lobby-midi-map';

/** A knob can also move the first mixer layer's fader, which is not a slider of the visual. */
export const MIDI_LAYER_TARGET = 'overlayMix';
export const MIDI_LAYER_LABEL = 'Overlay mix';

export const MIDI_NOTE_ACTIONS = {
  'Next preset': 'next',
  'Previous preset': 'prev',
  'Next visual': 'nextVisual',
  'Previous visual': 'prevVisual',
  'Pause / play': 'pause',
  Invert: 'invert',
  'Hold black': 'blackout',
  'Hold strobe': 'strobe',
  Performance: 'performance',
  'Swap A/B': 'swap',
  Nothing: 'none',
};

/** What pads and keys without a row of their own can do. */
export const MIDI_OTHER_ACTIONS = { 'Next preset': 'next', Nothing: 'none' };

export function defaultMidiMap() {
  return {
    cc: [
      { cc: 7, target: 'uSpeed' },
      { cc: 21, target: 'uZoom' },
      { cc: 22, target: 'uSpeed' },
      { cc: 23, target: 'uBloom' },
      { cc: 24, target: 'uBrightness' },
      { cc: 25, target: 'overlayMix' },
      { cc: 26, target: 'uContrast' },
      { cc: 27, target: 'uGlobalHue' },
      { cc: 28, target: 'uVignette' },
    ],
    notes: [
      { note: 36, action: 'invert' },
      { note: 37, action: 'blackout' },
      { note: 38, action: 'strobe' },
      { note: 39, action: 'performance' },
      { note: 40, action: 'swap' },
      { note: 96, action: 'invert' },
      { note: 97, action: 'blackout' },
      { note: 98, action: 'strobe' },
      { note: 99, action: 'performance' },
      { note: 100, action: 'swap' },
    ],
    other: 'next',
    launchkey: true,
    minilogue: true,
  };
}

export function loadMidiMap() {
  try {
    const parsed = JSON.parse(localStorage.getItem(MIDI_MAP_KEY) || '');
    if (parsed?.cc && parsed?.notes) return parsed;
  } catch {
    /* ignore */
  }
  return defaultMidiMap();
}

export function saveMidiMap(map) {
  try {
    localStorage.setItem(MIDI_MAP_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function midiCcTarget(map, cc) {
  const row = map.cc.find((entry) => entry.cc != null && Number(entry.cc) === Number(cc));
  return row?.target || null;
}

export function midiNoteAction(map, note) {
  const row = map.notes.find((entry) => entry.note != null && Number(entry.note) === Number(note));
  return row?.action || map.other || 'next';
}

/** The menu name for a value in a MIDI choices list, e.g. 'uZoom' -> 'Zoom'. */
export function midiChoiceLabel(choices, value) {
  return Object.keys(choices).find((name) => choices[name] === value) ?? String(value);
}
