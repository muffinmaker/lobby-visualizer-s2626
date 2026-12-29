import { KEEP_COLOR, PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { choice, pct, roundShapes, toggle } from '../../uniformSpecs.js';
import { POINT_SHAPE_OPTIONS } from '../../shapeOptions.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

export default {
  id: 'starspin',
  label: 'Star Spin',
  points: true,
  uniforms: {
    uRoundShapes: roundShapes(),
    uPointShape: {
      ...choice(4, 'Point shape', [...Object.keys(POINT_SHAPE_OPTIONS), 'Splash']),
      help: 'The shape every star is drawn as. Splash is a drop with five dashes flying off it.',
    },
    uStarspinTwinkle: {
      ...pct(0, 0, 1), label: 'Twinkle',
      help: 'Makes each star flicker brighter and dimmer on its own, like real stars. 0 = steady.',
    },
    uStarspinRainbow: {
      ...pct(0, 0, 1), label: 'Rainbow',
      help: 'Paints the stars in every color of the rainbow, cycling over time, instead of the chosen colors. 0 = off.',
    },
    uStarspinBurst: {
      ...pct(0, 0, 1), label: 'Burst',
      help: 'Every few seconds the whole pattern bursts outward and then pulls back in. 0 = off.',
    },
    uStarspinSpiral: {
      ...pct(0, 0, 1), label: 'Spiral twist',
      help: 'Twists the pattern into a spiral: stars further out get turned more. 0 = off.',
    },
    uStarspinDepth: {
      ...pct(0, 0, 1), label: 'Size by distance',
      help: 'Stars near the middle shrink and stars near the edge grow, for a sense of depth. 0 = all the same size.',
    },
    uStarspinHalo: {
      ...pct(0, 0, 1), label: 'Glow halo',
      help: 'Adds a soft glowing halo around every star. 0 = no halo.',
    },
    uStarspinHollow: {
      ...toggle(0), label: 'Hollow shapes',
      help: 'Draws only the outline of each star or shape instead of filling it in.',
    },
  },
  vertex: /* glsl */ `
    uniform float uPixelScale;
    uniform float uTime;
    uniform float uScale;
    uniform float uOrbitCount;
    uniform float uTwist;
    uniform float uPulse;
    uniform float uPointSize;
    uniform float uPointRotation;
    uniform float uSpin;
    uniform float uWobble;
    uniform float uNoise;
    uniform float uArms;
    uniform float uMotion;
    uniform float uAspect;
    uniform float uRoundShapes;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uPalette;
    uniform float uHueShift;
    uniform float uColorSpeed;
    uniform float uColorSpread;
    uniform float uObjectScale;
    uniform float uStarspinTwinkle;
    uniform float uStarspinRainbow;
    uniform float uStarspinBurst;
    uniform float uStarspinSpiral;
    uniform float uStarspinDepth;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    attribute float aIndex;
    attribute float aPhase;
    varying vec3 vColor;
    varying float vPenAngle;

    void main() {
      float orbit = aIndex;
      float orbitCount = max(uOrbitCount, 1.0);
      float part = lifePart(orbit < 0.5 ? 0.0 : fract(orbit * 0.618034), orbit < 0.5 ? 1.0 : fract(orbit * 0.754877 + 0.3)); // life cycle: the pens join in one by one
      if (orbit >= orbitCount || part <= 0.0) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
        return;
      }
      // The stars start in one clump and spread as time goes by: begin where they are spread already.
      float t = uTime + 40.0 + aPhase * 0.2;
      float lane = (orbit + 0.5) / orbitCount;
      float motion = floor(uMotion + 0.5);
      float arms = max(uArms, 3.0);
      float spin = 0.35 + uSpin;
      float R = uScale * (0.35 + 0.5 * lane) * clamp(uPointSize, 0.2, 3.2);
      float a = t * (1.1 + lane * 0.4) * spin + uLifeKind * (1.7 + orbit * 0.381);
      float b = t * (1.6 + uTwist * 0.35) + orbit * (1.0 + uLifeKind * 0.618);
      vec2 pos;
      if (motion < 0.5) {
        float r = R * (0.28 + 0.08 * lane);
        pos = vec2(R * cos(a) + r * cos(-b * 2.0), R * sin(a) + r * sin(-b * 2.0));
      } else if (motion < 1.5) {
        float petal = 0.62 + 0.38 * cos(a * arms);
        pos = vec2(cos(a), sin(a)) * R * petal;
      } else if (motion < 2.5) {
        pos = vec2(sin(a * 2.0), sin(b * 3.0)) * R;
      } else if (motion < 3.5) {
        pos = vec2(sin(a), sin(a) * cos(a)) * R;
      } else if (motion < 4.5) {
        float turn = a * (1.2 + uTwist * 0.15);
        float rad = R * (0.25 + fract(lane + t * 0.04) * 0.75);
        pos = vec2(cos(turn), sin(turn)) * rad;
      } else {
        float rose = cos(arms * a);
        pos = vec2(cos(a), sin(a)) * R * rose;
      }
      pos += vec2(cos(b), sin(b * 0.7)) * uWobble * 0.35 * R;
      float n = sin(orbit * 12.9898 + t * 3.1) * sin(orbit * 78.233 + a * 2.0);
      pos += vec2(n, sin(n * 6.2 + t)) * uNoise * 0.22 * R;
      pos *= 1.0 + uPulse * 0.12 * sin(t * 1.6 + orbit);
      if (uStarspinSpiral > 0.001) {
        float sa = length(pos) / max(uScale, 0.05) * uStarspinSpiral * 5.0;
        float sc = cos(sa), ss = sin(sa);
        pos = mat2(sc, ss, -ss, sc) * pos;
      }
      if (uStarspinBurst > 0.001) {
        float beat = pow(0.5 + 0.5 * sin(uTime * 1.4), 3.0);
        pos *= 1.0 + uStarspinBurst * beat * (0.9 + 0.5 * fract(orbit * 0.618));
      }
      float distFrac = length(pos) / max(uScale * 0.85 * clamp(uPointSize, 0.2, 3.2), 0.02);
      pos *= mix(0.12, 1.0, part);
      pos.x /= mix(max(uAspect, 0.75), 1.0, uRoundShapes);
      pos *= mix(1.0, clamp(uAspect * 1.1, 0.5, 1.0), uRoundShapes); // phones held upright: fit the width
      pos /= clamp(pow(max(abs(uZoom), 0.02), 0.65) * 0.25, 0.03, 4.0);
      pos -= vec2(uPanX, uPanY);
      float hue = colorLook(lane, pos, t * uColorSpeed, lane * 1.4 * uColorSpread / 1.11 + t * uColorSpeed * 0.4 + uHueShift); // 1.11 is the normal spread
      vColor = namedPalette(hue, uPalette);
      if (uStarspinRainbow > 0.001) {
        float rh = lane * 1.5 + uTime * 0.25;
        vec3 rain = clamp(abs(fract(rh + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
        vColor = mix(vColor, rain, uStarspinRainbow);
      }
      if (uStarspinTwinkle > 0.001) {
        float tw = 0.5 + 0.5 * sin(uTime * (5.0 + fract(orbit * 0.7548) * 6.0) + orbit * 3.71);
        tw = pow(tw, 3.0);
        vColor *= mix(1.0, 0.15 + 1.6 * tw, uStarspinTwinkle);
      }
      vPenAngle = a + uPointRotation;
      vec4 mv = modelViewMatrix * vec4(pos, 0.0, 1.0);
      gl_Position = projectionMatrix * mv;
      float sizeMul = 1.0;
      if (uStarspinDepth > 0.001) sizeMul = mix(1.0, 0.25 + 1.75 * clamp(distFrac, 0.0, 1.4), uStarspinDepth);
      gl_PointSize = clamp(36.0 * max(uObjectScale, 0.05) * (0.8 + lane * 0.3) * sizeMul * mix(0.5, 1.0, part), 8.0, 420.0) * uPixelScale;
    }
  `,
  fragment: /* glsl */ `
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uPointShape;
    uniform float uTransparency;
    uniform float uStarspinHalo;
    uniform float uStarspinHollow;
    varying vec3 vColor;
    varying float vPenAngle;

    float sdStar(vec2 p, float r) {
      // Five points: every 72 degrees the same half point, mirrored.
      const float an = 0.6283185;
      const vec2 acs = vec2(0.8090170, 0.5877853);
      const vec2 ecs = vec2(0.5, 0.8660254);
      float bn = mod(atan(p.x, p.y), 2.0 * an) - an;
      p = length(p) * vec2(cos(bn), abs(sin(bn)));
      p -= r * acs;
      p += ecs * clamp(-dot(p, ecs), 0.0, r * acs.y / ecs.y);
      return length(p) * sign(p.x);
    }

    float shapeD(vec2 uv, float id) {
      if (id > 9.5) { // Splash
        float bn = mod(atan(uv.y, uv.x), 1.256636) - 0.628318;
        vec2 q = length(uv) * vec2(cos(bn), abs(sin(bn)));
        return length(q - vec2(0.28, 0.0)) * sign(q.x - 0.12);
      }
      float d = id > 3.5 && id < 4.5 ? sdStar(uv, 0.46) : length(uv) - 0.32;
      if (id > 0.5 && id < 1.5) d = max(abs(uv.x), abs(uv.y)) - 0.28;
      else if (id > 1.5 && id < 2.5) d = max(abs(uv.x) * 0.866 + uv.y * 0.5, -uv.y) - 0.19;
      else if (id > 2.5 && id < 3.5) d = (abs(uv.x) * 1.45 + abs(uv.y) - 0.42) * 0.57;
      else if (id > 4.5 && id < 5.5) d = max(abs(uv.x) * 0.866 + abs(uv.y) * 0.5, abs(uv.y)) - 0.3;
      else if (id > 5.5 && id < 6.5) d = abs(length(uv) - 0.26) - 0.07;
      else if (id > 6.5 && id < 7.5) d = min(max(abs(uv.x) - 0.36, abs(uv.y) - 0.1), max(abs(uv.x) - 0.1, abs(uv.y) - 0.36));
      else if (id > 7.5 && id < 8.5) d = max(abs(uv.y + abs(uv.x) * 0.8 - 0.12) - 0.12, abs(uv.x) - 0.34) * 0.8;
      else if (id > 8.5) d = (length(vec2(abs(uv.x) + 0.2, uv.y)) - 0.42);
      return d;
    }

    ${KEEP_COLOR}
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float c = cos(vPenAngle);
      float s = sin(vPenAngle);
      uv = mat2(c, -s, s, c) * uv;
      float id = floor(uPointShape + 0.5);
      float d = shapeD(uv, id);
      float stamp = 1.0 - smoothstep(0.0, 0.04, d);
      // Hollow: cut a smaller copy of the shape out of the middle, leaving the rim.
      if (uStarspinHollow > 0.5) stamp *= smoothstep(0.0, 0.04, shapeD(uv * 1.45, id));
      float halo = 0.0;
      if (uStarspinHalo > 0.001) {
        halo = exp(-max(d, 0.0) * 14.0) * smoothstep(0.5, 0.3, length(uv)) * uStarspinHalo * 0.7;
        stamp = max(stamp, halo);
      }
      if (stamp < 0.02) discard;
      vec3 col = vColor;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      col += vColor * stamp * uBloom * 0.3;
      gl_FragColor = vec4(keepColor(col), clamp(stamp * uTransparency, 0.0, 1.0));
    }
  `,
};
