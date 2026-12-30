// The visualizer's own sound: a soundscape for each visual, clicks, weather, singing and a spoken voice.
// (Music Mode is the other way around: there the picture listens.)
//
// A page always starts silent, whatever was on last time: this runs on screens in public places. Sound
// starts when somebody turns it on (S, the speaker button, the menu) or when the address has ?sound.
// Until then nothing here exists for the browser: no audio, no timer.
//
// The other settings are remembered in this browser. Like click effects they are not part of a look, so
// presets, share links, Randomize and drift never see them.

import { MOOD_CHOICES, SOUNDSCAPES, recipeFor } from './soundscapes.js';
import { CLICK_SOUNDS } from './clickSounds.js';
import { SoundEngine } from './SoundEngine.js';
import { createSpeaker } from './speaker.js';
import { greeting, invitationFor, momentLine, timeLine } from './spokenLines.js';

const STORAGE_KEY = 'lobby-own-sound';
const UPDATE_MS = 110;
/** After this long in silence the audio clock stops too, so it costs nothing. */
const SLEEP_MS = 1800;
/** Somebody who clicks after this long without a click is a new visitor. */
const NEW_VISITOR_MS = 8 * 60000;
/** The shortest silence between two spoken lines, and how long a moment is still worth talking about. */
const BREATH_MS = 25000;
const FRESH_MS = 9000;

export const WITH_MUSIC = {
  'Be silent': 'silent',
  'Only clicks': 'clicks',
  'Keep playing': 'play',
};

export const SPEAK_CHOICES = {
  Nothing: 'off',
  'Welcome & invitations': 'invite',
  'What is happening': 'now',
  'The name of the visual': 'name',
  'My text on the picture': 'text',
  'The time, every hour': 'hour',
};

export const SOUND_DEFAULTS = {
  soundVolume: 60,
  soundScape: 50,
  soundMood: 'match',
  soundFull: 50,
  soundChoir: 40,
  soundClicks: 60,
  soundClickKind: 'match',
  soundWeather: 50,
  soundWithMusic: 'silent',
  speakWhat: 'off',
  speakEvery: 5,
  speakVoice: 'auto',
  speakVolume: 80,
};

const CHOICES = { soundMood: MOOD_CHOICES, soundClickKind: CLICK_SOUNDS, soundWithMusic: WITH_MUSIC, speakWhat: SPEAK_CHOICES };

export function loadSoundSettings() {
  const out = { ...SOUND_DEFAULTS };
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    /* unreadable or blocked storage: use the defaults */
  }
  if (!stored || typeof stored !== 'object') return out;
  for (const [key, normal] of Object.entries(SOUND_DEFAULTS)) {
    const value = stored[key];
    if (typeof value !== typeof normal) continue;
    if (CHOICES[key] && !Object.values(CHOICES[key]).includes(value)) continue;
    if (typeof normal === 'number' && !(value >= 0 && value <= 100)) continue;
    out[key] = value;
  }
  return out;
}

/**
 * @param {object} opts
 * @param {() => object} opts.getWorld  what the picture does now, as STILL_WORLD in SoundEngine.js, plus
 *   label (the visual's name), words (the text on the picture) and lightning (see Visualizer.js)
 * @param {() => 'off'|'music'|'own'} opts.getListening  what Music Mode listens to
 * @param {(on: boolean) => void} [opts.onChange]  the switch was flipped
 */
