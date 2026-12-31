// The instruments: every sound is made here from plain waves and noise, so there are no sound files to
// download and nobody else's recordings. All of them play into a "kit": where the sound goes, and how much
// of it goes to the big empty room (the echo). Times are the audio clock's, in seconds.

/** Notes at once, over everything. Above this new ones are left out, so a slow phone never stutters. */
const MAX_VOICES = 48;

/** The throat's resonances (Hz) that turn a buzzing tone into a vowel, each with its loudness. */
const VOWELS = {
  a: [[800, 1], [1150, 0.5], [2900, 0.16]],
  o: [[450, 1], [800, 0.4], [2830, 0.09]],
  u: [[325, 1], [700, 0.2], [2700, 0.05]],
  e: [[400, 1], [1700, 0.28], [2600, 0.16]],
};

function noiseBuffer(ctx, seconds, random, soften) {
  const length = Math.round(seconds * ctx.sampleRate);
  const seam = Math.round(0.25 * ctx.sampleRate);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const raw = new Float32Array(length + seam);
  let last = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const white = random() * 2 - 1;
    last += (white - last) * soften;
    raw[i] = last;
  }
  const out = buffer.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < length; i += 1) {
    // The end runs over into the beginning, so the loop has no click in it.
    const into = Math.min(1, i / seam);
    out[i] = raw[i] * Math.sqrt(into) + (i < seam ? raw[length + i] * Math.sqrt(1 - into) : 0);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  for (let i = 0; i < length; i += 1) out[i] /= peak;
  return buffer;
}

/** A loop of many tiny sounds: fill(add) puts them in with add(second, length, (t) => sample). */
function scatterBuffer(ctx, seconds, fill) {
  const length = Math.round(seconds * ctx.sampleRate);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  const sides = [buffer.getChannelData(0), buffer.getChannelData(1)];
  fill((at, long, side, wave) => {
    const start = Math.floor(at * ctx.sampleRate);
    const count = Math.floor(long * ctx.sampleRate);
    for (let i = 0; i < count; i += 1) {
      const sample = wave(i / ctx.sampleRate);
      sides[0][(start + i) % length] += sample * (1 - side);
      sides[1][(start + i) % length] += sample * side;
    }
  });
  return buffer;
}

/** The sound of a big soft room: noise that dies out, the high part first. */
function roomBuffer(ctx, seconds, random) {
  const length = Math.round(seconds * ctx.sampleRate);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let side = 0; side < 2; side += 1) {
    const out = buffer.getChannelData(side);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      last += (random() * 2 - 1 - last) * (0.75 * (1 - t) ** 2 + 0.04);
      out[i] = last * Math.min(1, i / (0.012 * ctx.sampleRate)) * Math.exp(-6.5 * t);
    }
  }
  return buffer;
}

/** The buffers that all kits share. Each is made the first time something asks for it. */
export class SoundStore {
  constructor(ctx, random = Math.random) {
    this.ctx = ctx;
    this.random = random;
    this.made = new Map();
    this.strings = new Map();
    this.voices = 0;
  }

  get(name) {
    if (!this.made.has(name)) this.made.set(name, this.make(name));
    return this.made.get(name);
  }

