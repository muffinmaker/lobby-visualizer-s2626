import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { choice, pct } from '../../uniformSpecs.js';
import { CITY_PLOTS, CityGrowth, PLOTS_EACH } from '../../cityGrowth.js';
import { OWN_SKY_GLSL, OWN_SKY_UNIFORMS } from '../ownSky.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

// A skyline to lie on top of another visual as a mixer layer: plain houses, or the towers of a city of the
// future (Buildings). With Grow with music they rise and sink with what is heard (src/cityGrowth.js).
const growth = new CityGrowth();

export default {
  id: 'city',
  label: 'City',
  ownAlpha: true,
  hear(u, dt, spectrum) {
    u.uCityRise ??= { value: growth.heights };
    if (dt > 0 && u.uCityMusic.value > 0.001) growth.update(dt, spectrum.bands, spectrum.liveMix, u.uCityPace.value);
  },
  uniforms: {
    ...OWN_SKY_UNIFORMS,
    uCityStyle: {
      ...choice(0, 'Buildings', ['Plain houses', 'Desert skyline', 'Planet city', 'Sci-fi mix']),
      help: 'Plain houses, the needles, sails and twisted towers of a desert skyline such as Dubai, the domes, discs and spires of a city that covers a whole planet, or both together.',
    },
    uCityMusic: {
      ...pct(0, 0, 1), label: 'Grow with music',
      help: 'Buildings slowly rise when something is heard and sink again later: the big ones at the back with the bass, the middle row with voices and melody, the slim ones in front with the hi-hats. Turn on Listen to music for it. Without music a few take turns by themselves. 0 = the city stands still.',
    },
    uCityPace: {
      ...pct(35, 0, 1), label: 'Growing speed',
      help: 'How fast the buildings rise and sink with the music. 0 takes about ten seconds, 100 about three. Needs Grow with music above 0.',
    },
    uCityPanes: {
      ...pct(50, 0, 1), label: 'Number of windows',
      help: 'Low is a few big windows, high is many small ones. Lit windows sets how many of them have the light on.',
    },
    uCityLamps: {
      ...pct(0, 0, 1), label: 'Number of lights',
      help: 'How many buildings wear lines of colored light. They shine steadily and never blink. 0 = none.',
    },
    uCityTraffic: {
      ...pct(0, 0, 1), label: 'Flying traffic',
      help: 'How many little lights glide between the towers, in lanes, like flying cars. 0 = none.',
    },
    uCityTowers: {
      ...pct(0, 0, 1), label: 'Tower lights',
      help: 'A slow red light on top of the tallest buildings. 0 = none.',
    },
  },
  vertex: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragment: /* glsl */ `
    uniform float uTime;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uSkylineHeight;
    uniform float uSkylineWidth;
    uniform float uSkylineLevel;
    uniform float uSkylineWindows;
    uniform float uSkylineTint;
    uniform float uSkylineHaze;
    uniform float uCityTowers;
    uniform float uCityStyle;
    uniform float uCityMusic;
    uniform float uCityPanes;
    uniform float uCityLamps;
    uniform float uCityTraffic;
    uniform float uCityRise[${CITY_PLOTS}];
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    ${OWN_SKY_GLSL}
    float noise1(float x) {
      float i = floor(x), f = fract(x);
      return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f));
    }

    // The towers. q: from the middle of the building's foot, 1 is the width of its plot; H: how high it is.
    // Returns how far inside the building a spot is, less than 0 outside.
    float tower(float kind, vec2 q, float H, float r) {
      float h = q.y / H, ax = abs(q.x);
      float mast = min((1.0 - h) * 0.12, 0.016) - ax;
      if (kind < 0.5) { // a needle that steps back, left and right in turns
        float s = floor(max(h, 0.0) * 6.25 + step(0.0, q.x) * 0.5) / 5.0;
        return max(max(0.38 * (1.0 - s), 0.045) - ax - step(0.8, h), (1.0 - h) * 0.2 - ax - step(h, 0.7));
      }
      if (kind < 1.5) { // a sail with its mast
        float x = q.x + 0.22;
        float t = clamp(h / 0.88, 0.0, 1.0);
        return max(min(x, 0.46 * sqrt(1.0 - t * t) - x), min((1.0 - h) * 0.12, 0.014) - abs(x));
      }
      if (kind < 2.5) return min(0.19 - abs(q.x - 0.09 * sin(h * 4.5 + r * 6.3)), 0.96 * H - q.y); // twisted
      if (kind < 3.5) // a slanted roof with a needle on its high side
        return max(min(0.21 - ax, (0.82 * H + q.x * 1.3 - q.y) * 0.6), min((1.0 - h) * 0.12, 0.014) - abs(q.x - 0.17));
      if (kind < 4.5) { // a giant picture frame
        float roof = 0.72 * H;
        return min(min(0.36 - ax, roof - q.y), -min(0.24 - ax, min(roof - 0.12 - q.y, q.y - 0.1 * H)));
      }
      if (kind < 5.5) { // terraces with spires
        float w = h < 0.34 ? 0.46 : h < 0.52 ? 0.35 : h < 0.66 ? 0.23 : h < 0.76 ? 0.11 : -1.0;
        return max(max(w - ax, mast), min((0.68 - h) * 0.12, 0.012) - abs(ax - 0.29));
      }
      if (kind < 6.5) { // discs on a stem
        float stem = min(0.075 + 0.16 * exp(-max(h, 0.0) * 8.0) - ax, 0.84 * H - q.y);
        float disc = (1.0 - length((q - vec2(0.0, 0.8 * H)) / vec2(0.44, 0.11))) * 0.11;
        float low = (1.0 - length((q - vec2(0.0, 0.58 * H)) / vec2(0.27, 0.07))) * 0.07;
        return max(max(stem, mast), max(disc, low));
      }
      if (kind < 7.5) { // two blades with a bridge
        float high = q.x > 0.0 ? 1.0 : 0.8;
        return max(0.15 * sqrt(clamp(1.0 - h / high, 0.0, 1.0)) - abs(ax - 0.2) - step(high, h), min(0.2 - ax, 0.035 - abs(q.y - 0.46 * H)));
      }
      if (kind < 8.5) { // a bullet with rings
        float t = clamp((h - 0.62) / 0.3, 0.0, 1.0);
        float ring = 0.022 - min(abs(q.y - 0.4 * H), abs(q.y - 0.58 * H));
        return max(max(0.24 * sqrt(1.0 - t * t) - ax - step(0.92, h), mast), min(ring, 0.31 - ax));
      }
      // A goblet: wider at the top.
      return max(min(0.13 + 0.27 * smoothstep(0.3, 0.86, h) - ax, 0.88 * H - q.y), max(mast, min((0.97 - h) * 0.12, 0.012) - abs(ax - 0.14)));
    }

    // Two lanes of small lights that glide past behind a row of buildings.
    vec3 traffic(vec2 p, float up, float fi, float T) {
      vec3 light = vec3(0.0);
      for (int k = 0; k < 2; k++) {
        float lane = fi * 2.0 + float(k);
        float way = k == 0 ? 1.0 : -1.0;
        float size = 0.6 + 0.25 * fi;
        float high = uSkylineHeight * (0.62 - 0.17 * fi - 0.09 * float(k)) + 0.012 * sin(p.x * 2.3 + lane * 2.0);
        if (abs(up - high) > 0.03) continue;
        float along = p.x * 17.0 / size + way * T * (0.10 + 0.03 * hash1(lane + 5.0)) + lane * 13.7;
        float car = floor(along);
        float who = hash1(car * 1.31 + lane * 17.0);
        vec2 d = vec2((fract(along) - 0.3 - 0.4 * hash1(who * 91.0)) * size / 17.0, up - high - 0.008 * (hash1(who * 57.0) - 0.5));
        float there = smoothstep(who, who + 0.04, uCityTraffic * 1.04);
        float dot2 = dot(d * vec2(0.45, 1.0), d * vec2(0.45, 1.0));
        light += there * (k == 0 ? vec3(1.0, 0.86, 0.62) : vec3(1.0, 0.36, 0.26))
          * (0.75 * exp(-dot2 * 420000.0 / (size * size)) + 0.16 * exp(-dot2 * 38000.0 / (size * size)));
      }
      return light;
    }

    void main() {
      float T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / clamp(uZoom, 0.3, 6.0) - vec2(uPanX, uPanY) * 0.05;
      float px = 0.75 * fwidth(p.y);
      float up = p.y - uSkylineLevel;
      vec3 air = namedPalette(0.1 + 0.1 * uColorPhase, uPalette);
      air = mix(vec3(dot(air, vec3(0.299, 0.587, 0.114))) * vec3(0.95, 0.95, 1.1), air, uSkylineTint);
      vec3 col = air * exp(-max(up, 0.0) * 5.5) * 0.4 * uSkylineHaze;
      float a = 0.0;
      bool future = uCityStyle > 0.5;
      float panes = exp2((uCityPanes - 0.5) * 2.6);
      if (future) {
        // Under the street the city goes on downwards, into its own glow.
        a = smoothstep(px, -px, up);
        col *= mix(1.0, 0.35 + 0.65 * exp(min(up, 0.0) * 6.0), a);
        if (uOwnSky > 0.001) col += skyLow() * uOwnSky * a * exp(min(up, 0.0) * 7.0);
      }
      vec2 step1 = fwidth(vec2(p.x, up));
      // From the front row to the back, so it can stop where nothing of the rows behind is left to see.
      vec3 rows = vec3(0.0);
      float left = 1.0;
      for (int n = 0; n < 4; n++) {
        int i = 2 - n;
        if (i < 0 && !future) break; // the city of the future has one row more, far away
        float fi = float(i);
        float grid = uSkylineWidth * (1.0 - fi * 0.17);
        float gx = p.x / grid + fi * 0.37;
        float id = floor(gx) + fi * 71.0 + uLifeKind * 3.0;
        float x = fract(gx);
        float at = (floor(gx) + 0.5 - fi * 0.37) * grid;
        float middle = exp(-at * at * 1.6);
        float tall = uSkylineHeight * (0.2 + pow(hash1(id), 2.0) * (0.35 + 0.65 * middle)) * (1.15 - fi * 0.33);
        if (future) tall = uSkylineHeight * (0.36 + 0.95 * pow(hash1(id), 1.6) * (0.35 + 0.65 * middle)) * (1.12 - max(fi, 0.0) * 0.31);
        tall *= mix(0.08, 1.0, lifePart(hash1(id + 21.0), hash1(id + 25.0))); // life cycle: built one by one
        // Grow with music: the whole building comes up out of the ground, windows and all.
        float y = up;
        float risen = 0.0;
        if (i < 0) tall *= 1.0 - 0.42 * uCityMusic; // the far row stands still, so it stays below the ones that rise
        if (uCityMusic > 0.001 && i >= 0) {
          float mine = step(0.12, hash1(id + 51.0)); // a few always stand
          risen = mine * uCityRise[i * ${PLOTS_EACH} + int(hash1(id + 50.0) * ${PLOTS_EACH - 0.01})];
          y += tall * uCityMusic * (mine - risen);
        }

        float body = tall, middleX = 0.5, inside = 1.0;
        float cover;
        vec3 ink = air * mix(0.11, 0.014, fi * 0.5) + vec3(0.004, 0.005, 0.01);
        if (uOwnSky > 0.001) ink += skyLow() * uOwnSky * mix(0.34, 0.035, fi * 0.5) * (0.75 + 0.25 * hash1(id + 15.0)); // the far houses fade into the light of their own sky
        if (future) {
          float r = hash1(id + 9.0);
          float kind = uCityStyle < 1.5 ? floor(r * 4.99) : uCityStyle < 2.5 ? 5.0 + floor(r * 4.99) : floor(r * 9.99);
          if (kind > 3.5 && kind < 4.5 && hash1(id + 19.0) > 0.3) kind = 0.0; // one frame is a landmark, many are a fence
          float flip = hash1(id + 4.0) < 0.5 ? 1.0 : -1.0;
          vec2 q = vec2((x - 0.5) * flip, y / grid);
          float H = max(tall / grid, 0.01);
          inside = min(tower(kind, q, H, r), H - q.y);
          float edge = 0.75 * px / grid;
          cover = smoothstep(-edge, edge, inside);
          if (kind > 0.5 && kind < 1.5) middleX = 0.5 - 0.22 * flip;
          if (kind > 2.5 && kind < 3.5) middleX = 0.5 + 0.17 * flip;
          if (kind > 3.5 && kind < 4.5) body = tall * 0.72;
          // Round walls: one side has the light. The foot stands in the glow of the streets.
          float h = clamp(q.y / H, 0.0, 1.0);
          ink *= 0.55 + 0.5 * smoothstep(-0.32, 0.36, q.x * flip) + 0.2 * h;
          ink += air * (0.05 + 0.22 * uSkylineHaze) * exp(-max(up, 0.0) * 9.0) * (0.9 - 0.3 * fi) * 0.35;
          if (kind > 1.5 && kind < 2.5) ink *= 0.9 + 0.18 * smoothstep(-0.6, 0.6, sin((q.x * 2.2 + q.y * 1.6) * 9.0)); // the twist
        } else {
          // Some buildings step back near the top.
          float narrow = 0.16 + 0.16 * hash1(id + 4.0);
          body = hash1(id + 9.0) < 0.55 || (x > narrow && x < 1.0 - narrow) ? tall : tall * 0.78;
          cover = smoothstep(px, -px, y - body);
        }

        if (cover > 0.001) {
          // Windows go on and off one by one, so slowly that nothing blinks.
          vec2 w = vec2(x * floor((4.0 + 3.0 * hash1(id + 2.0)) * panes), y * 80.0 * panes);
          vec2 soft = step1 * vec2(5.0 / grid, 80.0) * panes;
          if (future) {
            // The same size on every building of a row, and on some of them long ones, like whole floors that are lit.
            float wide = hash1(id + 33.0) < 0.35 ? 0.3 : 1.0;
            vec2 small = vec2(105.0 * wide, 88.0) * panes * (1.18 - 0.16 * fi);
            w = vec2((x - 0.5) * grid, y) * small;
            soft = step1.y * small;
          }
          vec2 cell = floor(w);
          vec2 pane = abs(fract(w) - 0.5);
          float who = hash1(dot(cell, vec2(12.99, 78.23)) + id);
          float lamp = smoothstep(0.0, 0.12, uSkylineWindows * 0.62 - 0.12 - noise1(who * 400.0 + T * 0.03) * 0.75 * (0.4 + who));
          float window = lamp * smoothstep(0.24 + soft.x, 0.24 - soft.x, pane.x) * smoothstep(0.2 + soft.y, 0.2 - soft.y, pane.y);
          vec3 bulb = mix(vec3(1.0, 0.72, 0.4), vec3(0.65, 0.8, 1.0), step(0.85, hash1(who * 9.0))) * (0.16 + 0.1 * fi);
          if (future) {
            window *= smoothstep(0.012, 0.035, inside);
            bulb = mix(vec3(1.0, 0.76, 0.46), vec3(0.62, 0.84, 1.0), step(0.6, hash1(id + 61.0) * 0.6 + hash1(who * 9.0) * 0.4)) * (0.3 + 0.13 * fi) * (0.55 + 0.45 * hash1(who * 31.0));
          } else {
            window *= step(y, tall * 0.78 - 0.012);
          }
          ink += window * bulb;

          if (uCityLamps > 0.001) {
            // Lines of light: along the outline, or straight up the middle.
            float h = clamp(y / max(tall, 0.01), 0.0, 1.0);
            float on = smoothstep(0.0, 0.05, uCityLamps * 1.05 - hash1(id + 40.0));
            float way = future ? inside * grid : min(min(x, 1.0 - x) * grid, body - y);
            float thin = max(0.0016, px);
            if (hash1(id + 43.0) < 0.4) way = abs(x - middleX) * grid;
            float line = exp(-way * way / (thin * thin)) + 0.22 * exp(-max(way, 0.0) * 130.0);
            vec3 tint = mix(namedPalette(hash1(id + 47.0), uPalette), vec3(0.8, 0.92, 1.0), 0.25);
            ink += on * tint * line * smoothstep(0.0, 0.75, h) * (0.5 + 0.14 * fi);
          }
        }
        vec3 shine = vec3(0.0); // in front of this row
        if (uCityTowers > 0.001 && i < 2) {
          vec2 d = vec2((x - middleX) * grid, y - body - 0.004);
          float beat = 0.5 + 0.5 * sin(T * 0.9 + hash1(id) * 6.28);
          float high = smoothstep(0.55, 0.7, hash1(id));
          shine += vec3(1.0, 0.12, 0.08) * high * uCityTowers * beat * (exp(-dot(d, d) * 90000.0) + 0.25 * exp(-length(d) * 90.0));
        }
        if (uCityTraffic > 0.001 && i >= 0) shine += traffic(p, up, fi, T);
        rows += left * (shine + ink * cover);
        left *= 1.0 - cover;
        if (left < 0.002) break;
      }
      col = rows + col * left;
      a = 1.0 - (1.0 - a) * left;
      if (uOwnSky > 0.001) {
        if (a < 0.998) col += ownSky(p, uSkylineLevel, T) * (1.0 - a) * uOwnSky;
        a = max(a, uOwnSky);
      }
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, a);
    }
  `,
};
