// The mixing desk: soundscapes, clicks and weather come together here, with a volume for each, a shared
// echo, and a limiter at the end so it can never get too loud. It knows nothing of the page, so the
// checks can run it faster than real time in an OfflineAudioContext (scripts/sound-check.mjs).

import { CALM_SOUND } from '../calmMode.js';
import { Kit, SoundStore } from './instruments.js';
import { Airs, Memory, Soundscape, airOf, recipeFor } from './soundscapes.js';
import { playClick } from './clickSounds.js';
import { Moves, Sky, passing } from './momentSounds.js';
import { CUT, FLOW, JOIN_GAP, forShow, joinIn } from './showSound.js';
import { melt, Stairs, swimIn, tower } from './sceneSounds.js';

/** Our ears hear loudness in steps, so a slider's 50 is a quarter of the strength. */
const curve = (percent) => (Math.max(0, Math.min(100, percent)) / 100) ** 2;

/** The loudest there is: straight up to 0.6, then bending toward 0.9. */
const EDGE_REACH = 4;
const roundOff = (v) => Math.sign(v) * (Math.abs(v) < 0.6 ? Math.abs(v) : 0.6 + 0.3 * Math.tanh((Math.abs(v) - 0.6) / 0.3));

/** How the weather sounds that falls down the screen, towards you (close, all around, no echo) or away (dull and far). */
const FALLS = {
  down: { hz: 20000, loud: 1, echo: 1 },
  toward: { hz: 20000, loud: 1.15, echo: 0.5 },
  away: { hz: 1100, loud: 0.8, echo: 1.6 },
};