  make(name) {
    const { ctx, random } = this;
    const between = (a, b) => a + random() * (b - a);
    switch (name) {
      case 'white': return noiseBuffer(ctx, 5, random, 1);
      case 'soft': return noiseBuffer(ctx, 7, random, 0.12);
      case 'deep': return noiseBuffer(ctx, 9, random, 0.012);
      case 'room': return roomBuffer(ctx, 3.4, random);
      case 'patter': // rain on a window: many tiny ticks, a few bigger drops
        return scatterBuffer(ctx, 6, (add) => {
          for (let i = 0; i < 420; i += 1) {
            const big = random() ** 6;
            const pitch = between(1800, 5200) * (1 - 0.6 * big);
            add(random() * 6, 0.02 + 0.03 * big, random(), (t) => Math.sin(t * pitch * 6.283) * Math.exp(-t * (320 - 200 * big)) * (0.12 + 0.5 * big));
          }
        });
      case 'bubbles': // a small stream: round little chirps that go up
        return scatterBuffer(ctx, 7, (add) => {
          for (let i = 0; i < 150; i += 1) {
            const pitch = between(350, 1500);
            const rise = between(200, 1400);
            add(random() * 7, 0.09, random(), (t) => Math.sin((pitch + rise * t * 4) * t * 6.283) * Math.sin(Math.min(1, t / 0.09) * 3.1416) ** 2 * 0.2);
          }
        });
      case 'crickets':
        return scatterBuffer(ctx, 8, (add) => {
          for (let who = 0; who < 5; who += 1) {
            const pitch = between(3900, 4900);
            const side = random();
            for (let at = random(); at < 8; at += between(0.7, 1.6)) {
              add(at, 0.24, side, (t) => Math.sin(t * pitch * 6.283) * Math.max(0, Math.sin(t * 27 * 6.283)) * Math.sin((t / 0.24) * 3.1416) * 0.14);
            }
          }
        });
      case 'paper': // confetti: many small dry flutters
        return scatterBuffer(ctx, 6, (add) => {
          for (let i = 0; i < 130; i += 1) {
            const pace = between(25, 60);
            let last = 0;
            add(random() * 6, between(0.05, 0.16), random(), (t) => {
              last += (random() * 2 - 1 - last) * 0.5;
              return last * Math.max(0, Math.sin(t * pace * 6.283)) * Math.exp(-t * 14) * 0.35;
            });
          }
        });
      case 'embers': // sparks that go out: dry little cracks
        return scatterBuffer(ctx, 6, (add) => {
          for (let i = 0; i < 110; i += 1) {
            const loud = 0.08 + 0.5 * random() ** 4;
            add(random() * 6, 0.012, random(), (t) => (random() * 2 - 1) * Math.exp(-t * 500) * loud);
          }
        });
      default: throw new Error(`No sound called ${name}`);
    }
  }

  /** A plucked string, worked out once for every pitch (Karplus-Strong: noise running around a loop). */
  string(freq) {
    const key = Math.round(freq * 10);
    if (!this.strings.has(key)) {
      const { ctx, random } = this;
      const seconds = Math.min(3.2, 1.2 + 260 / freq);
      const buffer = ctx.createBuffer(1, Math.round(seconds * ctx.sampleRate), ctx.sampleRate);
      const out = buffer.getChannelData(0);
      const loop = ctx.sampleRate / freq - 0.5;
      const size = Math.floor(loop);
      const part = loop - size;
      let last = 0;
      for (let i = 0; i < size; i += 1) {
        last += (random() * 2 - 1 - last) * 0.45; // a soft finger, not a metal pick
        out[i] = last;
      }
      const keep = 0.001 ** (1 / (freq * seconds * 0.9));
      for (let i = size; i < out.length; i += 1) {
        const a = out[i - size];
        const b = i - size - 1 >= 0 ? out[i - size - 1] : 0;
        const c = i - size - 2 >= 0 ? out[i - size - 2] : 0;
        const late = a * (1 - part) + b * part;
        const later = b * (1 - part) + c * part;
        out[i] = keep * 0.5 * (late + later);
      }
      let peak = 0;
      for (const v of out) peak = Math.max(peak, Math.abs(v));
      const fade = Math.round(0.05 * ctx.sampleRate);
      for (let i = 0; i < out.length; i += 1) out[i] *= (1 / peak) * Math.min(1, i / 40, (out.length - i) / fade);
      this.strings.set(key, buffer);
    }
    return this.strings.get(key);
  }
}

/** Loudness that rises, stays, and dies away. Returns when it is silent. */
function swell(param, at, { attack, hold = 0, release, level }) {
  param.setValueAtTime(0, at);
  param.linearRampToValueAtTime(level, at + attack);
  param.setValueAtTime(level, at + attack + hold);
  param.setTargetAtTime(0, at + attack + hold, release / 4);
  return at + attack + hold + release * 1.8;
}

/** How a held sound comes up: attack and hold as parts of its length. soon: in this many seconds instead, and it holds longer. */
const rise = (length, attack, hold, soon = length * attack) => ({ attack: soon, hold: length * (attack + hold) - soon });

/** Loudness of something struck: there at once, then it rings out. */
const struck = (param, at, level, ring, attack = 0.004) => swell(param, at, { attack, release: ring, level });

