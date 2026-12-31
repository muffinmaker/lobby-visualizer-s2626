import { CALM_PLAY } from './calmMode.js';
import { getSpecMap, uiToShader } from './uniformMap.js';
import { keep, recallJson } from './store.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
/** Share of the way to move this frame for a time constant in seconds. Same feel at any FPS. */
const ease = (dt, seconds) => 1 - Math.exp(-dt / seconds);

/** Shortest gap between two beats, in seconds (about 240 BPM). */
const MIN_BEAT_GAP = 0.25;
/** Detected tempos are folded into this range, so half or double time reads the same. */
const BPM_LOW = 88;
const BPM_HIGH = 176;
/** BPM drive only starts after this many seconds with no beat and a quiet input. */
const DRIVE_AFTER_QUIET = 4;
/** Below this loudness (RMS of the waveform) the input counts as quiet. */
const QUIET_RMS = 0.03;
/** A band must move at least this much (0-1) before auto-level spreads it to full range. */
const MIN_RANGE = 0.08;
/** Loudness is 0-1 over 84 dB. A rise under the first number is noise, one under the second is not a full hit. */
const HIT_NOISE = 0.05;
const HIT_SMALLEST = 0.12;
/** A band this little above its quietest moment is hiss or silence, and this much above it (0-1 again) is music. */
const HISS_RANGE = 0.09;
const MUSIC_RANGE = 0.18;
/** Hits closer together than this, in seconds, may not make a linked setting go up and down each time. */
const FLICKER_GAP = 0.36;
/** The tapped beat before anyone has tapped. */
const TAP_BPM = 120;

/**
 * Auto-level for one band. Tracks the quietest and loudest recent values and
 * maps the band into 0-1 between them, so a far-away mic still moves fully.
 */
class BandLeveler {
  constructor() {
    this.floor = null;
    this.peak = 0;
  }

  reset() {
    this.floor = null;
    this.peak = 0;
  }

  /** 0 while there is only hiss or silence, 1 for music. */
  get music() {
    return clamp((this.loud - this.hush - HISS_RANGE) / (MUSIC_RANGE - HISS_RANGE), 0, 1);
  }

  level(v, dt) {
    if (this.floor === null) {
      this.hush = v * 0.85; // it may start in the middle of a song
      this.loud = v;
      this.floor = v;
      this.peak = v + MIN_RANGE;
    }
    this.hush = lerp(this.hush, v, ease(dt, v < this.hush ? 0.4 : 60));
    this.loud = Math.max(v, lerp(this.loud, v, ease(dt, 1)));
    // Floor drops quickly to quiet moments and creeps up slowly.
    this.floor = lerp(this.floor, v, ease(dt, v < this.floor ? 0.4 : 10));
    // Peak jumps up at once and relaxes toward the floor over a few seconds.
    if (v > this.peak) this.peak = v;
    else this.peak = lerp(this.peak, this.floor, ease(dt, 5));
    const range = Math.max(this.peak - this.floor, MIN_RANGE);
    return clamp((v - this.floor) / range, 0, 1);
  }
}

/**
 * Hits for the links: a drum is a sudden rise, a held bass note or steady hiss is not. Gives 0-1, where 1 is
 * as strong as the strong hits of the last seconds, so quiet songs move a setting as far as loud ones.
 */
class HitFollower {
  constructor() {
    this.usual = null;
    this.strong = HIT_SMALLEST;
    this.goal = 0;
    this.out = 0;
    this.since = 1;
    this.gap = 1;
    this.rising = false;
  }

  update(v, dt, attack, release) {
    this.usual ??= v;
    const rise = Math.max(0, v - this.usual - HIT_NOISE);
    this.usual = lerp(this.usual, v, ease(dt, v < this.usual ? 0.05 : 0.12));
    this.strong = Math.max(rise, lerp(this.strong, HIT_SMALLEST, ease(dt, 8)));
    // A click can be over within one frame: it counts a little longer.
    this.goal = Math.max(clamp(rise / this.strong, 0, 1), this.goal - dt / 0.15);
    const { goal } = this;
    this.since += dt;
    if (goal > this.out && goal > 0.4) {
      if (!this.rising) {
        this.gap = this.since;
        this.since = 0;
      }
      this.rising = true;
    } else if (goal < 0.2) this.rising = false;
    // Hits that follow each other faster than three a second would flicker: then it stays up in between.
    const slow = this.gap < FLICKER_GAP && this.since < FLICKER_GAP ? 4 : 1;
    this.out = lerp(this.out, goal, ease(dt, goal > this.out ? attack : release * slow));
    return this.out;
  }
}

