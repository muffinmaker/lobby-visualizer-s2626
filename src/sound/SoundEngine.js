// The mixing desk: soundscapes, clicks and weather come together here, with a volume for each, a shared
// echo, and a limiter at the end so it can never get too loud. It knows nothing of the page, so the
// checks can run it faster than real time in an OfflineAudioContext (scripts/sound-check.mjs).

import { CALM_SOUND } from '../calmMode.js';
import { Kit, SoundStore } from './instruments.js';
import { Airs, Memory, Soundscape, recipeFor } from './soundscapes.js';
import { playClick } from './clickSounds.js';
import { Moves, Sky, passing } from './momentSounds.js';

/** Our ears hear loudness in steps, so a slider's 50 is a quarter of the strength. */
const curve = (percent) => (Math.max(0, Math.min(100, percent)) / 100) ** 2;

/** The loudest there is: straight up to 0.6, then bending toward 0.9. */
const EDGE_REACH = 4;
const roundOff = (v) => Math.sign(v) * (Math.abs(v) < 0.6 ? Math.abs(v) : 0.6 + 0.3 * Math.tanh((Math.abs(v) - 0.6) / 0.3));

/** What the picture does, when nobody says otherwise. All run 0 to 1 except where noted. */
export const STILL_WORLD = {
  visual: 'spocks', // the soundscape that plays
  layers: [], // [{ visual, level }]: visuals on top add the sound of their place
  weather: { rain: 0, snow: 0, wind: 0, confetti: 0, twinkle: 0, lights: 0, leak: 0 },
  speed: 0.5,
  light: 0.5,
  grown: null, // 0–1 while the visual lives a life (src/lifeCycle.js); null: it grows by the clock
  full: 0.5, // the Liveliness slider
  choir: 0.4,
  calm: false,
};

export class SoundEngine {
  constructor(ctx, { random = Math.random } = {}) {
    this.ctx = ctx;
    this.store = new SoundStore(ctx, random);
    const gain = (value) => {
      const node = ctx.createGain();
      node.gain.value = value;
      return node;
    };
    // everything → volume → limiter → speakers. The ear, for "The picture hears it", sits before the volume.
    this.volume = gain(0);
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -9;
    this.limiter.knee.value = 9;
    this.limiter.ratio.value = 14;
    this.limiter.attack.value = 0.004;
    this.limiter.release.value = 0.25;
    this.sum = gain(1);
    // The limiter lets the very first moment of a bang through and makes everything a bit louder: trim
    // takes that back, and the edge rounds off what is still too much instead of cutting it.
    const edge = ctx.createWaveShaper();
    edge.curve = Float32Array.from({ length: 2049 }, (_, i) => roundOff((i / 1024 - 1) * EDGE_REACH));
    this.sum.connect(this.volume).connect(this.limiter).connect(gain(0.6 / EDGE_REACH)).connect(edge).connect(ctx.destination);
    this.room = ctx.createConvolver();
    this.room.buffer = this.store.get('room');
    this.room.connect(this.sum);

    // Each part: a dry way and an echo way, so its volume turns both down.
    const part = () => {
      const dry = gain(1);
      const echo = gain(1);
      dry.connect(this.sum);
      echo.connect(this.room);
      return { dry, echo };
    };
    this.parts = { scape: part(), clicks: part(), weather: part(), moments: part() };
    this.clicks = new Kit(ctx, this.store, this.parts.clicks.dry, this.parts.clicks.echo);
    this.airs = new Airs(new Kit(ctx, this.store, this.parts.scape.dry, this.parts.scape.echo));
    this.weather = new Airs(new Kit(ctx, this.store, this.parts.weather.dry, this.parts.weather.echo));
    this.weatherKit = this.weather.kit;
    this.sky = new Sky(this.weatherKit);
    this.passes = new Kit(ctx, this.store, this.parts.moments.dry, this.parts.moments.echo);
    // Text and logos have a loudness of their own, which goes down when they repeat themselves.
    const own = [gain(1), this.parts.moments.echo];
    own[0].connect(this.parts.moments.dry);
    this.moves = new Moves(new Kit(ctx, this.store, ...own));
    this.lastPass = -9;
    this.loud = {}; // how loud each part is on its way to be (a browser does not say so of a part that is silent)
    this.memory = new Memory();
    this.scapes = [];
    this.world = STILL_WORLD;
    this.lastUpdate = ctx.currentTime;
    this.lastClick = -1;
  }