/** One place to play into: a loudness, and how much of it echoes. */
export class Kit {
  constructor(ctx, store, out, room) {
    this.ctx = ctx;
    this.store = store;
    this.out = out;
    this.room = room;
  }

  get random() {
    return this.store.random;
  }

  /** A spot between left (-1) and right (1) to play from. */
  spot(pan = 0, echo = 0.4) {
    const input = this.ctx.createGain();
    const pin = this.ctx.createStereoPanner();
    pin.pan.value = Math.max(-1, Math.min(1, pan));
    const send = this.ctx.createGain();
    send.gain.value = echo;
    input.connect(pin).connect(this.out);
    pin.connect(send).connect(this.room);
    return { input, nodes: [input, pin, send] };
  }

  /** Start the sources, and clear everything away when the last one is done. */
  run(sources, nodes, from, until) {
    const { store } = this;
    store.voices += 1;
    sources.forEach((source) => {
      if (source.loop) source.start(from, this.random() * source.buffer.duration);
      else source.start(from);
      source.stop(until);
    });
    sources[0].onended = () => {
      store.voices -= 1;
      for (const node of [...sources, ...nodes]) node.disconnect();
    };
  }

  /** False when so much is playing already that one more would not be heard. */
  get free() {
    return this.store.voices < MAX_VOICES;
  }