/** What the picture does, when nobody says otherwise. All run 0 to 1 except where noted. */
export const STILL_WORLD = {
  visual: 'spocks', // the soundscape that plays
  layers: [], // [{ visual, level }]: visuals on top add the sound of their place
  weather: { rain: 0, snow: 0, wind: 0, confetti: 0, twinkle: 0, lights: 0, leak: 0, falls: 'down', lands: 0 },
  galaxy: null, // { name, near }: the kind of galaxy (src/galaxies.js), and how near two of them are
  scenes: {}, // { [soundscape]: { birds: 0–1, … } }: how much the picture has of what a recipe names with `by`
  deep: null, // endless zoom: { pace: doublings a second, twist, page: the soundscape around you, main: 0–1 how near the main visual is }
  seed: 0, // the tune that belongs to this number; 0 makes up a new one
  feel: {}, // Ribbons: soft, swirl and loose (Randomness)
  speed: 0.5,
  light: 0.5,
  grown: null, // 0–1 while the visual lives a life (src/lifeCycle.js); null: it grows by the clock
  full: 0.5, // the Liveliness slider
  choir: 0.4,
  calm: false,
  show: null, // { mood, energy } while a show runs (showSound.js)
  pace: 1, // times the speed of the picture; this and the next three come from the show
  beat: 1, // how much of the steady patterns
  gentle: false, // without what would startle somebody
  from: 0, // how grown a new soundscape is at least
  carpet: 0, // how much of the long chords there is at least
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
    this.stairs = new Stairs(this.airs.kit);
    // Weather that flies towards you or away goes through these.
    this.far = ctx.createBiquadFilter();
    this.far.type = 'lowpass';
    this.far.Q.value = 0.4;
    this.far.frequency.value = FALLS.down.hz;
    this.nearby = gain(1);
    this.farEcho = gain(1);
    this.far.connect(this.nearby).connect(this.parts.weather.dry);
    this.farEcho.connect(this.parts.weather.echo);
    this.falls = 'down';
    this.weather = new Airs(new Kit(ctx, this.store, this.far, this.farEcho));
    this.weatherKit = this.weather.kit;
    this.thunders = new Kit(ctx, this.store, this.parts.weather.dry, this.parts.weather.echo);
    this.sky = new Sky(this.weatherKit);
    this.passes = new Kit(ctx, this.store, this.parts.moments.dry, this.parts.moments.echo);
    // Text and logos have a loudness of their own, which goes down when they repeat themselves.
    const own = [gain(1), this.parts.moments.echo];
    own[0].connect(this.parts.moments.dry);
    this.moves = new Moves(new Kit(ctx, this.store, ...own));
    this.lastPass = -9;
    this.lastJoin = { comes: -99, leaves: -99 };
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
    this.world = forShow({ ...STILL_WORLD, ...world });
    const { visual, layers, weather, scenes, deep } = this.world;
    const now = this.ctx.currentTime;
    this.memory.cool(Math.max(0, now - this.lastUpdate));
    this.lastUpdate = now;
    this.scapes = this.scapes.filter((scape) => {
      const gone = scape.goneAt && now >= scape.goneAt;
      if (gone) scape.end();
      return !gone;
    });
    if (visual !== this.current?.visual) {
      const before = this.current;
      const way = this.world.show && before ? FLOW : CUT;
      before?.leave(now, way);
      if (visual) this.arrive(visual, now, way, before);
    }
    this.current?.update(now, this.world);
    const place = {};
    const add = (air, share) => {
      for (const [name, level] of Object.entries(air)) place[name] = Math.max(place[name] ?? 0, level * share);
    };
    if (visual) {
      add(airOf(this.current.recipe, scenes[visual]), deep?.main ?? 1);
      // The tug between two galaxies is felt most when they are near.
      if (place.pull) place.pull *= 0.2 + 0.8 * (this.world.galaxy?.near ?? 0.5);
      for (const layer of layers) add(airOf(recipeFor(layer.visual), scenes[layer.visual]), 0.8 * layer.level);
      if (deep) add({ wind: Math.min(0.5, 0.15 + Math.abs(deep.pace)) }, 1); // the air you sink through
    }
    // Several places at once share the room, or two or three visuals would be one big rustle.
    const total = Object.values(place).reduce((sum, level) => sum + level, 0);
    if (total > 1) for (const name of Object.keys(place)) place[name] /= Math.sqrt(total);
    this.airs.update(place, now);
    this.stairs.update(visual ? deep : null, now);
    this.letFall(weather.falls ?? 'down', now);
    const { rain = 0, snow = 0, wind = 0, confetti = 0 } = weather;
    this.weather.update({ rain: rain * (1 - 0.6 * (place.rain ?? 0)), wind: Math.max(wind, snow * 0.25), snow, confetti }, now);
    this.sky.update(weather, now, this.world.calm);
  }

  letFall(falls, now) {
    if (falls === this.falls) return;
    this.falls = falls;
    const { hz, loud, echo } = FALLS[falls];
    this.far.frequency.setTargetAtTime(hz, now, 0.6);
    this.nearby.gain.setTargetAtTime(loud, now, 0.6);
    this.farEcho.gain.setTargetAtTime(echo, now, 0.6);
  }

  arrive(visual, now, way, before) {
    const { ctx } = this;
    const out = ctx.createGain();
    const echo = ctx.createGain();
    out.connect(this.parts.scape.dry);
    echo.connect(this.parts.scape.echo);
    this.scapes.push(new Soundscape(new Kit(ctx, this.store, out, echo), visual, this.memory, now, { ...this.world, way, before }));
  }

  /** A click on the picture. Quick rows of them get a little shorter in between, never a wall of sound. */
  click(about) {
    const now = this.ctx.currentTime;
    if (now - this.lastClick < (about.calm ? CALM_SOUND.clickGap : 0.05)) return;
    this.lastClick = now;
    const step = playClick(this.clicks, { look: this.world.visual, tune: this.current?.recipe.tune, light: this.world.light, ...about });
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
    if (now - this.lastPass > (visual ? 0.6 : 1.5)) passing(this.passes, { visual, calm: this.world.calm, show: Boolean(this.world.show) });
    this.lastPass = now;
  }

  /** Something in the picture starts by itself (sceneSounds.js): a building rises or sinks, a jellyfish comes up. */
  tower(about) {
    tower(this.passes, { calm: this.world.calm, ...about });
  }

  swimIn(about) {
    swimIn(this.passes, about);
  }

  /** Auto brings in a slider, or takes one back (src/fewAtATime.js). Not all of them, and not while a look comes on. */
  joined({ comes, family }) {
    const now = this.ctx.currentTime;
    const what = comes ? 'comes' : 'leaves';
    if (!this.current || now - this.lastPass < 4 || now - this.lastJoin[what] < JOIN_GAP[what] * (this.world.calm ? 1.6 : 1)) return;
    this.lastJoin[what] = now;
    const { recipe, root } = this.current;
    joinIn(this.passes, { comes, family, root, light: Math.min(1, recipe.light * (0.5 + this.world.light)), calm: this.world.calm });
  }

  /** The 3D shape melts into another one, or (null) stops doing so halfway. */
  melt(about) {
    this.endMelt?.();
    this.endMelt = about && melt(this.passes, about);
  }

  /** Text or a logo breaks, hops, types… kind: a name from MOVES in momentSounds.js. */
  move(kind, about = {}) {
    this.moves.play(kind, about);
  }

  thunder(about) {
    this.thunders.thunder({ at: this.ctx.currentTime + 0.01, ...about });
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