/** Middle value of a list of numbers. */
function median(list) {
  const sorted = [...list].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Fold a beat gap (seconds) into the BPM_LOW-BPM_HIGH range by doubling or halving. */
function foldGap(gap) {
  const shortest = 60 / BPM_HIGH;
  const longest = 60 / BPM_LOW;
  while (gap < shortest) gap *= 2;
  while (gap > longest) gap /= 2;
  return gap;
}

const SOURCE_NAMES = { mic: 'Microphone', tab: 'Tab audio', own: 'Its own sound', tap: 'Tapped beat' };

/** How far a link moves its slider at full loudness and full Sensitivity: this share of the slider. */
const LINK_REACH = 0.4;

/** Which sound moves which setting: { uZoom: 'bass' }. */
const LINK_KEY = 'lobby-music-links';
/** Until 2026-12-31 a link went to one of ten channels, and each channel had a sound. */
const OLD_CHANNEL_KEY = 'lobby-music-channels';
const OLD_ASSIGN_KEY = 'lobby-music-assigns';
const OLD_CHANNELS = ['kick', 'hihat', 'bass', 'mid', 'high', 'beat', 'bpm', 'off', 'off', 'off'];

/** The sounds a setting can follow, each with its own color in the menu (src/soundPaint.js). */
export const SOUNDS = [
  { id: 'kick', name: 'Kick', color: '#ffd23f', what: 'each hit of the big drum' },
  { id: 'hihat', name: 'Hi-hat', color: '#ff4a4a', what: 'the short, sharp ticks' },
  { id: 'bass', name: 'Bass', color: '#a874ff', what: 'the low, deep notes' },
  { id: 'mid', name: 'Mid', color: '#43dc7f', what: 'voices and melodies' },
  { id: 'high', name: 'High', color: '#3fd0ff', what: 'the bright, high sounds' },
  { id: 'beat', name: 'Beat', color: '#ff7ad9', what: 'every beat of the song' },
  { id: 'bpm', name: 'BPM', color: '#e6e6ee', what: 'how fast the song is' },
];

/** Ready-made links: one click in Quick setups. */
export const MUSIC_ROUTES = {
  'Full band': { uZoom: 'kick', uScale: 'bass', uBloom: 'beat', uSpeed: 'bpm', uBrightness: 'high' },
  'Kick and hat': { uBloom: 'kick', uSpeed: 'kick', uScale: 'hihat' },
  'Bass zoom': { uZoom: 'bass', uScale: 'mid', uSaturation: 'high', uBloom: 'beat' },
  'Beat pulse': { uSpeed: 'beat', uBloom: 'bpm', uBrightness: 'kick' },
};

function statusFromError(err, source) {
  if (!err) return 'Capture failed';
  if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
    return source === 'tab' ? 'Share cancelled or denied' : 'Mic permission denied';
  }
  if (err.name === 'AbortError') return 'Cancelled';
  if (err.name === 'NotFoundError') return 'No microphone found';
  if (err.name === 'NotReadableError') return 'Audio device busy';
  if (err.name === 'NotSupportedError' || err.name === 'SecurityError') {
    return 'Needs HTTPS or localhost';
  }
  if (err.message?.includes('audio')) return 'No audio — enable tab audio';
  return err.message || 'Capture failed';
}

