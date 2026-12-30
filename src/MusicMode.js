import { getSpecMap, uiToShader } from './uniformMap.js';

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

  level(v, dt) {
    if (this.floor === null) {
      this.floor = v;
      this.peak = v + MIN_RANGE;
    }
    // Floor drops quickly to quiet moments and creeps up slowly.
    this.floor = lerp(this.floor, v, ease(dt, v < this.floor ? 0.4 : 10));
    // Peak jumps up at once and relaxes toward the floor over a few seconds.
    if (v > this.peak) this.peak = v;
    else this.peak = lerp(this.peak, this.floor, ease(dt, 5));
    const range = Math.max(this.peak - this.floor, MIN_RANGE);
    return clamp((v - this.floor) / range, 0, 1);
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

const SOURCE_NAMES = { mic: 'Microphone', tab: 'Tab audio', own: 'Its own sound', tap: 'Tapped beat', mix: 'Your mix' };

const CHANNEL_KEY = 'lobby-music-channels';
const ASSIGN_KEY = 'lobby-music-assigns';

export const AUDIO_FEATURES = {
  Off: 'off',
  Kick: 'kick',
  'Hi-hat': 'hihat',
  Bass: 'bass',
  Mid: 'mid',
  High: 'high',
  Beat: 'beat',
  BPM: 'bpm',
};

const DEFAULT_CHANNELS = ['kick', 'hihat', 'bass', 'mid', 'high', 'beat', 'bpm', 'off', 'off', 'off'];
const SIGNED_SPIN_KEYS = new Set(['uRotate', 'uTwistAmount']);

const SHADER_MODS = {
  spiro: ['uPulse', 'uTwist', 'uZoom'],
  starspin: ['uSpin', 'uWobble', 'uNoise', 'uPulse', 'uZoom'],
  flow: ['uFieldScale', 'uNoiseScale', 'uPointSize'],
  spocks: ['uRotate', 'uMyTime', 'uZoom'],
  kaleido: ['uWarp', 'uLineWidth', 'uShapeMorph', 'uCenterStrength'],
  metaballs: ['uEdgeGlow', 'uSoftness', 'uDrift', 'uWarp', 'uNoise'],
  wormhole: ['uTunnelDepth', 'uSwirl', 'uNoise', 'uHorizonGlow', 'uColorSpeed'],
  ribbons: ['uTwistAmount', 'uThickness', 'uWave', 'uGlow', 'uNoise', 'uAngle'],
  layers: ['uMix', 'uSpeedOffset', 'uLayerScale', 'uNoise'],
  orb: ['uSpin', 'uWarp', 'uGlow', 'uNoise', 'uZoom'],
  tunnel: ['uTwist', 'uWarp', 'uGlow', 'uZoom'],
  mirrors: ['uSwing', 'uGlow', 'uFrames', 'uZoom'],
  blocks: ['uBlockPush', 'uGlow', 'uZoom'],
  cave: ['uGlow', 'uShimmer', 'uRipple', 'uZoom'],
  aurora: ['uGlow', 'uCurtainHeight', 'uSkyDance'],
  fireworks: ['uGlow', 'uBurstSize', 'uSparkTail'],
  particles: ['uGlow', 'uGrainSwirl', 'uGrainSize'],
  skygarden: ['uGlow', 'uWindPower', 'uIslandDrift'],
  sunwindow: ['uDaylight', 'uGlow'],
  gardentown: ['uGlow', 'uPathLights'],
  landscape: ['uRidgeSky', 'uRidgeMist'],
  city: ['uSkylineHaze', 'uSkylineWindows'],
  water: ['uShoreWaves', 'uShoreTint'],
  rain: ['uGlow', 'uLightSize'],
  jelly: ['uGlow', 'uSwimPulse', 'uBellSize'],
  gears: ['uGlow', 'uGearShine'],
  coderain: ['uGlow', 'uHeadLight', 'uStreams'],
  smoke: ['uGlow', 'uThickness', 'uCurl'],
  spectrum: ['uGlow', 'uZoom'],
  mandala: ['uSpin', 'uWarp', 'uGlow', 'uZoom'],
  knot: ['uWarp', 'uGlow', 'uGloss', 'uZoom'],
  lace: ['uWarp', 'uGlow', 'uThreadWidth', 'uZoom'],
  marble: ['uStir', 'uStirSize', 'uGloss', 'uZoom'],
  fractals: ['uGlow', 'uBands', 'uZoom'],
  illusions: ['uTrick', 'uSway', 'uZoom'],
  reaction: ['uMorph', 'uGlow', 'uZoom'],
  frost: ['uGlow', 'uIceRelief', 'uZoom'],
  gem: ['uGlow', 'uZoom'],
  life: ['uGlow', 'uTrail', 'uZoom'],
  cyclic: ['uGlow', 'uTrail', 'uZoom'],
};

const OFF = ['off', 'off', 'off', 'off', 'off', 'off', 'off', 'off', 'off', 'off'];

export const MUSIC_ROUTES = {
  'Full band': {
    channels: [...DEFAULT_CHANNELS],
    assigns: { uZoom: 0, uScale: 2, uBloom: 5, uSpeed: 6, uBrightness: 4 },
  },
  'Kick and hat': {
    channels: ['kick', 'hihat', ...OFF.slice(2)],
    assigns: { uBloom: 0, uSpeed: 0, uScale: 1 },
  },
  'Bass zoom': {
    channels: ['bass', 'mid', 'high', 'beat', ...OFF.slice(4)],
    assigns: { uZoom: 0, uScale: 1, uSaturation: 2, uBloom: 3 },
  },
  'Beat pulse': {
    channels: ['beat', 'bpm', 'kick', ...OFF.slice(3)],
    assigns: { uSpeed: 0, uBloom: 1, uBrightness: 2 },
  },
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
    this.channels = this.loadChannels();
    this.assignments = this.loadAssignments();
    this.onDisabled = null;
    /** Gives the visualizer's own sound to listen to: { stream, close } (src/sound/ownSound.js). */
    this.openEar = null;
    /** The same for a mix that plays on this page. */
    this.openMixEar = null;
    this.ear = null;
    this.driftManager = null;
    this.driftArmed = new Set();
  }

  loadChannels() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CHANNEL_KEY) || '');
      if (Array.isArray(parsed) && parsed.length === 10) return parsed.map((v) => v || 'off');
    } catch {
      /* ignore */
    }
    return [...DEFAULT_CHANNELS];
  }

  loadAssignments() {
    try {
      const parsed = JSON.parse(localStorage.getItem(ASSIGN_KEY) || '');
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      /* ignore */
    }
    return {};
  }

  setChannelFeature(index, feature) {
    const next = Object.values(AUDIO_FEATURES).includes(feature) ? feature : 'off';
    this.channels[index] = next;
    try {
      localStorage.setItem(CHANNEL_KEY, JSON.stringify(this.channels));
    } catch {
      /* ignore */
    }
  }

  applyRoute(name) {
    const route = MUSIC_ROUTES[name];
    if (!route) return;
    this.channels = route.channels.map((v) => v || 'off');
    this.assignments = { ...route.assigns };
    try {
      localStorage.setItem(CHANNEL_KEY, JSON.stringify(this.channels));
      localStorage.setItem(ASSIGN_KEY, JSON.stringify(this.assignments));
    } catch {
      /* ignore */
    }
  }

  setAssignment(key, channel) {
    if (channel == null || channel === '' || channel === 'off') delete this.assignments[key];
    else this.assignments[key] = Number(channel);
    try {
      localStorage.setItem(ASSIGN_KEY, JSON.stringify(this.assignments));
    } catch {
      /* ignore */
    }
  }

  featureLevel(name) {
    if (!name || name === 'off') return 0;
    if (name === 'bpm') return clamp(this.bpm / 180, 0, 1);
    return this.smoothed[name] ?? 0;
  }

  spinSign(key, ui, spec) {
    if (!SIGNED_SPIN_KEYS.has(key) || !spec) return 1;
    const shader = uiToShader(ui ?? spec.value, spec);
    if (!Number.isFinite(shader) || Math.abs(shader) < 0.04) return 1;
    return Math.sign(shader);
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
    if (this.source !== 'own' && this.source !== 'mix' && !navigator.mediaDevices?.getUserMedia) {
      throw Object.assign(new Error('Not supported'), { name: 'NotSupportedError' });
    }

    if (this.source === 'own') {
      // The visualizer listens to itself: no microphone, and nothing from the room.
      this.ear = this.openEar?.();
      if (!this.ear) throw Object.assign(new Error('No sound here'), { name: 'NotSupportedError' });
      return this.ear.stream;
    }

    if (this.source === 'mix') {
      // A mix that plays on this page (src/mixVideo.js). Without one, this opens the place to drop it.
      this.ear = this.openMixEar?.();
      if (!this.ear) throw Object.assign(new Error('Drop a mix first'), { name: 'NoMix' });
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

    const kick = this.levelBand('kick', band(20, 120), dt);
    const bass = this.levelBand('bass', band(20, 250), dt);
    const mid = this.levelBand('mid', band(250, 2000), dt);
    const high = this.levelBand('high', band(2000, 8000), dt);
    const hihat = this.levelBand('hihat', band(6000, 16000), dt);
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

    return { bass, mid, treble, high, energy, beat, kick, hihat, rms };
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

  getModulatedValues() {
    if (!this.enabled || !this.baseValues) return null;

    const b = this.baseValues;
    const specs = getSpecMap(this.currentShader);
    const { bass, mid, treble, energy, beat } = this.smoothed;
    const s = this.sensitivity / 100;
    const sway = 0.5 + 0.5 * Math.sin(this.phase * Math.PI * 2);
    const out = { ...b };
    const signed = (key, amount) => amount * this.spinSign(key, b[key], specs[key]);

    out.uSpeed = clamp(Math.round(b.uSpeed + energy * 8 * s + beat * 6 * s + sway * 7 * s), 0, 100);
    out.uScale = clamp(Math.round(b.uScale + bass * 7 * s - treble * 2 * s), 0, 100);
    const complexityMin = 0;
    const complexityMax = 100;
    out.uComplexity = clamp(
      Math.round(b.uComplexity + mid * 32 * s + treble * 10 * s),
      complexityMin,
      complexityMax,
    );
    out.uBrightness = clamp(Math.round(b.uBrightness + treble * 30 * s + energy * 12 * s), 0, 100);
    out.uSaturation = clamp(Math.round(b.uSaturation + mid * 22 * s + beat * 8 * s), 0, 100);
    out.uBloom = clamp(Math.round(b.uBloom + treble * 35 * s + beat * 28 * s), 0, 100);

    const shaderKeys = SHADER_MODS[this.currentShader] ?? [];
    for (const key of shaderKeys) {
      if (!(key in b)) continue;
      if (key.includes('Pulse') || key.includes('Edge') || key.includes('Warp')) {
        out[key] = clamp(Math.round(b[key] + bass * 30 * s + beat * 20 * s), 0, 100);
      } else if (key.includes('Twist') || key.includes('Rotate') || key.includes('Noise')) {
        const push = Math.abs(mid * 28 * s + energy * 10 * s);
        const spec = specs[key];
        out[key] = clamp(
          Math.round(b[key] + signed(key, push)),
          spec?.min ?? 0,
          spec?.max ?? 100,
        );
      } else if (key.includes('Zoom') || key.includes('Field') || key.includes('Scale')) {
        out[key] = clamp(Math.round(b[key] + bass * 6 * s - mid * 2 * s), 0, 100);
      } else if (key.includes('Trail') || key.includes('Alpha') || key.includes('Line')) {
        out[key] = clamp(Math.round(b[key] + treble * 8 * s + energy * 4 * s), 0, 100);
      } else {
        out[key] = clamp(Math.round(b[key] + energy * 20 * s), 0, 100);
      }
    }

    for (const [key, channel] of Object.entries(this.assignments)) {
      const spec = specs[key];
      if (!spec || !(key in b) || channel == null || channel < 0) continue;
      const feature = this.channels[channel];
      if (!feature || feature === 'off') continue;
      const level = this.featureLevel(feature);
      const span = (spec.max - spec.min) * 0.4;
      const moving = level * 0.82 + sway * 0.18;
      out[key] = clamp(
        Math.round(b[key] + signed(key, moving * span * s)),
        spec.min,
        spec.max,
      );
    }

    return out;
  }

  set currentShader(id) {
    this._shaderId = id;
  }

  get currentShader() {
    return this._shaderId ?? 'spocks';
  }
}
