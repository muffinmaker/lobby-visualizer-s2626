// The clock behind moving text and logos. It turns one part of the music (the beat, the bass, …)
// into a few easy numbers that every movement uses. While no music is heard it keeps its own time.

/** What a movement can follow. The values are names of Music Mode's meters (MusicMode.smoothed). */
export const REACT_CHOICES = {
  'Own time (no music)': 'off',
  Beat: 'beat',
  Kick: 'kick',
  Bass: 'bass',
  'Voice & melody': 'mid',
  'High sounds': 'high',
  Loudness: 'energy',
};

/** Shortest time between two hits, in seconds. */
const HIT_GAP = 0.24;

export class Rhythm {
  constructor() {
    this.onStrike = null; // told of every hit, with its number (for the sound)
    this.restart();
  }

  restart() {
    this.t = 0; // seconds, faster with a higher speed
    this.level = 0; // 0 to 1: how loud the followed part is
    this.power = 1; // how big steady movements are: 1, or by the music
    this.hit = 0; // jumps up on each hit, then fades
    this.punch = 0; // the same, but softened so nothing jumps
    this.count = 0; // hits so far
    this.age = 9; // seconds since the last hit
    this.barAge = 0; // seconds since the last group of four hits began
    this.wait = 0.05;
    this.low = 1; // the last quiet moment, to see how far the sound has risen since
    this.top = 0; // the loudest and quietest of the last seconds
    this.floor = 1;
  }

  /** music: { on, values } from Music Mode. Speed and strength run 0 to 100. */
  update(dt, { music, source = 'off', speed = 45, strength = 70 }) {
    const live = source !== 'off' && Boolean(music?.on);
    const k = strength / 100;
    this.age += dt;
    this.barAge += dt;
    if (live) {
      const raw = music.values[source] ?? 0;
      const slow = 1 - Math.exp(-dt / 3);
      this.top = raw > this.top ? raw : this.top + (raw - this.top) * slow;
      this.floor = raw < this.floor ? raw : this.floor + (raw - this.floor) * slow;
      this.low = raw < this.low ? raw : this.low + (raw - this.low) * (1 - Math.exp(-dt / 0.9));
      // Music Mode's meters are smooth, so a hit is a clear rise compared with how much they move lately.
      if (raw - this.low > Math.max(0.05, (this.top - this.floor) * 0.4) && this.age > HIT_GAP) {
        this.low = raw;
        this.strike(0.3 + k);
      }
      this.level = raw;
      this.power = 1 - k + k * 1.8 * raw;
    } else {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.wait = 2.4 - (speed / 100) * 1.85;
        this.strike(1);
      }
      this.level = 0.45 + 0.35 * Math.sin(this.t * 2.6);
      this.power = 1;
    }
    this.t += dt * (0.35 + speed / 70) * (live ? 1 + this.level * k : 1);
    this.hit *= Math.exp(-dt * 3.2);
    this.punch += (this.hit - this.punch) * (1 - Math.exp(-dt * 28));
  }

  strike(force) {
    this.hit = Math.max(this.hit, force);
    this.age = 0;
    this.count += 1;
    if (this.count % 4 === 1) this.barAge = 0;
    this.onStrike?.(this.count);
  }
}