export class MusicMode {
  constructor() {
    this.enabled = false;
    this.source = 'mic';
    this.sensitivity = 65;
    this.response = 55;
    this.level = 0;
    this.status = 'Off';

    this.audioContext = null;
    this.analyser = null;
    this.gainNode = null;
    this.stream = null;
    this.sourceNode = null;
    this.freqData = null;
    this.videoTracks = [];

    this.baseValues = null;
    this.smoothed = {
      bass: 0, mid: 0, treble: 0, high: 0, energy: 0, beat: 0, kick: 0, hihat: 0, bpm: 0,
    };
    this.levelers = {};
    this.prevLow = null;
    this.fluxMean = 0;
    this.fluxVar = 0;
    this.lastBeatAt = -10;
    this.quietTime = 0;
    this.clock = 0;
    this.phase = 0;
    this.beatEnv = 0;
    this.beatTimes = [];
    /** For "Change on the beat" (src/beatWait.js). Beats from BPM drive count too. */
    this.beatNow = false;
    this.beatCount = 0;
    this.sinceBeat = Infinity;
    this.bpm = 0;
    /** 0 = follow the mic only. Above 0 drives a beat after a few seconds of quiet. */
    this.manualBpm = 0;
    this.drivePhase = 0;
    this.assignments = this.loadAssignments();
    /** Calm: the sounds again, but slow. */
    this.slow = {};
    /** What the links follow, 0-1 (hearForLinks). The looks themselves follow `smoothed`. */
    this.heard = {};
    this.hits = {};
    this.onDisabled = null;
    /** Gives the visualizer's own sound to listen to: { stream, close } (src/sound/ownSound.js). */
    this.openEar = null;
    this.ear = null;
    this.driftManager = null;
    this.driftArmed = new Set();
  }

  loadAssignments() {
    const links = recallJson(LINK_KEY);
    if (links && typeof links === 'object') return links;
    // Links made with the old channels go on working.
    const old = recallJson(OLD_ASSIGN_KEY);
    if (!old || typeof old !== 'object') return {};
    const stored = recallJson(OLD_CHANNEL_KEY);
    const channels = Array.isArray(stored) && stored.length === 10 ? stored : OLD_CHANNELS;
    return Object.fromEntries(Object.entries(old)
      .map(([key, channel]) => [key, channels[channel]])
      .filter(([, sound]) => SOUNDS.some(({ id }) => id === sound)));
  }

  applyRoute(name) {
    if (MUSIC_ROUTES[name]) this.setLinks(MUSIC_ROUTES[name]);
  }

  /** sound: the id of one of SOUNDS, or null for none. */
  setAssignment(key, sound) {
    if (sound) this.assignments[key] = sound;
    else delete this.assignments[key];
    keep(LINK_KEY, this.assignments);
  }

  /** Every link at once, for a quick setup, Reset all and undo. Without a value: none, which is how it starts. */
  setLinks(links = {}) {
    this.assignments = { ...links };
    keep(LINK_KEY, this.assignments);
  }

  get hasLinks() {
    return Object.keys(this.assignments).length > 0;
  }

  /**
   * Painted settings (src/soundPaint.js): what the links add to the picture at this moment, on top of the menu's values
   * (visualizer.playOnTop). null: no links here.
   */
  linkMoves(values, dt, calm) {
    const links = Object.entries(this.assignments);
    if (!links.length) return null;
    const specs = getSpecMap(this.currentShader);
    const add = {};
    for (const [key, sound] of links) {
      const spec = specs[key];
      if (!spec || spec.max == null) continue;
      const { min = 0, max } = spec;
      const now = values[key] ?? spec.value;
      let level = this.heard[sound] ?? 0;
      let reach = (max - min) * LINK_REACH * (this.sensitivity / 100);
      if (calm) {
        level = this.slow[key] = lerp(this.slow[key] ?? 0, level, ease(dt, CALM_PLAY.seconds));
        reach *= CALM_PLAY.amount;
      }
      // Louder is more. A setting that turns two ways gets faster the way it already goes.
      const back = uiToShader(spec.value, spec) === 0 && uiToShader(now, spec) < 0;
      // Close to the end of the slider there is no room to go up, so quiet music goes down instead.
      const room = Math.min(reach, back ? now - min : max - now);
      const move = level * reach - (reach - room);
      add[key] = back ? -move : move;
    }
    return Object.keys(add).length ? { add, set: {}, specs } : null;
  }

  captureBaseline(values) {
    this.baseValues = { ...values };
  }