  tone(type, freq, at) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    return osc;
  }

  filter(type, freq, q = 0.7) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    return filter;
  }

  gain(value = 0) {
    const gain = this.ctx.createGain();
    gain.gain.value = value;
    return gain;
  }

  noise(name) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.store.get(name);
    source.loop = true;
    return source;
  }

  // ---------- held sounds ----------

  /** A warm carpet of slightly different waves that opens and closes slowly. */
  pad({ freq, at, level = 0.1, length = 12, pan = 0, light = 0.5, echo = 0.5, soon }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const low = this.filter('lowpass', 300, 0.5);
    const top = Math.min(6000, 300 + freq * (1.4 + 6 * light));
    low.frequency.setValueAtTime(260, at);
    low.frequency.linearRampToValueAtTime(top, at + (soon ?? length * 0.5));
    low.frequency.linearRampToValueAtTime(260 + freq * 0.8, at + length * 1.3);
    const tones = [['sawtooth', -5, 0.28], ['sawtooth', 6, 0.28], ['triangle', 0, 0.75]].map(([type, cents, loud]) => {
      const osc = this.tone(type, freq, at);
      osc.detune.value = cents + (this.random() - 0.5) * 4;
      const part = this.gain(loud);
      osc.connect(part).connect(low);
      nodes.push(part);
      return osc;
    });
    low.connect(input);
    const end = swell(input.gain, at, { ...rise(length, 0.3, 0.6, soon), release: length * 0.7, level });
    this.run(tones, [...nodes, low], at, end);
  }

  /** A few violins and cellos: brighter than the pad, with a bow that never moves quite evenly. */
  strings({ freq, at, level = 0.1, length = 12, pan = 0, light = 0.5, echo = 0.6, soon }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const low = this.filter('lowpass', 900 + 3200 * light, 0.4);
    const thin = this.filter('highpass', Math.min(420, freq * 0.8), 0.5);
    const wobble = this.tone('sine', 5 + this.random() * 0.8, at);
    const depth = this.gain(0);
    depth.gain.setValueAtTime(0, at + length * 0.2);
    depth.gain.linearRampToValueAtTime(9, at + length * 0.5); // cents
    wobble.connect(depth);
    const bows = [-8, 1, 9].map((cents) => {
      const osc = this.tone('sawtooth', freq, at);
      osc.detune.value = cents + (this.random() - 0.5) * 4;
      depth.connect(osc.detune);
      osc.connect(low);
      return osc;
    });
    low.connect(thin).connect(input);
    const end = swell(input.gain, at, { ...rise(length, 0.35, 0.45, soon), release: length * 0.7, level: level * 0.42 });
    this.run([...bows, wobble], [...nodes, low, thin, depth], at, end);
  }

  /** A small old organ: pipes of one, two, three and four times the note, and a slow tremble. */
  organ({ freq, at, level = 0.1, length = 12, pan = 0, light = 0.5, echo = 0.5, soon }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const shake = this.gain(0.85);
    const tremble = this.tone('sine', 0.9 + this.random() * 0.5, at);
    const depth = this.gain(0.15);
    tremble.connect(depth).connect(shake.gain);
    shake.connect(input);
    const pipes = [[1, 0.7], [2, 0.4], [3, 0.1 + 0.2 * light], [4, 0.08 + 0.18 * light], [6, 0.12 * light]].map(([times, loud]) => {
      const osc = this.tone('sine', freq * times, at);
      osc.detune.value = (this.random() - 0.5) * 6;
      const part = this.gain(loud);
      osc.connect(part).connect(shake);
      nodes.push(part);
      return osc;
    });
    const end = swell(input.gain, at, { ...rise(length, 0.2, 0.65, soon), release: length * 0.55, level: level * 0.8 });
    this.run([...pipes, tremble], [...nodes, shake, depth], at, end);
  }

  // ---------- blown sounds, for tunes ----------

  /** A wooden flute: a round tone that starts with a bit of breath. */
  flute({ freq, at, level = 0.1, length = 0.8, pan = 0, light = 0.5, echo = 0.8, attack = 0.06 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const tones = [[1, 1], [2, 0.12 + 0.2 * light], [3, 0.08 * light]].map(([times, loud]) => {
      const osc = this.tone('sine', freq * times, at);
      osc.detune.setValueAtTime(-30, at);
      osc.detune.linearRampToValueAtTime(0, at + 0.09);
      const part = this.gain(loud);
      osc.connect(part).connect(input);
      nodes.push(part);
      return osc;
    });
    const wobble = this.tone('sine', 4.8 + this.random(), at);
    const depth = this.gain(0);
    depth.gain.setValueAtTime(0, at + length * 0.4);
    depth.gain.linearRampToValueAtTime(16, at + length); // cents
    wobble.connect(depth);
    for (const osc of tones) depth.connect(osc.detune);
    const band = this.filter('bandpass', freq * 2, 2);
    const breath = this.gain(0);
    const air = this.noise('white');
    air.connect(band).connect(breath).connect(input);
    breath.gain.setValueAtTime(0.35, at);
    breath.gain.setTargetAtTime(0.07, at + 0.04, 0.05);
    const end = swell(input.gain, at, { attack, hold: length * 0.6, release: length * 0.9, level });
    this.run([...tones, wobble, air], [...nodes, depth, band, breath], at, end);
  }

  /** Something between a clarinet and an accordion: hollow and warm. */
  reed({ freq, at, level = 0.1, length = 0.8, pan = 0, light = 0.5, echo = 0.6, attack = 0.05 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const low = this.filter('lowpass', 500 + freq * (1.5 + 3 * light), 0.8);
    const tones = [['square', 0, 0.5], ['square', 7, 0.3], ['triangle', 0, 0.5]].map(([type, cents, loud]) => {
      const osc = this.tone(type, freq, at);
      osc.detune.value = cents;
      const part = this.gain(loud);
      osc.connect(part).connect(low);
      nodes.push(part);
      return osc;
    });
    low.connect(input);
    const end = swell(input.gain, at, { attack, hold: length * 0.65, release: length * 0.7, level: level * 0.75 });
    this.run(tones, [...nodes, low], at, end);
  }

  /** Glass rubbed with a wet finger: nearly pure tones that breathe. */
  glass({ freq, at, level = 0.1, length = 12, pan = 0, light = 0.5, echo = 0.7, soon }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const tones = [[1, 1], [2.003, 0.22 + 0.2 * light], [3.01, 0.05 + 0.12 * light]].map(([times, loud], i) => {
      const osc = this.tone('sine', freq * times, at);
      const part = this.gain(loud);
      const breath = this.tone('sine', 0.13 + 0.11 * i + this.random() * 0.1, at);
      const depth = this.gain(loud * 0.35);
      breath.connect(depth).connect(part.gain);
      osc.connect(part).connect(input);
      nodes.push(part, depth);
      return [osc, breath];
    }).flat();
    const end = swell(input.gain, at, { ...rise(length, 0.3, 0.55, soon), release: length * 0.7, level });
    this.run(tones, nodes, at, end);
  }

  /**
   * Singing: a buzzing tone through a throat. vowel can be two, such as 'ua': it sings from one to the
   * other. A few singers at once are a choir; none is exactly in tune, just like people.
   */
  sing({ freq, at, level = 0.1, length = 8, pan = 0, vowel = 'a', singers = 3, attack = length * 0.3, release = length * 0.45, echo = 0.7, slide = 0 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const [from, to] = [VOWELS[vowel[0]], VOWELS[vowel[1] ?? vowel[0]]];
    const throat = this.gain(1);
    // High notes shift the throat a little, as real singers do, or the lowest resonance falls under the note.
    const lift = Math.max(1, freq / 420);
    const total = attack + release + length * 0.25;
    from.forEach(([hz, loud], i) => {
      const band = this.filter('bandpass', hz, 5 + i * 3);
      band.frequency.setValueAtTime(hz * (i ? 1 : lift), at);
      band.frequency.linearRampToValueAtTime(to[i][0] * (i ? 1 : lift), at + total * 0.6);
      const part = this.gain(loud * 2.4);
      part.gain.setValueAtTime(loud * 2.4, at);
      part.gain.linearRampToValueAtTime(to[i][1] * 2.4, at + total * 0.6);
      throat.connect(band).connect(part).connect(input);
      nodes.push(band, part);
    });
    const chest = this.gain(0.25); // a little of the plain tone, for body
    const body = this.filter('lowpass', freq * 1.6, 0.4);
    throat.connect(body).connect(chest).connect(input);
    nodes.push(throat, chest, body);
    const wobble = this.tone('sine', 4.6 + this.random() * 0.9, at);
    const depth = this.gain(0);
    depth.gain.setValueAtTime(0, at + attack * 0.6);
    depth.gain.linearRampToValueAtTime(13, at + attack + length * 0.3); // cents
    wobble.connect(depth);
    nodes.push(depth);
    const voices = Array.from({ length: singers }, (_, i) => {
      const osc = this.tone('sawtooth', freq, at);
      osc.detune.setValueAtTime((i - (singers - 1) / 2) * 9 + (this.random() - 0.5) * 6 - slide, at);
      if (slide) osc.detune.linearRampToValueAtTime((i - (singers - 1) / 2) * 9, at + Math.min(0.25, length * 0.4));
      depth.connect(osc.detune);
      osc.connect(throat);
      return osc;
    });
    throat.gain.value = 1 / Math.sqrt(singers);
    const end = swell(input.gain, at, { attack, hold: length * 0.25, release, level });
    this.run([...voices, wobble], nodes, at, end);
  }

  /** The deep note under everything. */
  drone({ freq, at, level = 0.1, length = 20, light = 0.5, soon }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(0, 0.15);
    const low = this.filter('lowpass', 120 + 320 * light, 0.6);
    const tones = [['sine', 1, 1], ['triangle', 1.002, 0.4], ['sawtooth', 0.999, 0.14], ['sine', 2, 0.3]].map(([type, times, loud]) => {
      const osc = this.tone(type, freq * times, at);
      const part = this.gain(loud);
      osc.connect(part).connect(low);
      nodes.push(part);
      return osc;
    });
    low.connect(input);
    const end = swell(input.gain, at, { ...rise(length, 0.3, 0.65, soon), release: length * 0.7, level });
    this.run(tones, [...nodes, low], at, end);
  }

  // ---------- struck and plucked sounds ----------

  bell({ freq, at, level = 0.1, pan = 0, light = 0.5, ring = 3, echo = 0.6, attack }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    input.gain.value = level;
    let end = at;
    const tones = [[1, 1, 1], [2.01, 0.45, 0.7], [2.98, 0.22 * (0.4 + light), 0.45], [5.17, 0.16 * light, 0.2]].map(([times, loud, share]) => {
      const osc = this.tone('sine', freq * times, at);
      const part = this.gain();
      end = Math.max(end, struck(part.gain, at, loud, ring * share, attack));
      osc.connect(part).connect(input);
      nodes.push(part);
      return osc;
    });
    this.run(tones, nodes, at, end);
  }

  /** A wooden bar, such as a marimba. */
  wood({ freq, at, level = 0.1, pan = 0, light = 0.5, echo = 0.35, ring = 0.9, attack }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    input.gain.value = level * 1.3;
    const tones = [[1, 1, ring], [3.93, 0.3 * (0.3 + light), ring * 0.16], [9.2, 0.12 * light, ring * 0.06]].map(([times, loud, long]) => {
      const osc = this.tone('sine', freq * times, at);
      const part = this.gain();
      struck(part.gain, at, loud, long, attack ?? 0.002);
      osc.connect(part).connect(input);
      nodes.push(part);
      return osc;
    });
    this.run(tones, nodes, at, at + ring * 1.9);
  }

  harp({ freq, at, level = 0.1, pan = 0, light = 0.5, echo = 0.5, attack = 0 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const low = this.filter('lowpass', 1200 + 5000 * light, 0.3);
    const string = this.ctx.createBufferSource();
    string.buffer = this.store.string(freq);
    string.connect(low).connect(input);
    if (attack) {
      input.gain.setValueAtTime(0, at);
      input.gain.linearRampToValueAtTime(level * 3.2, at + attack);
    } else input.gain.value = level * 3.2;
    this.run([string], [...nodes, low], at, at + string.buffer.duration);
  }

  /** A metal tongue on a wooden box, played with the thumbs. */
  thumb({ freq, at, level = 0.1, pan = 0, light = 0.5, echo = 0.45, ring = 1.3, attack }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    input.gain.value = level * 1.25;
    const tones = [[1, 1, ring], [2, 0.18, ring * 0.5], [5.4, 0.3 * (0.4 + light), ring * 0.13], [8.9, 0.14 * light, ring * 0.05]].map(([times, loud, long]) => {
      const osc = this.tone('sine', freq * times, at);
      const part = this.gain();
      struck(part.gain, at, loud, long, attack ?? 0.002);
      osc.connect(part).connect(input);
      nodes.push(part);
      return osc;
    });
    this.run(tones, nodes, at, at + ring * 1.9);
  }

  /** The electric piano of a hotel bar: soft at first touch, brighter when played louder. */
  keys({ freq, at, level = 0.1, pan = 0, light = 0.5, echo = 0.45, ring = 2.4, attack = 0.004 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    // One tone shakes the other: that gives the bark at the start.
    const tone = this.tone('sine', freq, at);
    const shaker = this.tone('sine', freq, at);
    const depth = this.gain(0);
    struck(depth.gain, at, freq * (0.9 + 1.2 * light), ring * 0.45, attack);
    shaker.connect(depth).connect(tone.frequency);
    const tine = this.tone('sine', freq * 7, at);
    const ping = this.gain(0);
    struck(ping.gain, at, 0.05 + 0.09 * light, 0.25, attack);
    const body = this.gain(0);
    const end = struck(body.gain, at, 1, ring, attack);
    tone.connect(body).connect(input);
    tine.connect(ping).connect(input);
    input.gain.value = level;
    this.run([tone, shaker, tine], [...nodes, depth, ping, body], at, end);
  }

  /** A short bright note of a synthesizer, whose light goes out faster than its sound. */
  pluck({ freq, at, level = 0.1, pan = 0, light = 0.5, echo = 0.4, ring = 0.7, attack = 0.004 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const low = this.filter('lowpass', 400, 3);
    low.frequency.setValueAtTime(Math.min(9000, freq * (3 + 9 * light)), at);
    low.frequency.setTargetAtTime(freq * 1.1, at, ring * 0.16);
    const tones = [['sawtooth', -6], ['sawtooth', 6]].map(([type, cents]) => {
      const osc = this.tone(type, freq, at);
      osc.detune.value = cents;
      osc.connect(low);
      return osc;
    });
    low.connect(input);
    const end = struck(input.gain, at, level * 1.15, ring, attack);
    this.run(tones, [...nodes, low], at, end);
  }

  /** A drop falling into water: a round blip that jumps up. */
  drop({ freq, at, level = 0.1, pan = 0, echo = 0.6, big = 0.3 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const long = 0.09 + 0.24 * big;
    const osc = this.tone('sine', freq * 0.8, at);
    osc.frequency.exponentialRampToValueAtTime(freq * (1.5 + 0.7 * big), at + long);
    osc.connect(input);
    const end = struck(input.gain, at, level * 2.2, long * 2, 0.006 + 0.012 * big);
    this.run([osc], nodes, at, end);
  }

  // ---------- noises ----------

  /** Air rushing past, from one color of noise to another, and from one side to another with panTo. */
  whoosh({ at, level = 0.1, length = 0.6, from = 400, to = 2400, pan = 0, panTo = pan, narrow = 1.2, echo = 0.3, peak = 0.5 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const band = this.filter('bandpass', from, narrow);
    band.frequency.setValueAtTime(from, at);
    band.frequency.exponentialRampToValueAtTime(to, at + length);
    if (panTo !== pan) {
      nodes[1].pan.setValueAtTime(pan, at);
      nodes[1].pan.linearRampToValueAtTime(panTo, at + length);
    }
    const air = this.noise('white');
    air.connect(band).connect(input);
    const end = swell(input.gain, at, { attack: length * peak, release: length * (1 - peak) + 0.05, level: level * 2.2 });
    this.run([air], [...nodes, band], at, end);
  }

  /** A soft deep bang, as heard from a distance. */
  boom({ at, level = 0.2, pan = 0, freq = 90, length = 1.1, dull = 700, echo = 0.7 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    input.gain.value = level;
    const osc = this.tone('sine', freq, at);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.42, at + length * 0.5);
    const thump = this.gain();
    struck(thump.gain, at, 1, length * 0.8, 0.005);
    const low = this.filter('lowpass', dull, 0.4);
    low.frequency.setValueAtTime(dull, at);
    low.frequency.exponentialRampToValueAtTime(110, at + length);
    const air = this.noise('soft');
    const blast = this.gain();
    const end = struck(blast.gain, at, 0.8, length, 0.004);
    osc.connect(thump).connect(input);
    air.connect(low).connect(blast).connect(input);
    this.run([air, osc], [...nodes, thump, low, blast], at, end);
  }

  /** Sparks: many tiny dry cracks that get fewer. */
  crackle({ at, level = 0.1, length = 1.2, pan = 0, echo = 0.4 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const high = this.filter('highpass', 1400, 0.5);
    const sparks = this.noise('embers');
    sparks.playbackRate.value = 1.5 + this.random();
    sparks.connect(high).connect(input);
    const end = swell(input.gain, at, { attack: 0.03, hold: length * 0.2, release: length * 0.8, level: level * 5 });
    this.run([sparks], [...nodes, high], at, end);
  }

  /** A tone that slides: a rocket going up, a star falling. */
  slide({ from, to, at, length = 0.6, level = 0.1, pan = 0, echo = 0.4, type = 'sine', peak = 0.7 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const osc = this.tone(type, from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    osc.connect(input);
    const end = swell(input.gain, at, { attack: length * peak, release: length * (1 - peak) * 1.2, level });
    this.run([osc], nodes, at, end);
  }

  /** A small mechanical tick. */
  tick({ at, level = 0.1, freq = 2400, pan = 0, echo = 0.25 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan, echo);
    const band = this.filter('bandpass', freq, 3.5);
    const air = this.noise('white');
    air.connect(band).connect(input);
    const end = struck(input.gain, at, level * 3, 0.05, 0.001);
    this.run([air], [...nodes, band], at, end);
  }

  /** Thunder that rolls: the farther away, the longer and duller. far runs from 0 to 1. */
  thunder({ at, level = 0.3, far = 0.5, pan = 0 }) {
    if (!this.free) return;
    const { input, nodes } = this.spot(pan * (1 - far), 0.5);
    const low = this.filter('lowpass', 900 - 700 * far, 0.5);
    low.frequency.setValueAtTime(1500 - 1250 * far, at);
    low.frequency.exponentialRampToValueAtTime(90, at + 2.5 + 2 * far);
    const air = this.noise('deep');
    air.playbackRate.value = 1.1 + this.random() * 0.5;
    air.connect(low).connect(input);
    input.gain.setValueAtTime(0, at);
    let t = at + 0.02 + 0.35 * far;
    input.gain.linearRampToValueAtTime(level * (1.3 - 0.6 * far), t);
    for (let roll = 0; roll < 5; roll += 1) {
      t += 0.25 + this.random() * 0.5;
      input.gain.linearRampToValueAtTime(level * (0.25 + this.random() * 0.6) * (1 - roll / 7), t);
    }
    input.gain.setTargetAtTime(0, t, 0.7);
    this.run([air], [...nodes, low], at, t + 5);
  }
}