export function createOwnSound({ getWorld, getListening = () => 'off', onChange = () => {} }) {
  const settings = loadSoundSettings();
  let on = false;
  let paused = false;
  let engine = null;
  let timer = 0;
  let sleepTimer = 0;
  let waking = null;
  let lastStrike = null;
  // The spoken voice
  let ducked = false;
  let nextSpeechAt = 0;
  let lastVisual = '';
  let lastWords = '';
  let lastHour = -1;
  let greeted = false;
  let turn = 0;
  let moment = null; // { what, visual, at }: something worth saying a line about
  let lastSpoke = -Infinity;
  let lastClick = -Infinity;
  let clicks = 0;
  let newLook = false; // another preset came on, and is not heard yet
  let plots = null; // the buildings of the City: which are up, and how high they came
  let swimmers = null; // how often each jellyfish has come up
  let melting = null; // which 3D shape changes into another, and how far it is
  let lastTower = [-Infinity, -Infinity]; // rising, sinking
  let lastSwim = -Infinity;
  let seen = null; // the picture at the last look, to notice what is new
  const speaker = createSpeaker({
    onSpeaking(speaking) {
      ducked = speaking;
      setVolumes(speaking ? 0.3 : 1);
    },
  });

  /** What may be heard now. While the picture listens to the room, its own sound would go into the microphone. */
  function heard() {
    if (!on || paused) return { scape: false, clicks: false };
    const rule = getListening() === 'music' ? settings.soundWithMusic : 'play';
    return { scape: rule === 'play', clicks: rule !== 'silent' };
  }

  function setVolumes(seconds) {
    const { scape, clicks } = heard();
    engine?.setVolumes({
      volume: scape || clicks ? settings.soundVolume : 0,
      scape: scape ? settings.soundScape : 0,
      weather: scape ? settings.soundWeather : 0,
      clicks: clicks ? settings.soundClicks : 0,
      duck: ducked ? 0.35 : 1,
    }, seconds);
  }

  function makeEngine() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    const ctx = new Context({ latencyHint: 'interactive' });
    return new SoundEngine(ctx);
  }

  /** Browsers only let a page make sound after a click or a key. When it is too early, the next one starts it. */
  function wake() {
    const { ctx } = engine;
    const stopWaiting = () => {
      if (!waking) return;
      for (const type of ['pointerup', 'keydown', 'touchend']) window.removeEventListener(type, waking, true);
      waking = null;
    };
    const go = () => {
      if (!on || paused) return;
      ctx.resume().catch(() => {});
      if (ctx.state === 'running') stopWaiting();
    };
    go();
    if (ctx.state !== 'running' && !waking) {
      waking = go;
      for (const type of ['pointerup', 'keydown', 'touchend']) window.addEventListener(type, go, true);
      ctx.addEventListener('statechange', () => {
        if (ctx.state === 'running') stopWaiting();
      });
    }
  }

  function start() {
    clearTimeout(sleepTimer);
    engine ??= makeEngine();
    if (!engine) return;
    wake();
    setVolumes(0.3);
    clearInterval(timer);
    timer = setInterval(update, UPDATE_MS);
    update();
  }

  function stop() {
    clearInterval(timer);
    timer = 0;
    speaker.stop();
    if (!engine) return;
    setVolumes(0.12);
    clearTimeout(sleepTimer);
    sleepTimer = setTimeout(() => {
      if (!on) engine.hush();
      engine.ctx.suspend().catch(() => {});
    }, SLEEP_MS);
  }

  function apply() {
    if (on && !paused) start();
    else stop();
  }

  function update() {
    if (!engine || !on || paused) return;
    const world = getWorld();
    const audible = heard();
    setVolumes(0.15);
    notice(world);
    if (engine.ctx.state === 'running') {
      engine.update({
        ...world,
        visual: settings.soundMood === 'match' ? world.visual : settings.soundMood,
        layers: settings.soundMood === 'match' ? world.layers : [],
        scenes: settings.soundMood === 'match' ? world.scenes : {},
        full: settings.soundFull / 100,
        choir: settings.soundChoir / 100,
      });
      // First the flash, then the thunder: the longer the wait, the farther away and the softer it is.
      const { strike } = world;
      if (strike && strike !== lastStrike && !world.calm && audible.scape) {
        const far = Math.random();
        setTimeout(() => {
          if (on && !paused) engine.thunder({ far, level: 0.75 * (1 - 0.5 * far), pan: Math.random() * 1.4 - 0.7 });
        }, 350 + far * 2600);
      }
      lastStrike = strike;
    }
    if (audible.scape) speakNow(world);
  }

  /** Something happens that the voice may talk about. The weather and good players don't push away what is rarer. */
  function happens(what, visual) {
    if (moment && ['storm', 'player', 'galaxy', 'tower', 'swimmer', 'melt'].includes(what)) return;
    moment = { what, visual, at: window.performance.now() };
  }

  /** Compare the picture with a moment ago. */
  function notice(world) {
    const { rain, snow, confetti = 0 } = world.weather;
    const now = { visual: world.visual, galaxy: world.galaxy?.name, rain: rain > 0.05, snow: snow > 0.05, confetti: confetti > 0.05, strike: world.strike, deep: Boolean(world.deep) };
    if (seen) {
      // A visual that was just opened comes with its preset: only the longer sound for that is played.
      const other = now.visual !== seen.visual;
      const flies = now.galaxy !== seen.galaxy;
      // From one galaxy to another has a sound of its own (flyTo in soundscapes.js).
      if ((other || (newLook && !flies)) && engine.ctx.state === 'running') engine.changed({ visual: other });
      if (now.galaxy && flies) happens('galaxy', now.galaxy);
      if (now.strike && now.strike !== seen.strike && !world.calm) happens('storm');
      if (now.deep && !seen.deep) happens('deep');
      for (const what of ['rain', 'snow', 'confetti']) if (now[what] && !seen[what]) happens(what);
    }
    newLook = false;
    seen = now;
    noticeTowers(world);
    noticeSwimmers(world);
    noticeMelting(world);
  }

  const mayPlay = () => engine.ctx.state === 'running' && heard().scape && settings.soundMood === 'match';

  /** Buildings that start to rise or to sink. Not all of them: a big city would be a lot of notes. */
  function noticeTowers({ towers }) {
    if (!towers) {
      plots = null;
      return;
    }
    const { heights, seconds } = towers;
    if (!plots) {
      plots = Array.from(heights, (height) => ({ is: height > 0.02 ? 'up' : 'down', top: height }));
      return;
    }
    const now = window.performance.now();
    plots.forEach((plot, i) => {
      const height = heights[i];
      let news = '';
      if (plot.is === 'down' && height > 0.02) news = 'up';
      else if (plot.is === 'up' && height < plot.top * 0.9) news = 'sinking';
      else if (plot.is === 'sinking' && height < 0.01) news = 'down';
      plot.top = news === 'up' ? height : Math.max(plot.top, height);
      if (!news) return;
      plot.is = news;
      // When the picture listens to this sound, the towers would raise themselves.
      if (news === 'down' || !mayPlay() || getListening() === 'own') return;
      const up = news === 'up';
      if (now - lastTower[up ? 0 : 1] < (up ? 1400 : 3500)) return;
      lastTower[up ? 0 : 1] = now;
      engine.tower({ voice: Math.floor((i * 3) / plots.length), up, seconds, pan: ((i * 0.618) % 1) * 1.5 - 0.75 });
      if (up) happens('tower');
    });
  }

  /** A jellyfish that has left at the top comes up from below as another one. */
  function noticeSwimmers({ swimmers: list }) {
    const before = swimmers;
    swimmers = list;
    if (!list || !before) return;
    const now = window.performance.now();
    const fresh = list.find(({ turn }, i) => before[i] && turn === before[i].turn + 1);
    if (!fresh || !mayPlay() || now - lastSwim < 2500) return;
    lastSwim = now;
    engine.swimIn({ size: fresh.size, pan: fresh.pan });
    happens('swimmer');
  }

  /** One 3D shape starts to melt into the next. When the picture is changed halfway, the sound ends too. */
  function noticeMelting({ melting: next }) {
    const before = melting;
    melting = next;
    if (before?.heard && next && next.turn === before.turn && next.going >= before.going) {
      melting.heard = true;
    } else if (before?.heard && (!next || next.turn === before.turn)) {
      engine.melt(null);
    } else if (before && next?.going > 0 && next.going < 0.1 && mayPlay()) {
      melting.heard = true;
      engine.melt({ from: next.from, to: next.to });
      happens('melt');
    }
  }

  // ---------- the spoken voice ----------

  const voice = () => ({
    voiceName: settings.speakVoice,
    volume: (settings.speakVolume / 100) * Math.min(1, settings.soundVolume / 60),
  });

  function lineFor(world, what) {
    if (what === 'name') return world.label;
    if (what === 'text') return world.words;
    if (what === 'hour') return timeLine(new Date());
    if (moment && (greeted || what === 'now')) {
      const line = momentLine(moment.what, moment.visual, turn);
      moment = null;
      turn += 1;
      if (line) return line;
    }
    if (what === 'now') return ''; // nothing happens
    // Invitations: a welcome first, then for the visual on the screen, with the hour's greeting now and then.
    if (!greeted) {
      greeted = true;
      return `${greeting(new Date().getHours())} ${invitationFor(world.visual)}`;
    }
    turn += 1;
    return turn % 4 === 0 ? greeting(new Date().getHours()) : invitationFor(world.visual, turn);
  }

  function speakNow(world) {
    const what = settings.speakWhat;
    if (what === 'off' || speaker.speaking) return;
    const now = window.performance.now();
    const say = () => {
      nextSpeechAt = now + settings.speakEvery * 60000;
      lastSpoke = now;
      speaker.say(lineFor(world, what), voice());
    };
    if (moment && now - moment.at > FRESH_MS) moment = null; // that was a while ago
    if (what === 'hour') {
      const date = new Date();
      if (date.getMinutes() !== 0 || date.getHours() === lastHour) return;
      lastHour = date.getHours();
      say();
    } else if (what === 'name') {
      if (world.label === lastVisual) return;
      lastVisual = world.label;
      say();
    } else if (what === 'text') {
      // New words are read at once, the same words again after a while.
      if (!world.words || (world.words === lastWords && now < nextSpeechAt)) return;
      lastWords = world.words;
      say();
    } else if (moment && (greeted || what === 'now')) {
      // Something to talk about needs no waiting, only a pause: a visitor soon, the rest after a third of the usual time.
      const pause = moment.what === 'visitor' ? BREATH_MS : Math.max(BREATH_MS, settings.speakEvery * 20000);
      if (now - lastSpoke > pause) say();
    } else if (what === 'invite' && now >= nextSpeechAt) say();
  }

  const api = {
    settings,
    get on() {
      return on;
    },
    set on(next) {
      api.setOn(next);
    },
    /** True once the browser lets it play. */
    get playing() {
      return Boolean(on && !paused && engine?.ctx.state === 'running');
    },
    get engine() {
      return engine;
    },
    setOn(next) {
      if (Boolean(next) === on) return;
      on = Boolean(next);
      if (on) {
        nextSpeechAt = window.performance.now() + 4000;
        lastVisual = '';
        seen = null;
        plots = null;
        swimmers = null;
        melting = null;
        moment = null;
      }
      apply();
      onChange(on);
    },
    toggle() {
      api.setOn(!on);
    },
    /** The picture stands still, or nobody can see it. */
    setPaused(next) {
      if (Boolean(next) === paused) return;
      paused = Boolean(next);
      if (on) apply();
    },
    /** A click on the picture. visual: the one that does something with it, or null. x, y: 0–1, y up. */
    click({ x, y, visual = null, size = 1 }) {
      if (!api.playing || !heard().clicks) return;
      const world = getWorld();
      const now = window.performance.now();
      clicks = now - lastClick < 6000 ? clicks + 1 : 1;
      if (now - lastClick > NEW_VISITOR_MS) happens('visitor', world.visual);
      else if (clicks === 12) happens('player');
      lastClick = now;
      // With another mood picked, the clicks still sound like what they do.
      engine.click({ x, y, visual: visual === 'particles' && world.galaxy ? 'galaxy' : visual, size, calm: world.calm, choice: settings.soundClickKind });
    },
    /** The visual on the screen grows, blooms or is born again (src/lifeCycle.js). */
    lived(event) {
      const { visual, shown } = getWorld();
      if (!api.playing || !heard().scape || event.visual !== shown) return;
      engine.lived(event);
      if (event.type === 'born') happens('born', visual);
      else if (event.type === 'stage' && ['blooming', 'old'].includes(event.stage)) happens(event.stage, visual);
    },
    /** The same visual in another look. notice() plays it, when it can see what the look has become. */
    changed() {
      if (api.playing && heard().scape) newLook = true;
    },
    /** Text or a logo does something (momentSounds.js). When the picture listens to this sound, it would drive itself. */
    moved(kind, count) {
      if (api.playing && heard().scape && getListening() !== 'own') engine.move(kind, { count, pan: 0 });
    },
    /** Say something now, to try the voice. */
    sayNow() {
      const world = getWorld();
      speaker.stop();
      const what = settings.speakWhat === 'off' ? 'invite' : settings.speakWhat;
      return speaker.say(lineFor(world, what) || invitationFor(world.visual, turn), voice());
    },
    /** The name of the mood that plays, for the menu. */
    moodName: () => recipeFor(settings.soundMood === 'match' ? getWorld().visual : settings.soundMood).mood,
    /** The visuals that have a soundscape of their own (for the checks). */
    moods: () => Object.keys(SOUNDSCAPES),
    /** Call after changing `settings`. */
    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      } catch {
        /* private mode: just don't remember it */
      }
      if (on) setVolumes(0.1);
      if (settings.speakWhat === 'off') speaker.stop();
    },
    /** For Music Mode: listen to this sound itself, without a microphone. Turns it on if need be. */
    openEar() {
      api.setOn(true);
      return engine?.openEar() ?? null;
    },
  };
  return api;
}