  async setEnabled(enabled, getBaseValues) {
    if (enabled) {
      this.captureBaseline(getBaseValues());
      try {
        await this.startCapture();
        this.enabled = true;
      } catch {
        this.enabled = false;
        this.baseValues = null;
      }
      return this.enabled;
    }

    this.releaseDrift();
    await this.stopCapture();
    this.enabled = false;
    this.baseValues = null;
    this.level = 0;
    this.status = 'Off';
    this.smoothed = {
      bass: 0, mid: 0, treble: 0, high: 0, energy: 0, beat: 0, kick: 0, hihat: 0, bpm: 0,
    };
    this.bpm = 0;
    this.beatTimes = [];
    this.resetDetection();
    return false;
  }

  async setSource(source, getBaseValues) {
    this.source = source;
    if (!this.enabled) return;
    this.captureBaseline(getBaseValues());
    try {
      await this.startCapture();
    } catch {
      this.enabled = false;
      this.onDisabled?.();
    }
  }

  async requestStream() {
    if (this.source !== 'own' && !navigator.mediaDevices?.getUserMedia) {
      throw Object.assign(new Error('Not supported'), { name: 'NotSupportedError' });
    }

    if (this.source === 'own') {
      // The visualizer listens to itself: no microphone, and nothing from the room.
      this.ear = this.openEar?.();
      if (!this.ear) throw Object.assign(new Error('No sound here'), { name: 'NotSupportedError' });
      return this.ear.stream;
    }

    if (this.source === 'tab') {
      if (!navigator.mediaDevices.getDisplayMedia) {
        throw Object.assign(new Error('Tab capture unavailable'), { name: 'NotSupportedError' });
      }
      return navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
    }

    // Speech processing gates a room / PA mic down to silence. Leave AGC on.
    return navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true,
      },
      video: false,
    });
  }

  /** A beat right now, from someone who taps along (src/tapTempo.js). bpm 0 is the first tap: only the moment counts. */
  tapBeat(bpm) {
    if (bpm) this.manualBpm = bpm;
    this.drivePhase = 1;
  }

  async startCapture() {
    await this.stopCapture();
    if (this.source === 'tap') {
      // Nothing to listen to: update() makes the beat.
      this.resetDetection();
      this.status = SOURCE_NAMES.tap;
      return;
    }

    let stream;
    try {
      stream = await this.requestStream();
    } catch (err) {
      this.status = statusFromError(err, this.source);
      throw err;
    }

    if (!stream.getAudioTracks().length) {
      stream.getTracks().forEach((t) => t.stop());
      this.status =
        this.source === 'tab'
          ? 'No audio — check Share tab audio'
          : 'No audio input found';
      throw new Error(this.status);
    }

    try {
      this.stream = stream;
      this.videoTracks = stream.getVideoTracks();

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioContext = new AudioCtx();
      await this.audioContext.resume();

      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.35;
      this.analyser.minDecibels = -96;
      this.analyser.maxDecibels = -12;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      this.timeData = new Uint8Array(this.analyser.fftSize);
      this.resetDetection();

      this.gainNode = this.audioContext.createGain();
      // Chrome drops a MediaStream source whose only output is a true-zero gain,
      // so the analyser stays at 0. A near-silent tap keeps the graph running.
      this.gainNode.gain.value = 0.0001;

      this.sourceNode = this.audioContext.createMediaStreamSource(stream);
      this.sourceNode.connect(this.analyser);
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.audioContext.destination);

      this.status = SOURCE_NAMES[this.source];

      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack?.muted) this.status = 'Mic muted in the browser';
      audioTrack.addEventListener('ended', () => {
        this.enabled = false;
        this.stopCapture();
        this.status = 'Capture ended';
        this.onDisabled?.();
      });

      for (const track of this.videoTracks) {
        track.enabled = false;
      }
    } catch (err) {
      stream.getTracks().forEach((t) => t.stop());
      this.status = statusFromError(err, this.source);
      throw err;
    }
  }

  async stopCapture() {
    this.sourceNode?.disconnect();
    this.analyser?.disconnect();
    this.gainNode?.disconnect();
    this.sourceNode = null;
    this.analyser = null;
    this.gainNode = null;
    this.freqData = null;
    this.timeData = null;

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.videoTracks = [];
    this.ear?.close();
    this.ear = null;

    if (this.audioContext) {
      await this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
  }

  /** Stop / restart the audio clock while the visualizer is paused (saves CPU). */
  setPaused(paused) {
    const ctx = this.audioContext;
    if (!ctx) return;
    if (paused && ctx.state === 'running') ctx.suspend().catch(() => {});
    if (!paused && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  /** Clear auto-level and beat tracking, e.g. after a new source starts. */
  resetDetection() {
    for (const leveler of Object.values(this.levelers)) leveler.reset();
    this.hits = {};
    this.heard = {};
    this.prevLow = null;
    this.fluxMean = 0;
    this.fluxVar = 0;
    this.lastBeatAt = -10;
    this.quietTime = 0;
  }

  levelBand(name, v, dt) {
    if (!this.levelers[name]) this.levelers[name] = new BandLeveler();
    return this.levelers[name].level(v, dt);
  }

  /**
   * Read the analyser once. Bands come back auto-leveled to 0-1.
   * A beat is a sudden rise in the kick and bass bins (spectral flux) that is
   * well above the recent average rise, with at least MIN_BEAT_GAP between beats.
   */
  analyze(dt = 1 / 60) {
    if (!this.analyser || !this.freqData) {
      return { bass: 0, mid: 0, treble: 0, high: 0, energy: 0, beat: 0, kick: 0, hihat: 0, rms: 0 };
    }
    dt = clamp(dt, 0.001, 0.1);

    if (this.audioContext?.state === 'suspended') {
      this.audioContext.resume().catch(() => {});
    }

    this.analyser.getByteFrequencyData(this.freqData);
    this.freqStamp = (this.freqStamp || 0) + 1;
    if (!this.timeData || this.timeData.length !== this.analyser.fftSize) {
      this.timeData = new Uint8Array(this.analyser.fftSize);
    }
    this.analyser.getByteTimeDomainData(this.timeData);
    let rmsSum = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const v = (this.timeData[i] - 128) / 128;
      rmsSum += v * v;
    }
    const rms = Math.sqrt(rmsSum / this.timeData.length);
    const len = this.freqData.length;
    const nyquist = (this.audioContext?.sampleRate || 48000) / 2;
    const binHz = nyquist / len;
    const binRange = (lo, hi) => {
      const a = clamp(Math.floor(lo / binHz), 0, len - 1);
      const b = clamp(Math.ceil(hi / binHz), a + 1, len);
      return [a, b];
    };
    const band = (lo, hi) => {
      const [a, b] = binRange(lo, hi);
      let sum = 0;
      for (let i = a; i < b; i++) sum += this.freqData[i];
      return sum / (b - a) / 255;
    };

    let total = 0;
    for (let i = 0; i < len; i++) total += this.freqData[i];
    const rawEnergy = Math.max(total / len / 255, Math.min(1, rms * 3.2));

    const kickBand = band(20, 120);
    const hihatBand = band(6000, 16000);
    const kick = this.levelBand('kick', kickBand, dt);
    const bass = this.levelBand('bass', band(20, 250), dt);
    const mid = this.levelBand('mid', band(250, 2000), dt);
    const high = this.levelBand('high', band(2000, 8000), dt);
    const hihat = this.levelBand('hihat', hihatBand, dt);
    const energy = this.levelBand('energy', rawEnergy, dt);
    const treble = high;

    // Spectral flux: how much the low bins rose since the last frame.
    const [lowA, lowB] = binRange(30, 250);
    const count = lowB - lowA;
    if (!this.prevLow || this.prevLow.length !== count) {
      this.prevLow = new Float32Array(count);
      for (let i = 0; i < count; i++) this.prevLow[i] = this.freqData[lowA + i];
    }
    let flux = 0;
    for (let i = 0; i < count; i++) {
      const cur = this.freqData[lowA + i];
      // Weight the kick range (below about 150 Hz) twice as much.
      const weight = (lowA + i) * binHz < 150 ? 2 : 1;
      flux += Math.max(0, cur - this.prevLow[i]) * weight;
      this.prevLow[i] = cur;
    }
    flux /= count * 255;

    const k = ease(dt, 1.2);
    const threshold = this.fluxMean + 2.2 * Math.sqrt(this.fluxVar) + 0.008;
    let beat = 0;
    if (
      flux > threshold &&
      rms > QUIET_RMS * 0.25 &&
      this.clock - this.lastBeatAt >= MIN_BEAT_GAP
    ) {
      beat = 1;
      this.lastBeatAt = this.clock;
    }
    const diff = flux - this.fluxMean;
    this.fluxMean += diff * k;
    this.fluxVar = (1 - k) * (this.fluxVar + diff * diff * k);

    // A melody is a few loud lines in a wide band: its average hardly shows them, its loudest tenth does.
    const tune = this.hasLinks ? this.levelBand('tune', this.loudestTenth(...binRange(250, 2000)), dt) : mid;

    return { bass, mid, treble, high, energy, beat, kick, hihat, rms, tune, kickBand, hihatBand };
  }

  loudestTenth(from, to) {
    const bins = this.freqData.slice(from, to).sort();
    const count = Math.max(1, Math.round(bins.length / 10));
    let sum = 0;
    for (let i = bins.length - count; i < bins.length; i++) sum += bins[i];
    return sum / count / 255;
  }

  /**
   * The sounds as the links hear them. Kick and Hi-hat are the hits only, Beat rises at once and falls slowly,
   * Mid also hears a single melody, and BPM lets go when the music is over.
   */
  hearForLinks(raw, dt, madeUp) {
    const slack = (100 - this.response) / 100;
    const attack = 0.02 + slack * 0.08;
    const release = 0.12 + slack * 0.4;
    for (const name of ['kick', 'hihat']) {
      this.hits[name] ??= new HitFollower();
      this.heard[name] = this.hits[name].update((madeUp ? raw[name] : raw[`${name}Band`]) ?? 0, dt, attack, release);
    }
    const { heard } = this;
    heard.beat = lerp(heard.beat ?? 0, this.beatEnv, ease(dt, this.beatEnv > (heard.beat ?? 0) ? attack : release));
    const k = ease(dt, 0.05 + slack / 2);
    for (const [name, band] of [['bass', 'bass'], ['mid', madeUp ? 'mid' : 'tune'], ['high', 'high']]) {
      const music = madeUp ? 1 : this.levelers[band]?.music ?? 0;
      heard[name] = lerp(heard[name] ?? 0, (raw[band] ?? 0) * music, k);
    }
    const over = !madeUp && this.quietTime > DRIVE_AFTER_QUIET;
    heard.bpm = lerp(heard.bpm ?? 0, over ? 0 : this.smoothed.bpm, ease(dt, 1.5));
  }

  update(dt) {
    if (!this.enabled || !this.baseValues) return null;

    this.clock += dt;
    const raw = this.analyze(dt);
    // A real beat or a loud input resets the quiet timer. The BPM slider only
    // drives a beat after DRIVE_AFTER_QUIET seconds of no beats and a quiet input,
    // so a soft break in a song does not switch to the made-up tempo.
    const sinceBeat = this.clock - this.lastBeatAt;
    if (raw.beat > 0.5 || raw.rms > QUIET_RMS) this.quietTime = 0;
    else this.quietTime += dt;
    const tapped = this.source === 'tap';
    const tempo = this.manualBpm || (tapped ? TAP_BPM : 0);
    const drive = tapped || (this.manualBpm > 0 && this.quietTime >= DRIVE_AFTER_QUIET && sinceBeat >= DRIVE_AFTER_QUIET);
    if (drive) {
      this.bpm = tempo;
      this.drivePhase += dt * (tempo / 60);
      let pulse = 0;
      if (this.drivePhase >= 1) {
        this.drivePhase -= Math.floor(this.drivePhase);
        pulse = 1;
      }
      raw.beat = Math.max(raw.beat, pulse);
      raw.energy = Math.max(raw.energy, pulse ? 0.85 : 0.12);
      raw.kick = Math.max(raw.kick, pulse ? 1 : 0);
      raw.bass = Math.max(raw.bass, pulse ? 0.7 : 0.08);
      if (tapped) {
        // A drum and a hi-hat of its own, long enough to see: a hit that lasts one frame hardly moves anything.
        const hit = pulse ? 1 : Math.max(0, 1 - this.drivePhase * 1.8);
        raw.kick = hit;
        raw.bass = 0.15 + 0.7 * hit;
        raw.energy = 0.3 + 0.5 * hit;
        raw.mid = 0.35 + 0.25 * hit;
        raw.high = Math.max(0, 1 - Math.abs(this.drivePhase - 0.5) * 5);
        raw.hihat = raw.high;
        raw.treble = raw.high;
        this.status = `${SOURCE_NAMES.tap} · ${Math.round(tempo)} BPM`;
      } else if (!this.status?.includes('denied') && !this.status?.includes('muted')) {
        this.status = `Drive ${Math.round(this.manualBpm)} BPM`;
      }
    } else {
      this.drivePhase = 0;
      if (this.status?.startsWith('Drive')) {
        this.status = SOURCE_NAMES[this.source];
      }
      if (raw.beat > 0.5) this.trackTempo();
    }
    const k = 1 - Math.exp(-dt / (0.05 + (100 - this.response) / 200));

    this.beatNow = raw.beat > 0.5;
    this.sinceBeat = this.beatNow ? 0 : this.sinceBeat + dt;
    if (this.beatNow) this.beatCount += 1;

    if (raw.beat > 0.5) this.beatEnv = 1;
    else this.beatEnv = Math.max(0, this.beatEnv - dt * 1.8);
    this.phase += dt * (0.45 + (this.smoothed.energy || 0) * 1.6 + Math.max(this.bpm, 40) / 110);

    for (const key of Object.keys(this.smoothed)) {
      const target = key === 'bpm' ? clamp(this.bpm / 180, 0, 1) : key === 'beat' ? this.beatEnv : raw[key] ?? 0;
      this.smoothed[key] = lerp(this.smoothed[key] ?? 0, target, k);
    }

    if (this.hasLinks) this.hearForLinks(raw, dt, drive);

    this.level = Math.round(
      clamp((this.smoothed.energy * 0.5 + this.smoothed.bass * 0.3 + this.smoothed.beat * 0.2) * 100, 0, 100),
    );

    this.driveDrift();
    return null;
  }

  /**
   * Update the BPM from real beats. Uses the middle gap of the last 8 seconds,
   * folded into 88-176 BPM, so one missed or extra beat does not throw it off.
   */
  trackTempo() {
    this.beatTimes.push(this.clock);
    this.beatTimes = this.beatTimes.filter((t) => this.clock - t < 8);
    if (this.beatTimes.length < 4) return;
    const gaps = [];
    for (let i = 1; i < this.beatTimes.length; i++) {
      const gap = this.beatTimes[i] - this.beatTimes[i - 1];
      if (gap > 0.15 && gap < 2.5) gaps.push(foldGap(gap));
    }
    if (gaps.length < 3) return;
    const target = 60 / median(gaps);
    this.bpm = this.bpm ? lerp(this.bpm, target, 0.25) : target;
  }

  /** Music only sets drift pace and direction. It does not take over sliders. */
  driveDrift() {
    const drift = this.driftManager;
    if (!drift) return;
    if (this.driftArmed.size) this.releaseDrift();

    const bands = [
      ['kick', this.smoothed.kick, 'ltr'],
      ['bass', this.smoothed.bass, 'pingpong'],
      ['mid', this.smoothed.mid, 'random'],
      ['high', this.smoothed.high, 'rtl'],
      ['beat', this.smoothed.beat, 'pingpong'],
    ];
    let best = bands[0];
    for (const row of bands) if (row[1] > best[1]) best = row;
    drift.setMode(best[2]);
    const energy = this.smoothed.energy || 0;
    const tempo = Math.max(this.bpm || this.manualBpm || 0, 0);
    drift.speedAuto = false;
    drift.speed = clamp(12 + (tempo / 180) * 35 + energy * 45, 8, 100);
    drift.interval = Math.round(72 - energy * 48);
    drift.duration = Math.round(48 - energy * 22);
  }

  releaseDrift() {
    const drift = this.driftManager;
    if (!drift) {
      this.driftArmed.clear();
      return;
    }
    const specs = getSpecMap(this.currentShader);
    const live = this.getLiveValues?.() ?? this.baseValues ?? {};
    for (const key of this.driftArmed) {
      const spec = specs[key];
      if (spec) drift.setEnabled(key, spec, false, live[key] ?? spec.value);
    }
    this.driftArmed.clear();
    drift.speedAuto = true;
    drift.interval = 90;
    drift.duration = 55;
  }

  set currentShader(id) {
    this._shaderId = id;
  }

  get currentShader() {
    return this._shaderId ?? 'spocks';
  }
}