  /** Volumes in percent. duck: 1 is normal, lower while somebody speaks. */
  setVolumes({ volume, scape, clicks, weather, duck = 1 }, seconds = 0.15) {
    const now = this.ctx.currentTime;
    const glide = (param, value) => param.setTargetAtTime(value, now, seconds);
    glide(this.volume.gain, curve(volume) * 3);
    // Changes, texts and logos go with the soundscape.
    for (const [name, percent] of Object.entries({ scape, clicks, weather, moments: scape })) {
      const loud = curve(percent) * 4 * duck; // 50 is as it was made
      this.loud[name] = loud;
      glide(this.parts[name].dry.gain, loud);
      glide(this.parts[name].echo.gain, loud);
    }
  }

  get current() {
    const last = this.scapes.at(-1);
    return last && !last.goneAt ? last : null;
  }

  /** Call about ten times a second: it plans what comes in the next moments. */
  update(world = {}) {
    this.world = { ...STILL_WORLD, ...world };
    const { visual, layers, weather } = this.world;
    const now = this.ctx.currentTime;
    this.memory.cool(Math.max(0, now - this.lastUpdate));
    this.lastUpdate = now;
    this.scapes = this.scapes.filter((scape) => {
      const gone = scape.goneAt && now >= scape.goneAt;
      if (gone) scape.end();
      return !gone;
    });
    if (visual !== this.current?.visual) {
      this.current?.leave(now);
      if (visual) this.arrive(visual, now);
    }
    this.current?.update(now, this.world);
    const place = {};
    const add = (air, share) => {
      for (const [name, level] of Object.entries(air)) place[name] = Math.max(place[name] ?? 0, level * share);
    };
    if (visual) {
      add(recipeFor(visual).air, 1);
      for (const layer of layers) add(recipeFor(layer.visual).air, 0.8 * layer.level);
    }
    // Several places at once share the room, or two or three visuals would be one big rustle.
    const total = Object.values(place).reduce((sum, level) => sum + level, 0);
    if (total > 1) for (const name of Object.keys(place)) place[name] /= Math.sqrt(total);
    this.airs.update(place, now);
    const { rain = 0, snow = 0, wind = 0, confetti = 0 } = weather;
    this.weather.update({ rain: rain * (1 - 0.6 * (place.rain ?? 0)), wind: Math.max(wind, snow * 0.25), snow, confetti }, now);
    this.sky.update(weather, now);
  }

  arrive(visual, now) {
    const { ctx } = this;
    const out = ctx.createGain();
    const echo = ctx.createGain();
    out.connect(this.parts.scape.dry);
    echo.connect(this.parts.scape.echo);
    this.scapes.push(new Soundscape(new Kit(ctx, this.store, out, echo), visual, this.memory, now));
  }

  /** A click on the picture. Quick rows of them get a little shorter in between, never a wall of sound. */
  click(about) {
    const now = this.ctx.currentTime;
    if (now - this.lastClick < (about.calm ? CALM_SOUND.clickGap : 0.05)) return;
    this.lastClick = now;
    const step = playClick(this.clicks, { look: this.world.visual, light: this.world.light, ...about });
    this.memory.add(step, now);
  }

  /** The life of the visual has news: 'born', or a 'stage' such as blooming (src/lifeCycle.js). */
  lived({ type, stage, x = 0.5, y = 0.5 }) {
    // A click that feeds it ('fed') is heard already.
    if (type === 'planted') this.current?.sprout(this.ctx.currentTime, { x, y, calm: this.world.calm });
    if (type === 'born' || type === 'stage') this.current?.lived(type === 'born' ? 'born' : stage, this.ctx.currentTime, this.world);
  }

  /** Another preset, or another visual, comes on. Quick rows of them pass in silence, but the music follows. */
  changed({ visual = false } = {}) {
    const now = this.ctx.currentTime;
    if (!visual) this.current?.turnPage(now, this.world);
    if (now - this.lastPass > (visual ? 0.6 : 1.5)) passing(this.passes, { visual, calm: this.world.calm });
    this.lastPass = now;
  }

  /** Text or a logo breaks, hops, types… kind: a name from MOVES in momentSounds.js. */
  move(kind, about = {}) {
    this.moves.play(kind, about);
  }

  thunder(about) {
    this.weatherKit.thunder({ at: this.ctx.currentTime + 0.01, ...about });
  }

  /** Everything that plays, as a stream that Music Mode can listen to. */
  openEar() {
    const ear = this.ctx.createMediaStreamDestination();
    const louder = this.ctx.createGain(); // before the volume it is soft
    louder.gain.value = 5;
    this.sum.connect(louder).connect(ear);
    return { stream: ear.stream, close: () => this.sum.disconnect(louder) };
  }

  /** Stop everything that goes on by itself, at once. Call it when the volume is down already. */
  hush() {
    for (const scape of this.scapes) scape.end();
    this.scapes = [];
    this.airs.stop();
    this.weather.stop();
  }
}
