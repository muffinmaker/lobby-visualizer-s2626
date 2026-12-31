import { BACKGROUND_UNIFORMS, CAMERA_UNIFORMS, DEPTH_UNIFORMS, FILTER_UNIFORMS, GLOBAL_UNIFORMS, MIRROR_UNIFORMS, POST_UNIFORMS, SHADER_UNIFORM_TEMPLATES } from '../uniformSpecs.js';
import { center, choice, pct, roundShapes, tagModeExtras, toggle } from '../uniformSpecs.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../paletteGlsl.js';
import { TAPS_GLSL } from '../taps.js';
import { LIFE_GLSL, PLANTS_GLSL } from '../lifeCycle.js';
import { FLAT_VERTEX, LOOK_UNIFORMS, STAR_GLSL } from './common.js';

export const SHADERS = {
  spocks: {
    label: 'Spirograph',
    uniforms: {
      ...SHADER_UNIFORM_TEMPLATES.spocks,
      uSpocksGlow: { ...pct(0, 0, 1), label: 'Soft glow', help: 'Adds a soft halo around every line. 0 = crisp lines only.' },
      uSpocksFill: { ...pct(0, 0, 1), label: 'Fill shapes', help: 'Fills the inside of each stamped shape with see-through color. 0 = outlines only.' },
      uSpocksWobble: { ...pct(0, 0, 1), label: 'Wobble', help: 'Makes each layer drift and sway on its own, like a hand-drawn spirograph. 0 = steady.' },
      uSpocksBreath: { ...pct(0, 0, 1), label: 'Breathing', help: 'Slowly grows and shrinks the whole drawing. 0 = no breathing.' },
      uSpocksRainbow: { ...pct(0, 0, 1), label: 'Rainbow layers', help: 'Spreads more colors across the layers, so each ring gets its own hue. 0 = normal colors.' },
      uSpocksSparkle: { ...pct(0, 0, 1), label: 'Sparkle', help: 'Little twinkling lights that run along the lines. 0 = no sparkles.' },
      uSpocksFade: { ...pct(0, 0, 1), label: 'Fade outer layers', help: 'Dims the later, outer layers so the first ones stand out. 0 = all layers equally bright.' },
    },
    vertex: FLAT_VERTEX,
    fragment: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uScale;
      uniform float uBrightness;
      uniform float uSaturation;
      uniform float uBloom;
      uniform float uUp;
      uniform float uDown;
      uniform float uScaleY;
      uniform float uScaleZ;
      uniform float uWidth;
      uniform float uHeight;
      uniform float uStampShape;
      uniform float uPolygonSides;
      uniform float uRotate;
      uniform float uMyTime;
      uniform float uZoom;
      uniform float uPanX;
      uniform float uPanY;
      uniform float uRed;
      uniform float uGreen;
      uniform float uBlue;
      uniform float uLineWidth;
      uniform float uIterations;
      uniform float uWidthRand;
      uniform float uHeightRand;
      uniform float uDepthPulse;
      uniform float uColorSpeed;
      uniform float uObjectScale;
      uniform vec2 uResolution;
      uniform float uAspect;
      uniform float uSpocksGlow;
      uniform float uSpocksFill;
      uniform float uSpocksWobble;
      uniform float uSpocksBreath;
      uniform float uSpocksRainbow;
      uniform float uSpocksSparkle;
      uniform float uSpocksFade;

      varying vec2 vUv;

      mat2 rot(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, -s, s, c);
      }

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float sdBox(vec2 p, vec2 halfSize) {
        vec2 q = abs(p) - halfSize;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      }

      float sdCircle(vec2 p, float r) {
        return length(p) - r;
      }

      float sdEquilateralTriangle(vec2 p, float r) {
        const float k = 1.732050808;
        p.x = abs(p.x) - r;
        p.y = p.y + r / k;
        if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
        p.x -= clamp(p.x, -2.0 * r, 0.0);
        return -length(p) * sign(p.y);
      }

      float sdHexagon(vec2 p, float r) {
        const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
        p = abs(p);
        p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
        p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
        return length(p) * sign(p.y);
      }

      ${STAR_GLSL}

      float sdPolygon(vec2 p, float r, float n) {
        float sides = max(n, 3.0);
        float an = 6.2831853 / sides;
        vec2 q = vec2(cos(an * 0.5), sin(an * 0.5));
        float bn = mod(atan(p.y, p.x), an) - an * 0.5;
        return cos(bn) * length(p) - q.x * r;
      }

      float shapeDistance(vec2 p, float shapeId, vec2 halfSize, float sides) {
        float r = max(min(halfSize.x, halfSize.y), 0.015);
        float rMax = max(max(halfSize.x, halfSize.y), 0.015);
        shapeId = floor(shapeId + 0.5);
        if (shapeId < 0.5) return sdBox(p, halfSize);
        if (shapeId < 1.5) return sdPolygon(p, r, sides);
        if (shapeId < 2.5) return sdCircle(p, r);
        if (shapeId < 3.5) return sdEquilateralTriangle(p, r * 1.15);
        if (shapeId < 4.5) return sdBox(p, vec2(r));
        if (shapeId < 5.5) return sdHexagon(p, r);
        if (shapeId < 6.5) return sdStar(p, r * 1.45);
        if (shapeId < 7.5) return sdBox(rot(0.785398) * p, vec2(r * 0.85));
        vec2 q = abs(p);
        return min(
          sdBox(q - vec2(rMax * 0.55, 0.0), vec2(rMax * 0.18, rMax * 0.85)),
          sdBox(q - vec2(0.0, rMax * 0.55), vec2(rMax * 0.85, rMax * 0.18))
        );
      }

      // Two circles around the middle of a shape: its outline lies between them.
      vec2 shapeRing(float shapeId, vec2 halfSize, float sides) {
        float r = max(min(halfSize.x, halfSize.y), 0.015);
        float rMax = max(max(halfSize.x, halfSize.y), 0.015);
        shapeId = floor(shapeId + 0.5);
        if (shapeId < 0.5) return vec2(min(halfSize.x, halfSize.y), length(halfSize));
        if (shapeId < 1.5) return vec2(r * cos(3.1415927 / max(sides, 3.0)), r);
        if (shapeId < 2.5) return vec2(r);
        if (shapeId < 3.5) return vec2(r * 0.66, r * 1.33);
        if (shapeId < 4.5) return vec2(r, r * 1.4143);
        if (shapeId < 5.5) return vec2(r, r * 1.155);
        if (shapeId < 6.5) return vec2(r * 0.6, r * 1.45);
        if (shapeId < 7.5) return vec2(r * 0.85, r * 1.2022);
        return vec2(rMax * 0.36, rMax * 1.1211);
      }

      float stampOutline(vec2 p, float shapeId, vec2 halfSize, float sides, float lw) {
        float d = abs(shapeDistance(p, shapeId, halfSize, sides));
        return 1.0 - smoothstep(lw * 0.35, lw * 0.35 + lw, d);
      }

      uniform float uPalette;
      ${PALETTE_UNIFORMS}
      ${PALETTE_FN}
      ${LIFE_GLSL}
      vec3 neonPalette(float hue) {
        return namedPalette(hue, uPalette);
      }

      vec3 applyTint(vec3 col) {
        vec3 tint = vec3(uRed, uGreen, uBlue);
        float tintAmt = max(tint.r, max(tint.g, tint.b));
        if (tintAmt < 0.01) return col;
        return col * mix(vec3(1.0), tint / tintAmt, 0.35);
      }

      void main() {
        float t = uTime;
        vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0) * uScale;
        uv -= vec2(uPanX, uPanY) * max(uScale, 0.2);
        uv *= exp(uZoom * 0.08);
        if (uSpocksBreath > 0.001) {
          uv /= 1.0 + sin(t * 0.8) * uSpocksBreath * 0.3;
        }

        float minRes = min(uResolution.x, uResolution.y);
        float lw = max(uLineWidth / minRes, 0.0015);

        float w = uWidth;
        float h = uHeight;
        if (uWidthRand > 0.5) {
          w *= mix(0.55, 1.45, noise(vec2(t * 0.03, 17.0)));
        }
        if (uHeightRand > 0.5) {
          h *= mix(0.55, 1.45, noise(vec2(t * 0.03, 42.0)));
        }

        // Match J04: cumulative ofScale(mytime*z, mytime*y) per iteration.
        vec2 sx = max(abs(vec2(uMyTime * uScaleZ, uMyTime * uScaleY)), vec2(1e-4));

        // ofRotateDeg(time * rotate) — rotate is in degrees per second per layer.
        float ang = radians(t * uRotate);
        vec2 offset = vec2(uUp, uDown) * uScale;
        vec2 halfSize = vec2(w, h) * 0.5 * max(uObjectScale, 0.05);

        // Each layer is the one before, scaled and turned once more: worked out step by step, because
        // powers, sines and cosines for up to 220 layers in every pixel are slow.
        vec2 step1 = vec2(cos(ang), sin(ang));
        vec2 shrink1 = 1.0 / sx;

        // Which layers can reach this pixel at all? Every outline lies between two circles around the
        // middle of its shape, so the size of the layers says which ones to work out. This leaves out
        // most of the work, and nothing that shows.
        float wobble = uSpocksWobble > 0.001 ? uSpocksWobble * 0.17 * max(uScale, 0.2) : 0.0;
        float reach = lw * 1.4;
        if (uSpocksGlow > 0.001) reach = max(reach, (lw * 3.0 + 0.04 * uSpocksGlow) * log(max(uSpocksGlow * 900.0, 2.0)));
        vec2 ring = shapeRing(uStampShape, halfSize, uPolygonSides);
        ring = vec2(uSpocksFill > 0.001 ? 0.0 : max(ring.x - reach, 0.0), ring.y + reach * 2.0);
        float aside = length(offset) + wobble;
        float nearest = max(max(ring.x - aside, aside - 2.0 * wobble - ring.y), 0.0);
        float farthest = ring.y + aside;
        ring *= ring;
        float away = max(length(uv), 1e-6);
        float first = 0.0;
        float last = uIterations - 1.0;
        float big = log(max(sx.x, sx.y));
        float small = log(min(sx.x, sx.y));
        float k = log(away / farthest);
        if (big > 1e-6) first = max(first, k / big - 1.0);
        else if (big < -1e-6) last = min(last, k / big + 1.0);
        else if (k > 1e-3) last = -1.0;
        if (nearest > 0.0) {
          k = log(away / nearest);
          if (small > 1e-6) last = min(last, k / small + 1.0);
          else if (small < -1e-6) first = max(first, k / small - 1.0);
          else if (k < -1e-3) last = -1.0;
        }
        first = min(floor(first), 220.0);
        vec2 turn = vec2(cos(ang * first), sin(ang * first));
        vec2 shrink = pow(shrink1, vec2(first));

        float edge = 0.0;
        vec3 accCol = vec3(0.0);
        float accW = 0.0;
        float radial = clamp(length(uv) / max(uScale * 0.9, 0.15), 0.0, 1.35);
        float iterDenom = max(uIterations - 1.0, 1.0);

        for (float i = first; i < 220.0; i++) {
          if (i > last) break;

          vec2 local = uv * shrink;
          local = vec2(turn.x * local.x - turn.y * local.y, turn.y * local.x + turn.x * local.y) - offset;
          vec2 scalePow = shrink;
          shrink *= shrink1;
          turn = vec2(turn.x * step1.x - turn.y * step1.y, turn.y * step1.x + turn.x * step1.y);
          if (uSpocksWobble > 0.001) {
            local += vec2(sin(t * 1.3 + i * 0.47), cos(t * 1.07 + i * 0.39)) * uSpocksWobble * 0.12 * max(uScale, 0.2);
          }
          float middle = dot(local, local);
          if (middle < ring.x || middle > ring.y) continue;

          float layerEdge;
          if (uSpocksGlow > 0.001 || uSpocksFill > 0.001) {
            float sd = shapeDistance(local, uStampShape, halfSize, uPolygonSides);
            float ad = abs(sd);
            layerEdge = 1.0 - smoothstep(lw * 0.35, lw * 0.35 + lw, ad);
            if (uSpocksGlow > 0.001) layerEdge = max(layerEdge, exp(-ad / (lw * 3.0 + 0.04 * uSpocksGlow)) * uSpocksGlow * 0.75);
            if (uSpocksFill > 0.001) layerEdge = max(layerEdge, smoothstep(lw, -lw, sd) * uSpocksFill * 0.35);
          } else {
            layerEdge = stampOutline(local, uStampShape, halfSize, uPolygonSides, lw);
          }
          float layerDepth = i / iterDenom;
          if (uSpocksFade > 0.001) { float keep = 1.0 - layerDepth * uSpocksFade * 0.95; layerEdge *= keep * keep; }
          float inward = sx.x > 1.0 ? layerDepth : 1.0 - layerDepth;
          layerEdge *= max(lifePart(inward, 1.0 - inward), 0.85 * smoothstep(0.55, 0.3, inward)); // life cycle: from the inside out, and back to its core
          if (layerEdge < 0.001) continue;

          float localRadial = clamp(length(local) / scalePow.x / max(uScale * 0.75, 0.15), 0.0, 1.35);
          float hueT = colorLook(
            layerDepth,
            local,
            t * uColorSpeed,
            layerDepth * 1.45 + radial * 0.55 + localRadial * 0.35 + t * uColorSpeed * 0.55
          );
          if (uSpocksRainbow > 0.001) hueT += i * uSpocksRainbow * 0.17;
          vec3 layerCol = applyTint(neonPalette(hueT + layerDepth * 0.8));

          accCol += layerCol * layerEdge;
          accW += layerEdge;
          edge = max(edge, layerEdge);
        }

        vec3 col = accW > 1e-5 ? (accCol / accW) * edge * uBrightness * 1.35 : vec3(0.0);
        col += accW > 1e-5 ? (accCol / accW) * edge * uBloom * 0.35 : vec3(0.0);

        if (uSpocksSparkle > 0.001 && edge > 0.05) {
          vec2 cell = floor(vUv * uResolution / 6.0);
          float seed = hash(cell);
          float twinkle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (2.0 + seed * 4.0) + seed * 40.0), 6.0);
          float lit = step(1.0 - uSpocksSparkle * 0.35, hash(cell + 7.3)) * twinkle * edge;
          col += vec3(1.0) * lit * 1.6;
          edge = max(edge, lit);
        }

        if (uDepthPulse > 0.5) {
          float percent = cos(t * 0.7) * 0.5 + 0.5;
          col = mix(col, col * 0.25, percent * 0.65);
          edge *= 1.0 - percent * 0.45;
        }

        float gray = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(gray), col, uSaturation);

        gl_FragColor = vec4(col, edge);
      }
    `,
  },


  spiro: {
    label: 'Spiro Flow',
    // Which flower the pens are at (whole part), and how far (the rest). At Speed 16 one takes about 90 seconds.
    fed: ['uSpiroStory'],
    frame(u, step) {
      // The first one starts with its heart open: a look in a show lasts only half a minute.
      u.uSpiroStory.value = u.uSpiroOpen.value > 0 ? ((u.uSpiroStory.value || 0.3) + step / 4.9) % 400 : 0;
    },
    uniforms: {
      ...SHADER_UNIFORM_TEMPLATES.spiro,
      uSpiroSpin: { ...center(50, -1, 1), label: 'Spin', help: 'Turns the whole drawing slowly. Left spins one way, right the other. Middle = no spin.' },
      uSpiroWobble: { ...pct(0, 0, 1), label: 'Wobble', help: 'Makes each pen shake and wander off its path a little. 0 = smooth paths.' },
      uSpiroSizePulse: { ...pct(0, 0, 1), label: 'Size pulse', help: 'Pens swell and shrink in turn, like a heartbeat. 0 = steady size.' },
      uSpiroColorCycle: { ...pct(0, 0, 1), label: 'Color cycle', help: 'Slowly rolls every pen through the colors of the palette. 0 = colors stay put.' },
      uSpiroSparkle: { ...pct(0, 0, 1), label: 'Sparkle', help: 'Pens flash white now and then, like glitter. 0 = no flashes.' },
      uSpiroHalo: { ...pct(0, 0, 1), label: 'Glow halo', help: 'Puts a soft glowing ring of light around every pen. 0 = no halo.' },
      uSpiroMelt: { ...pct(0, 0, 1), label: 'Melt together', help: 'Trails run into each other like drops of liquid, with smooth rounded edges. 0 = separate marks.' },
      uSpiroShine: { ...pct(0, 0, 1), label: 'Wet shine', help: 'Lights the trails so they look like glossy, wet paint with reflections. 0 = flat color.' },
      uSpiroFlow: { ...pct(0, 0, 1), label: 'Flowing trails', help: 'Trails drift and curl away like ink in water. Needs Motion trails above 0 and When trails overlap on Normal. 0 = trails stay put.' },
      uRoundShapes: roundShapes(),
      uSpiroTint: { ...pct(32, 0, 1), label: 'Tint strength', help: 'How far the Tint color pulls all other colors along. 0 is not at all, 100 leaves almost only that color.' },
      uSpiroOpen: { ...pct(0, 0, 1), label: 'Opens like a flower', help: 'All pens draw one flower together. It starts as a bud, opens ring by ring, closes again, and the next one has another number of petals: about one in a minute and a half. Looks best with 20 pens or more. 0 = every pen its own path.' },
      uSpiroHollow: { ...toggle(0), label: 'Hollow pens', help: 'On draws each pen shape as an outline only, so the trails look like lace. Off = solid pens.' },
    },
    vertex: /* glsl */ `
      uniform float uTime;
      uniform float uScale;
      uniform float uComplexity;
      uniform float uOrbitCount;
      uniform float uTwist;
      uniform float uPulse;
      uniform float uPointSize;
      uniform float uPointRotation;
      uniform float uAspect;
      uniform float uZoom;
      uniform float uPanX;
      uniform float uPanY;
      uniform float uPalette;
      uniform float uHueShift;
      uniform float uColorSpeed;
      uniform float uColorSpread;
      uniform float uTintRed;
      uniform float uTintGreen;
      uniform float uTintBlue;
      uniform float uObjectScale;
      uniform float uGravity;
      uniform float uGravityAngle;
      uniform float uMotion;
      uniform float uSpiroSpin;
      uniform float uSpiroTint;
      uniform float uRoundShapes;
      uniform float uSpiroWobble;
      uniform float uSpiroSizePulse;
      uniform float uSpiroColorCycle;
      uniform float uSpiroSparkle;
      uniform float uSpiroHalo;
      uniform float uSpiroOpen;
      uniform float uSpiroStory;
      uniform float uPixelScale; // below 1 while Auto quality draws fewer pixels
      uniform float uSpiroMelt;
      uniform vec2 uResolution;
      ${PALETTE_UNIFORMS}
      ${PALETTE_FN}
      ${LIFE_GLSL}

      attribute float aIndex;
      attribute float aPhase;

      varying vec3 vColor;
      varying float vPenAngle;
      varying float vPenAspect;

      vec3 neonPalette(float hue, float chroma, vec3 offset, float gain) {
        vec3 base = 0.5 + 0.5 * cos(6.28318 * (offset + hue * chroma));
        return pow(clamp(base, 0.0, 1.0), vec3(0.82)) * gain;
      }

      vec3 applyTint(vec3 col) {
        vec3 tint = vec3(uTintRed, uTintGreen, uTintBlue);
        float tintAmt = max(tint.r, max(tint.g, tint.b));
        if (tintAmt < 0.01) return col;
        return col * mix(vec3(1.0), tint / tintAmt, uSpiroTint);
      }

      vec3 palette(float lane, float radial, float t) {
        float p = floor(uPalette + 0.5);
        float hue = colorLook(lane, vec2(lane, radial), t * uColorSpeed, lane * 1.45 * uColorSpread / 1.136 + radial * 0.65 + t * uColorSpeed * 0.55 + uHueShift); // 1.136 is the normal spread
        vec3 col = namedPalette(hue, uPalette);
        if (p > 6.5 && p < 7.5) return applyTint(col);
        return applyTint(col);
      }

      void main() {
        float orbit = aIndex;
        float orbitCount = max(uOrbitCount, 1.0);
        float part = lifePart(orbit < 0.5 ? 0.0 : fract(orbit * 0.618034), orbit < 0.5 ? 1.0 : fract(orbit * 0.754877 + 0.3)); // life cycle: the pens join in one by one
        if (orbit >= orbitCount || part <= 0.0) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }

        float t = uTime + aPhase * 0.15;
        float lane = (orbit + 0.5) / orbitCount;

        float orbitScale = clamp(uPointSize, 0.2, 3.2);
        float complexity = clamp(uComplexity, -50.0, 20.0);
        float R = uScale * 0.5 * (0.45 + 0.55 * lane) * orbitScale;
        float r = R * max(0.04, 0.14 + 0.1 * lane + complexity * 0.004);
        float k = 1.15 + orbit * 0.28 + complexity * 0.035;
        float twist = 1.0 + uTwist * 0.45;

        float omega = 1.35 + orbit * 0.12;
        float a = t * omega;
        float b = -t * k * twist + orbit * 1.5707963 + uLifeKind * (1.3 + orbit * 0.77);
        float motion = floor(uMotion + 0.5);

        vec2 pos;
        if (motion > 0.5 && motion < 1.5) {
          pos = vec2(sin(a) * R, sin(b * 0.73) * R * 0.72);
        } else if (motion < 0.5) {
          float petals = 3.0 + mod(orbit + uLifeKind, 5.0);
          float ang = a + lane * 6.2831853;
          pos = vec2(cos(ang), sin(ang)) * (R * abs(cos(petals * ang)));
        } else if (motion < 2.5) {
          pos = vec2(R * cos(a) + 3.2 * r * cos(b), R * sin(a) + 3.2 * r * sin(b)) * 0.72; // a circle rolling along a circle
        } else if (motion < 3.5) {
          pos = vec2(sin(a), sin(a) * cos(a)) * R;
        } else if (motion < 4.5) {
          float turns = a * 1.4;
          float rad = fract(a * 0.08 + lane) * R;
          pos = vec2(cos(turns), sin(turns)) * rad;
        } else if (motion < 5.5) {
          pos = vec2(cos(a) * R, sin(a) * R * (0.35 + lane * 0.4));
        } else if (motion > 5.5) {
          pos = vec2(
            (lane - 0.5) * R * 2.2 + sin(a + lane * 8.0) * r * 3.0,
            sin(a * 1.7 + lane * 4.0) * R * 0.55
          );
        }

        float ring = mod(orbit, 3.0);
        if (uSpiroOpen > 0.001) {
          float at = fract(uSpiroStory);
          float flower = floor(uSpiroStory) + uLifeKind;
          float petals = 5.0 + mod(flower * 2.0, 5.0); // 5 7 9 6 8: changes while it is a bud
          float open = smoothstep(0.02 + 0.2 * ring, 0.32 + 0.2 * ring, at) * (1.0 - smoothstep(0.84 - 0.04 * ring, 1.0 - 0.03 * ring, at));
          float place = floor(orbit / 3.0) * 6.2831853 / max(ceil((orbitCount - ring) / 3.0), 1.0);
          float along = place + at * (ring < 0.5 || ring > 1.5 ? 18.8495559 : -18.8495559); // whole turns, so the next flower goes on from here
          float wave = cos(petals * along + ring * 3.14159265);
          float reach = (0.3 + 0.24 * ring) * mix(0.8, 1.2, orbitScale / 3.2);
          float rad = mix(0.1 + 0.03 * ring, reach * (0.72 + 0.28 * wave), open);
          float sway = uSpiroStory * 1.2566371;
          pos = mix(pos, vec2(cos(along + sway), sin(along + sway)) * rad * uScale * 0.5, uSpiroOpen);
        }

        float pulse = 1.0 + uPulse * 0.08 * sin(t * 1.4 + orbit);
        pos *= pulse;
        if (uSpiroWobble > 0.001) {
          pos += vec2(sin(t * 3.1 + orbit * 1.7) + 0.5 * sin(t * 7.3 + orbit * 4.1),
                      cos(t * 2.7 + orbit * 2.3) + 0.5 * cos(t * 6.1 + orbit * 3.3)) * uSpiroWobble * uScale * 0.06;
        }
        if (abs(uSpiroSpin) > 0.001) {
          float sa = t * uSpiroSpin * 0.8;
          pos = mat2(cos(sa), sin(sa), -sin(sa), cos(sa)) * pos;
        }
        vec2 gdir = vec2(cos(uGravityAngle), sin(uGravityAngle));
        float pull = uGravity * (0.72 + 0.28 * sin(t * 0.31 + orbit * 0.2));
        pos += gdir * pull * (0.85 + lane * 0.45);
        pos += gdir * uGravity * sin(a) * 0.22;
        pos *= mix(0.12, 1.0, part);
        float radial = clamp(length(pos) / max(uScale * 0.45, 0.12), 0.0, 1.35);
        // Older looks are squeezed sideways on wide screens; round and melted ones make full round loops.
        float rounded = max(uRoundShapes, uSpiroMelt);
        pos.x /= mix(max(uAspect, 0.75), 1.0, rounded);
        pos *= mix(1.0, clamp(uAspect * 1.1, 0.5, 1.0), rounded); // phones held upright: fit the width
        pos /= clamp(pow(max(abs(uZoom), 0.02), 0.65) * 0.25, 0.03, 4.0);
        pos -= vec2(uPanX, uPanY);

        vec2 vel = vec2(
          -R * sin(a) * omega - r * sin(b) * (-k * twist),
          R * cos(a) * omega + r * cos(b) * (-k * twist)
        );
        vPenAngle = atan(vel.y, vel.x) + uPointRotation;
        vPenAspect = 0.55 + lane * 0.25;
        float laneHue = orbit / max(orbitCount - 1.0, 1.0);
        if (uSpiroOpen > 0.001) laneHue = mix(laneHue, ring * 0.33 + 0.04 * sin(orbit), uSpiroOpen);
        if (uSpiroColorCycle > 0.001) laneHue += t * uSpiroColorCycle * 0.25;
        vColor = palette(laneHue, radial + sin(t * 0.65 + orbit * 0.35) * 0.12, t);
        float sparkleFlash = 0.0;
        if (uSpiroSparkle > 0.001) {
          sparkleFlash = pow(0.5 + 0.5 * sin(t * (5.0 + fract(orbit * 0.618) * 6.0) + orbit * 2.39), 8.0) * uSpiroSparkle;
          vColor = mix(vColor, vec3(1.0), sparkleFlash * 0.85);
        }

        vec4 mvPosition = modelViewMatrix * vec4(pos, 0.0, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float size = 34.0 * (220.0 / -mvPosition.z) * (0.85 + lane * 0.15) / 55.0;
        float sizeMul = 1.0;
        if (uSpiroSizePulse > 0.001) sizeMul *= 1.0 + uSpiroSizePulse * 0.85 * sin(t * 2.2 + orbit * 1.3);
        if (uSpiroSparkle > 0.001) sizeMul *= 1.0 + sparkleFlash * 0.6;
        if (uSpiroHalo > 0.001) sizeMul *= 1.0 + uSpiroHalo * 1.2;
        // Melted trails keep the same thickness on every screen; plain pens are a fixed number of pixels.
        float screenSize = mix(1.0, min(uResolution.x, uResolution.y) / 720.0, uSpiroMelt);
        gl_PointSize = clamp(size * max(uObjectScale, 0.05) * 0.62 * sizeMul * screenSize * mix(0.5, 1.0, part), 2.0, 96.0 * max(screenSize, 1.0)) * uPixelScale;
      }
    `,
    fragment: /* glsl */ `
      uniform float uBrightness;
      uniform float uSaturation;
      uniform float uBloom;
      uniform float uPointShape;
      uniform float uTransparency;
      uniform float uSpiroHalo;
      uniform float uSpiroHollow;

      varying vec3 vColor;
      varying float vPenAngle;
      varying float vPenAspect;

      float sdBox(vec2 p, vec2 b) {
        vec2 q = abs(p) - b;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      }

      float sdEquilateral(vec2 p, float r) {
        const float k = 1.7320508;
        p.x = abs(p.x) - r;
        p.y = p.y + r / k;
        if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
        p.x -= clamp(p.x, -2.0 * r, 0.0);
        return -length(p) * sign(p.y);
      }

      float sdHex(vec2 p, float r) {
        const vec3 k = vec3(-0.8660254, 0.5, 0.5773503);
        p = abs(p);
        p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
        p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
        return length(p) * sign(p.y);
      }

      ${STAR_GLSL}

      float shapeField(vec2 p, float shapeId) {
        float id = floor(shapeId + 0.5);
        float d;
        if (id < 0.5) d = length(p) - 0.32;
        else if (id < 1.5) d = sdBox(p, vec2(0.28));
        else if (id < 2.5) d = sdEquilateral(p, 0.34);
        else if (id < 3.5) d = sdBox(mat2(0.7071, -0.7071, 0.7071, 0.7071) * p, vec2(0.24));
        else if (id < 4.5) d = sdStar(p, 0.44);
        else if (id < 5.5) d = sdHex(p, 0.32);
        else if (id < 6.5) d = abs(length(p) - 0.24) - 0.07;
        else if (id < 7.5) d = min(sdBox(p, vec2(0.28, 0.08)), sdBox(p, vec2(0.08, 0.28)));
        else if (id < 8.5) d = max(sdBox(p - vec2(0.0, 0.06), vec2(0.26, 0.1)), -p.y);
        else d = length(p * vec2(1.15, 0.72)) - 0.28;
        return 1.0 - smoothstep(0.0, 0.035, d);
      }

      void main() {
        vec2 uv = (gl_PointCoord - 0.5) * (1.0 + uSpiroHalo * 1.2);
        float c = cos(vPenAngle);
        float s = sin(vPenAngle);
        uv = mat2(c, -s, s, c) * uv;
        uv.x *= vPenAspect;

        float stamp = shapeField(uv, uPointShape);
        if (uSpiroHollow > 0.5) stamp *= 1.0 - shapeField(uv * 1.3, uPointShape);
        float halo = 0.0;
        if (uSpiroHalo > 0.001) {
          float hr = length(gl_PointCoord - 0.5);
          halo = (1.0 - smoothstep(0.0, 0.5, hr)) * uSpiroHalo * 0.55;
        }
        if (stamp < 0.02 && halo < 0.02) discard;

        vec3 col = vColor;
        float gray = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(gray), col, uSaturation);
        float peak = max(max(col.r, col.g), col.b);
        if (peak > 0.92) col *= 0.92 / peak;
        col *= uBrightness * 1.15;
        col += vColor * stamp * uBloom * 0.35;

        float alpha = clamp(stamp * uTransparency, 0.0, 1.0);
        if (uSpiroHalo > 0.001) {
          col = mix(vColor * uBrightness * (0.6 + uBloom * 0.4), col, stamp);
          alpha = clamp(max(stamp, halo) * uTransparency, 0.0, 1.0);
        }
        gl_FragColor = vec4(col, alpha);
      }
    `,
  },

  kaleido: {
    label: 'Kaleidoscope',
    uniforms: {
      ...SHADER_UNIFORM_TEMPLATES.kaleido,
      uKaleidoSpin: { ...center(50, -1, 1), label: 'Spin', help: 'Turns the mirrors so the whole pattern rotates. Left spins one way, right the other. Middle = no spin.' },
      uKaleidoTwist: { ...center(50, -3, 3), label: 'Twist', help: 'Swirls the pattern so the outside turns more than the middle, like a whirlpool. Middle = no twist.' },
      uKaleidoBreath: { ...pct(0, 0, 1), label: 'Breathing', help: 'Slowly zooms the pattern in and out. 0 = no breathing.' },
      uKaleidoRipple: { ...pct(0, 0, 1), label: 'Ripples', help: 'Sends waves rolling out from the middle, bending the pattern as they pass. 0 = no ripples.' },
      uKaleidoColorCycle: { ...pct(0, 0, 1), label: 'Color cycle', help: 'Rolls the colors through the palette over time. 0 = colors stay put.' },
      uKaleidoSparkle: { ...pct(0, 0, 1), label: 'Sparkle', help: 'Twinkling glints of light, mirrored like bits of glass in a real kaleidoscope. 0 = no sparkles.' },
      uKaleidoDarkLines: { ...toggle(0), label: 'Dark lines', help: 'On swaps light and dark, so the pattern is drawn as dark lines on a bright color. Off = bright lines on dark.' },
      uKaleidoHeavyInk: { ...toggle(0), label: 'Heavy ink', extra: true, help: 'On makes the dark lines thick and solid, with only a little paper showing. Off = fine lines on bright paper. Older looks have it on. Needs Dark lines.' },
    },
    vertex: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uScale;
      uniform float uRingCount;
      uniform float uLineSpacing;
      uniform float uSpacingMode;
      uniform float uNoise;
      uniform float uWarp;
      varying vec2 vUv;
      flat varying vec4 vRings[14];
      // The rings are the same for every pixel, so they are worked out here, once:
      // how big each is (x), and where its bead is (yz).
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
        float tp = uTime * (1.0 + uSpeed * 2.0);
        float spacingMode = floor(uSpacingMode + 0.5);
        float gap = max(uLineSpacing, 0.01) * max(uScale, 0.15) * 1.35;
        float ringTotal = max(uRingCount, 1.0);
        for (int i = 0; i < 14; i++) {
          float fi = float(i) + 1.0;
          float along = fi / ringTotal;
          float spread = fi;
          if (spacingMode < 0.5) {
            spread = fi;
          } else if (spacingMode < 1.5) {
            spread = (exp(along * 2.4) - 1.0) / (exp(2.4) - 1.0) * ringTotal;
          } else if (spacingMode < 2.5) {
            spread = log(1.0 + along * 9.0) / log(10.0) * ringTotal;
          } else if (spacingMode < 3.5) {
            spread = sqrt(along) * ringTotal;
          } else {
            spread = fi * (0.45 + 0.9 * (0.5 + 0.5 * sin(fi * 1.7 + tp * 0.6)));
          }
          float r = spread * gap * (1.0 + sin(fi * 4.7 + tp) * uNoise * 0.35);
          float wobble = sin(tp * (0.9 + fi * 0.15) + fi) * uWarp * 0.12;
          vRings[i] = vec4(r + wobble, vec2(cos(fi + tp), sin(fi * 1.3 - tp)) * r * 0.55, 0.0);
        }
      }
    `,
    fragment: /* glsl */ `
      ${LOOK_UNIFORMS}
      uniform float uSpeed;
      uniform float uScale;
      uniform float uComplexity;
      uniform float uSegments;
      uniform float uRingCount;
      uniform float uLineSpacing;
      uniform float uSpacingMode;
      uniform float uWarp;
      uniform float uLineWidth;
      uniform float uNoise;
      uniform float uMirrorAngle;
      uniform float uSymmetry;
      uniform float uCenterShape;
      uniform float uCenterSize;
      uniform float uCenterStrength;
      uniform float uShapeCount;
      uniform float uShape2;
      uniform float uShape3;
      uniform float uShape4;
      uniform float uShapeMorph;
      uniform vec2 uResolution;
      uniform float uObjectScale;
      uniform float uKaleidoSpin;
      uniform float uKaleidoTwist;
      uniform float uKaleidoBreath;
      uniform float uKaleidoRipple;
      uniform float uKaleidoColorCycle;
      uniform float uKaleidoSparkle;
      uniform float uKaleidoDarkLines;
      uniform float uKaleidoHeavyInk;

      flat varying vec4 vRings[14]; // see the vertex shader above
      ${PALETTE_UNIFORMS}
      ${PALETTE_FN}
      ${LIFE_GLSL}
      vec3 palette(float t) {
        vec3 ink = namedPalette(0.02, uPalette);
        vec3 varied = namedPalette(t, uPalette);
        return mix(ink, varied, 0.72);
      }

      mat2 rot(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, -s, s, c);
      }

      vec2 kaleidoscope(vec2 p, float seg, float angleOffset, float symmetry) {
        if (symmetry > 2.5) {
          // Triangular mirror chamber, then a tighter wedge so the array reads as a toy kaleidoscope.
          p = rot(angleOffset) * p;
          float wedge = 3.14159265 / max(seg, 3.0);
          vec2 n = vec2(sin(wedge), cos(wedge));
          for (int k = 0; k < 6; k++) {
            p.x = abs(p.x);
            p -= n * min(dot(p, n), 0.0) * 2.0;
            p = rot(wedge * 2.0) * p;
          }
          p.x = abs(p.x);
          return p;
        }
        float angle = atan(p.y, p.x) + angleOffset;
        float radius = length(p);
        float slice = 6.28318 / max(seg, 3.0);
        angle = mod(angle, slice);
        if (symmetry > 0.5) angle = abs(angle - slice * 0.5);
        if (symmetry > 1.5) angle = abs(angle - slice * 0.25);
        return vec2(cos(angle), sin(angle)) * radius;
      }

      float sdCircle(vec2 p, float r) {
        return length(p) - r;
      }

      float sdBox(vec2 p, vec2 b) {
        vec2 q = abs(p) - b;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      }

      float sdEquilateralTriangle(vec2 p, float r) {
        const float k = 1.732050808;
        p.x = abs(p.x) - r;
        p.y = p.y + r / k;
        if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
        p.x -= clamp(p.x, -2.0 * r, 0.0);
        return -length(p) * sign(p.y);
      }

      float sdHexagon(vec2 p, float r) {
        const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
        p = abs(p);
        p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
        p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
        return length(p) * sign(p.y);
      }

      ${STAR_GLSL}

      float shapeDistance(vec2 p, float shapeId, float size) {
        if (shapeId < 0.5) return 1e3;
        if (shapeId < 1.5) return sdCircle(p, size);
        if (shapeId < 2.5) return sdEquilateralTriangle(p, size * 1.15);
        if (shapeId < 3.5) return sdBox(p, vec2(size));
        if (shapeId < 4.5) return sdHexagon(p, size);
        if (shapeId < 5.5) return sdStar(p, size * 1.3);
        if (shapeId < 6.5) return sdBox(rot(0.785398) * p, vec2(size * 0.85));
        vec2 q = abs(p);
        float bar = min(sdBox(q - vec2(size * 0.55, 0.0), vec2(size * 0.18, size * 0.85)),
                        sdBox(q - vec2(0.0, size * 0.55), vec2(size * 0.85, size * 0.18)));
        return bar;
      }

      float shapeField(vec2 cp, float shapeId, float size) {
        shapeId = floor(shapeId + 0.5);
        if (shapeId < 0.5) return 0.0;
        float d = shapeDistance(cp, shapeId, size);
        float lw = max(uLineWidth * 35.0, 0.006);
        float outline = 1.0 - smoothstep(0.0, lw, abs(d));
        float fill = smoothstep(0.02, -0.025, d);
        return max(outline, fill * 0.85);
      }

      float shapeBySlot(float slot, float shapeA, float shapeB, float shapeC, float shapeD) {
        if (slot < 0.5) return shapeA;
        if (slot < 1.5) return shapeB;
        if (slot < 2.5) return shapeC;
        return shapeD;
      }

      float centerShapeField(vec2 uv, float t) {
        float count = clamp(floor(uShapeCount + 0.5), 1.0, 4.0);
        float size = uCenterSize * 0.55 * max(uObjectScale, 0.05);
        vec2 cp = rot(t * 0.35 * max(uComplexity, 0.2)) * uv;

        float morph = uShapeMorph;
        float shapeA = floor(uCenterShape + 0.5);
        float shapeB = floor(uShape2 + 0.5);
        float shapeC = floor(uShape3 + 0.5);
        float shapeD = floor(uShape4 + 0.5);

        float field = 0.0;

        if (morph < 0.001) {
          field = shapeField(cp, shapeA, size);
        } else {
          float phase = fract(t * morph * 1.25) * count;
          float idx0 = floor(phase);
          float idx1 = mod(idx0 + 1.0, count);
          float blend = smoothstep(0.0, 1.0, fract(phase));
          float type0 = shapeBySlot(idx0, shapeA, shapeB, shapeC, shapeD);
          float type1 = shapeBySlot(idx1, shapeA, shapeB, shapeC, shapeD);
          field = mix(shapeField(cp, type0, size), shapeField(cp, type1, size), blend);
        }

        return field * uCenterStrength;
      }

      float pattern(vec2 p, float t, float anim) {
        float tp = t * anim;
        float detail = max(uComplexity, 0.15);
        float ringScale = max(uScale, 0.15);
        float origin = length(p);
        float originFade = smoothstep(0.0, 0.02 + uLineWidth * 0.4, origin);
        float thick = max(uLineWidth * 18.0, 0.004);

        float rings = 0.0;
        for (int i = 0; i < 14; i++) {
          if (float(i) >= uRingCount) break;
          vec4 ring = vRings[i];
          rings += thick / max(abs(origin - ring.x), 0.004);
          vec2 bead = p - ring.yz;
          rings += smoothstep(0.045, 0.0, sqrt(dot(bead, bead))) * (1.4 + uWarp);
        }

        float ang = atan(p.y, p.x);
        float spokes = pow(abs(sin(ang * max(detail, 1.0) * 3.0 + tp * 0.8)), 10.0) * thick * 40.0;
        float petals = smoothstep(0.08, 0.0, abs(length(p) - 0.35 * ringScale - 0.08 * sin(ang * 5.0 + tp)));
        float lattice = sin(p.x * (10.0 + detail * 8.0) + tp) * sin(p.y * (10.0 + detail * 6.0) - tp * 0.8);
        lattice = pow(abs(lattice), 1.4);
        return (rings * 0.55 + spokes + petals * 2.2 + lattice * 1.6) * originFade;
      }

      void main() {
        vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0);
        uv -= vec2(uPanX, uPanY);
        float viewZoom = clamp(2.4 / max(uZoom, 0.28), 0.1, 7.5);
        uv *= viewZoom;

        float t = uTime;
        float anim = 1.0 + uSpeed * 2.0;
        float detail = max(uComplexity, 0.15);

        if (uKaleidoBreath > 0.001) uv /= 1.0 + sin(t * 0.9) * uKaleidoBreath * 0.35;

        float centerField = centerShapeField(uv, t * anim);
        float centerAmt = clamp(centerField / 2.055, 0.0, 1.0); // 2.055 is the normal strength

        vec2 kuv = uv;
        if (abs(uKaleidoTwist) > 0.001) kuv = rot(length(kuv) * uKaleidoTwist * 1.5) * kuv;
        if (uKaleidoRipple > 0.001) kuv *= 1.0 + sin(length(kuv) * 9.0 - t * 3.0) * uKaleidoRipple * 0.12;
        float mirrorAngle = uMirrorAngle;
        if (abs(uKaleidoSpin) > 0.001) mirrorAngle += t * uKaleidoSpin * 0.6;
        vec2 p = kaleidoscope(kuv, floor(uSegments + 0.5), mirrorAngle, uSymmetry);
        p *= 1.0 + 0.22 * sin(t * anim * 0.7 + length(uv) * 4.0) * max(uWarp, 0.15);

        float patternVal = pattern(p, t, anim);
        float soft = patternVal * 0.45;
        float intensity = soft / (1.0 + abs(soft));

        float hue = colorLook(length(p), p, t * anim, atan(p.y, p.x) * 0.4 + length(p) * 1.6 + intensity * 1.4 + t * anim * 0.2);
        if (uKaleidoColorCycle > 0.001) hue += t * uKaleidoColorCycle * 0.3;
        vec3 col = palette(hue);
        col *= (0.18 + intensity) * uBrightness * 2.4;

        float centerHue = t * anim * 0.18 + uCenterShape * 0.42 + centerAmt * 0.35;
        vec3 centerCol = palette(centerHue);
        centerCol = mix(centerCol, palette(centerHue + 0.55), smoothstep(0.15, 0.85, centerAmt));
        float centerBright = (0.42 + centerAmt * 0.58) * uBrightness;
        col = mix(col, centerCol * centerBright, centerAmt * 0.82);

        vec3 bloomTint = palette(hue + 0.2);
        col += bloomTint * uBloom * (0.22 + intensity * 0.28) * uBrightness * 0.35;
        col += palette(centerHue + 0.35) * centerAmt * uBloom * uBrightness * 0.16;

        if (uKaleidoSparkle > 0.001) {
          vec2 sp = p * 14.0;
          vec2 cell = floor(sp);
          float seed = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
          vec2 jitter = vec2(fract(seed * 13.7), fract(seed * 7.3)) * 0.6 + 0.2;
          float dist = length(fract(sp) - jitter);
          float twinkle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (1.5 + seed * 3.0) + seed * 30.0), 4.0);
          float glint = step(1.0 - uKaleidoSparkle * 0.45, fract(seed * 91.7)) * smoothstep(0.22, 0.0, dist) * twinkle;
          col += mix(vec3(1.0), palette(seed), 0.3) * glint * 1.8 * max(uBrightness, 0.3);
        }

        if (uKaleidoDarkLines > 0.5) {
          vec3 paper = palette(hue * 0.35 + 0.5) * 0.85 + 0.15;
          float ink = dot(col, vec3(0.299, 0.587, 0.114)) / max(uBrightness, 0.2);
          ink = uKaleidoHeavyInk > 0.5 ? clamp(ink, 0.0, 1.0) : smoothstep(0.3, 1.9, ink);
          col = paper * (1.0 - ink) * max(uBrightness, 0.2) * 1.2;
        }

        float gray = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(gray), col, uSaturation);

        if (uLifeOn > 0.5) {
          // Life cycle: it crystallizes out of the middle, along its own pattern, and melts back.
          float far = length((vUv - 0.5) * vec2(uAspect, 1.0)) - 0.22 * intensity;
          float reach = 0.12 + 1.15 * uLifeGrow * mix(0.35, 1.0, uLifeGrow) * (1.0 - 0.95 * uLifeOld);
          col *= smoothstep(reach, reach - 0.05, far);
          col += palette(hue + 0.3) * exp(-abs(far - reach) * 45.0) * 0.8 * (1.0 - uLifeGrow * (1.0 - uLifeOld)) * uBrightness;
        }

        // Soft highlight roll-off: keeps each color's hue instead of clipping to white,
        // so bright presets still read as colored patterns.
        float peak = max(max(col.r, col.g), col.b);
        col *= (1.0 - exp(-peak * 1.35)) / max(peak, 1e-4);

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `,
  },

  flow: {
    label: 'Flow Field',
    // Which figure the swarm is at (whole part), and how far (the rest). At Speed 12 one takes about a minute.
    fed: ['uFlowStory'],
    frame(u, step) {
      // The first one starts to gather soon: a look in a show lasts only half a minute.
      u.uFlowStory.value = u.uFlowGather.value > 0 ? ((u.uFlowStory.value || 0.28) + step / 2.1) % 400 : 0;
    },
    uniforms: {
      ...SHADER_UNIFORM_TEMPLATES.flow,
      uFlowSwirl: { ...pct(0, 0, 1), label: 'Swirl', help: 'Twists the particles around the middle like a whirlpool. 0 = no twist.' },
      uFlowWave: { ...pct(0, 0, 1), label: 'Wave', help: 'Makes the whole cloud ripple up and down in waves. 0 = flat.' },
      uFlowBreathe: { ...pct(0, 0, 1), label: 'Breathing', help: 'The cloud slowly grows and shrinks, like it is breathing. 0 = still.' },
      uFlowTwinkle: { ...pct(0, 0, 1), label: 'Twinkle', help: 'Particles flicker and some flash bright white, like glitter. 0 = steady.' },
      uRoundShapes: { ...roundShapes(), help: 'Keeps the field shape as it should be on a wide screen: at 100 a circle is a circle, at 0 it is squeezed sideways, as in older looks. Rectangle has no use for it.' },
      uFlowRainbow: { ...pct(0, 0, 1), label: 'Rainbow mix', help: 'Gives each particle its own color from the palette. 0 = colors follow the normal flow.' },
      uFlowGather: { ...pct(0, 0, 1), label: 'Gathers into figures', help: 'The swarm flies about freely, gathers into a figure and lets go again: a fish that swims, a butterfly that flaps its wings, a flower that opens, a spiral. About one a minute. Lower = looser figures. 0 = only the swarm.' },
      uFlowDotShape: { ...choice(0, 'Dot shape', ['Soft dot', 'Ring', 'Sparkle', 'Square']), help: 'The shape drawn for each particle. Soft dot is the normal look.' },
    },
    vertex: /* glsl */ `
      uniform float uPixelScale;
      uniform float uTime;
      uniform float uSpeed;
      uniform float uScale;
      uniform float uComplexity;
      uniform float uFieldScale;
      uniform float uNoiseScale;
      uniform float uZoom;
      uniform float uPanX;
      uniform float uPanY;
      uniform float uPointSize;
      uniform float uSizeSpread;
      uniform float uFieldShape;
      uniform float uRoundShapes;
      uniform float uShapeSize;
      uniform float uMotion;
      uniform float uParticleCount;
      uniform float uAspect;
      uniform float uLogoCollider;
      uniform float uLogoColliderBounce;
      uniform float uLogoColliderVisible;
      uniform vec2 uLogoColliderHalfExtents;
      uniform float uLogoColliderShape;
      uniform float uObjectScale;
      uniform float uPalette;
      uniform float uHueShift;
      uniform float uColorSpeed;
      uniform float uFlowSwirl;
      uniform float uFlowWave;
      uniform float uFlowBreathe;
      uniform float uFlowTwinkle;
      uniform float uFlowRainbow;
      uniform float uFlowGather;
      uniform float uFlowStory;
      ${TAPS_GLSL}
      ${PALETTE_UNIFORMS}
      ${PALETTE_FN}
      ${LIFE_GLSL}

      attribute vec3 aSeed;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vCover;
      varying float vSpark;

      vec3 palette(float t) {
        return namedPalette(t, uPalette);
      }

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      vec2 flow(vec2 p, float t) {
        float n1 = noise(p * uNoiseScale + t * 0.15 + uLifeKind * 5.7);
        float n2 = noise(p * uNoiseScale * 1.7 - t * 0.12 + uLifeKind * 3.1);
        float angle = (n1 + n2) * 6.28318 * uComplexity;
        return vec2(cos(angle), sin(angle));
      }

      vec2 squareToDisk(vec2 p) {
        vec2 a = abs(p);
        float m = max(max(a.x, a.y), 1e-4);
        return p * (m / max(length(p), 1e-4));
      }

      // turn: where the middle of a flat side is.
      vec2 toPolygon(vec2 p, float sides, float turn) {
        vec2 d = squareToDisk(p);
        float ang = atan(d.y, d.x) - turn;
        float sector = 6.2831853 / sides;
        float local = mod(ang + sector * 0.5, sector) - sector * 0.5;
        float edge = cos(3.14159265 / sides) / max(cos(local), 0.08);
        return d * edge;
      }

      vec2 fieldShape(vec2 seed, float shapeId) {
        float id = floor(shapeId + 0.5);
        if (id < 0.5) return seed;
        if (id < 1.5) return squareToDisk(seed);
        if (id < 2.5) return toPolygon(seed, 3.0, -1.5707963) - vec2(0.0, 0.2);
        if (id < 3.5) return toPolygon(seed, 4.0, 0.7853982);
        if (id < 4.5) return toPolygon(seed, 6.0, 0.0);
        if (id < 5.5) {
          vec2 d = squareToDisk(seed);
          float ang = atan(d.x, d.y);
          float sector = 6.2831853 / 5.0;
          float spoke = abs(fract(ang / sector + 0.5) - 0.5) * 2.0;
          return d * mix(1.0, 0.42, spoke);
        }
        if (id < 6.5) {
          vec2 d = squareToDisk(seed);
          float r = mix(0.58, 1.0, length(d));
          return normalize(d + vec2(1e-4, 1e-4)) * r;
        }
        if (id < 7.5) {
          vec2 d = squareToDisk(seed);
          return vec2(d.x, d.y * 0.9 + 0.85 * sqrt(abs(d.x)) - 0.42); // a disk, lifted at both sides
        }
        vec2 a = abs(seed);
        vec2 c = seed;
        if (a.x > 0.38 && a.y > 0.38) {
          if (a.x < a.y) c.x = sign(seed.x) * 0.38 * (0.38 / max(a.x, 1e-4));
          else c.y = sign(seed.y) * 0.38 * (0.38 / max(a.y, 1e-4));
        }
        return c;
      }

      vec2 moveParticles(vec2 base, vec2 seed, float life, float t) {
        float motion = floor(uMotion + 0.5);
        float travel = t * (0.55 + uSpeed * 0.35) + life * 6.2831853;
        float amp = (0.28 + uComplexity * 0.22) * max(uShapeSize, 0.2);
        if (motion < 0.5) {
          vec2 pos = base;
          for (int i = 0; i < 8; i++) {
            vec2 dir = flow(pos, t + float(i) * 0.02 + life * 10.0);
            pos += dir * 0.018 * uScale;
          }
          pos *= 1.0 + 0.1 * sin(t * 0.5 + life * 20.0);
          return pos;
        }
        if (motion < 1.5) {
          return base + vec2(
            sin(travel + seed.y * 8.0),
            sin(travel * 0.73 + seed.x * 6.0)
          ) * amp;
        }
        if (motion < 2.5) {
          float s = fract(travel * 0.12 + life) * 2.0 - 1.0;
          return base * 0.35 + vec2(s, seed.y * 0.85) * length(base);
        }
        if (motion < 3.5) {
          float sx = abs(fract(travel * 0.12 + life) * 2.0 - 1.0) * 2.0 - 1.0;
          float sy = abs(fract(travel * 0.07 + seed.x) * 2.0 - 1.0) * 2.0 - 1.0;
          return base + vec2(sx, sy * 0.65) * amp;
        }
        if (motion < 4.5) {
          float phase = fract(travel * 0.1 + life);
          vec2 corner = vec2(step(0.5, fract(phase * 2.0)) * 2.0 - 1.0, step(0.5, phase) * 2.0 - 1.0);
          return base * 0.2 + corner * abs(base);
        }
        if (motion < 5.5) {
          float p = 0.28 + 0.72 * (0.5 + 0.5 * sin(travel));
          return base * p;
        }
        if (motion < 6.5) {
          float ang = travel + atan(base.y, base.x);
          return vec2(cos(ang), sin(ang)) * max(length(base), 0.04);
        }
        if (motion < 7.5) {
          float a = travel + life * 4.0;
          float b = travel * (1.35 + uComplexity * 0.45) + seed.x * 3.0;
          return vec2(sin(a), sin(b)) * max(length(base), 0.08);
        }
        float turns = travel * 1.5 + life * 6.2831853;
        float rad = fract(travel * 0.08 + life) * max(length(base), 0.08);
        return vec2(cos(turns), sin(turns)) * rad;
      }

      // Where this dot belongs in a figure, in picture heights from the middle. open: 0-1, how far the figure has come.
      vec2 figure(float kind, vec2 seed, float life, float t, float open) { // t: 0-70, about seconds
        float a = seed.x * 3.14159265;
        float fill = sqrt(abs(seed.y)); // spread evenly from the middle to the edge
        if (kind < 0.5) {
          // A fish. Its body bends more towards the tail.
          vec2 p = vec2(cos(a) - 0.7071 * sin(a) * sin(a), cos(a) * sin(a)) * vec2(0.36, 0.42) * mix(fill, 1.0, 0.35 * step(0.6, life));
          p.y += 0.05 * (0.36 - p.x) * sin(t * 2.2 + p.x * 7.0) * 1.6;
          return p + vec2(0.05 * sin(t * 0.31), 0.035 * sin(t * 0.47));
        }
        if (kind < 1.5) {
          // A butterfly.
          float r = exp(sin(a)) - 2.0 * cos(4.0 * a) + pow(sin((2.0 * a - 3.14159265) / 24.0), 5.0);
          vec2 p = vec2(cos(a), sin(a)) * r * 0.115 * mix(fill, 1.0, 0.45 * step(0.5, life));
          p.x *= 0.95 + 0.25 * cos(t * 1.5);
          return p + vec2(0.0, 0.02 * sin(t * 1.5) - 0.03);
        }
        if (kind < 2.5) {
          // A flower: a heart, and two rings of petals that open after each other.
          if (life < 0.14) return vec2(cos(a), sin(a)) * fill * 0.07;
          float outer = step(0.45, life);
          float n = 5.0 + 3.0 * outer;
          float grown = smoothstep(0.3 * outer, 0.55 + 0.45 * outer, open);
          float petal = pow(abs(cos(a * n * 0.5)), 0.55);
          float turn = a + t * mix(0.05, -0.035, outer);
          return vec2(cos(turn), sin(turn)) * mix(0.07, mix(0.24, 0.42, outer) * petal, mix(0.35, 1.0, fill) * grown);
        }
        // A spiral with three arms that turns.
        float r = pow(abs(seed.y), 0.6);
        float arm = floor(life * 3.0) * 2.0943951;
        float ang = arm + r * 5.0 - t * 0.14 + seed.x * (0.2 + 0.25 * (1.0 - r));
        return vec2(cos(ang), sin(ang)) * r * 0.45;
      }

      float heartField(vec2 p) {
        p *= 2.0;
        p.y += 0.25;
        float x = p.x;
        float y = p.y;
        return pow(x * x + y * y - 1.0, 3.0) - x * x * y * y * y;
      }

      float logoColliderDistance(vec2 p, float shape, vec2 halfExt) {
        halfExt = max(halfExt, vec2(0.02));
        vec2 pn = p / halfExt;

        if (shape < 0.5) {
          float k0 = length(pn);
          return (k0 - 1.0) * min(halfExt.x, halfExt.y);
        }

        if (shape < 1.5) {
          vec2 hp = pn * vec2(1.05, 0.95) + vec2(0.0, -0.08);
          float h = heartField(hp);
          float eps = 0.004;
          float hx1 = heartField(hp + vec2(eps, 0.0));
          float hx2 = heartField(hp - vec2(eps, 0.0));
          float hy1 = heartField(hp + vec2(0.0, eps));
          float hy2 = heartField(hp - vec2(0.0, eps));
          vec2 grad = vec2(hx1 - hx2, hy1 - hy2);
          float g = max(length(grad), 1e-4);
          return (h / g) * min(halfExt.x, halfExt.y) * 0.55;
        }

        vec2 tp = pn;
        tp.y = -tp.y;
        tp = abs(tp);
        float tri = max(tp.x * 0.866025 + tp.y * 0.5, -tp.y) - 0.58;
        return tri * min(halfExt.x, halfExt.y);
      }

      vec2 logoColliderNormal(vec2 p, float shape, vec2 halfExt) {
        float eps = 0.0035;
        float d0 = logoColliderDistance(p, shape, halfExt);
        float dx = logoColliderDistance(p + vec2(eps, 0.0), shape, halfExt) - d0;
        float dy = logoColliderDistance(p + vec2(0.0, eps), shape, halfExt) - d0;
        return normalize(vec2(dx, dy) + vec2(1e-5, 1e-5));
      }

      void main() {
        float t = uTime;
        vec2 seed = aSeed.xy;
        float life = aSeed.z;
        float aspect = max(uAspect, 0.75);

        vec2 base = fieldShape(seed, uFieldShape) * uScale * uFieldScale * uShapeSize;
        vec2 pos = moveParticles(base, seed, life, t);
        if (uFlowSwirl > 0.001) {
          float sr = length(pos);
          float sa = uFlowSwirl * 5.0 * exp(-sr * 1.4) * (0.75 + 0.25 * sin(t * 0.6));
          float sc = cos(sa), ss = sin(sa);
          pos = vec2(pos.x * sc - pos.y * ss, pos.x * ss + pos.y * sc);
        }
        if (uFlowWave > 0.001) {
          pos.y += sin(pos.x * 5.0 - t * 2.2) * uFlowWave * 0.22;
          pos.x += sin(pos.y * 4.0 + t * 1.6) * uFlowWave * 0.06;
        }
        // Life cycle: the dots hatch in the middle and find their place. In the end they let go one by one.
        float part = lifePart(fract(life * 13.7), 1.0);
        float leaving = lifeGone(fract(life * 7.9));
        if (uLifeOn > 0.5) {
          float curl = (1.0 - part) * 3.0;
          pos = mat2(cos(curl), sin(curl), -sin(curl), cos(curl)) * pos * part * part;
          pos.y -= leaving * leaving * 1.4;
        }
        if (uFlowBreathe > 0.001) {
          pos *= 1.0 + uFlowBreathe * 0.35 * sin(t * 1.3);
        }
        // The camera already allows for the width of the screen. Only Fill keeps the narrower cloud it always had:
        // the other outlines have to stay round, square or heart-shaped. On a phone held upright they fit the width.
        pos *= uFieldShape < 0.5 ? vec2(1.0 / aspect, 1.0) : mix(vec2(1.0 / aspect, 1.0), vec2(clamp(uAspect * 1.1, 0.5, 1.0)), uRoundShapes);
        float zoom = clamp(pow(max(abs(uZoom), 0.005), 0.55), 0.08, 8.0);
        pos /= zoom;
        if (uFlowGather > 0.001) {
          float at = fract(uFlowStory);
          float turn = 0.45 * fract(life * 29.3); // every dot sets off at its own moment
          float here = smoothstep(turn, turn + 0.55, (at - 0.12) / 0.3) * (1.0 - smoothstep(turn, turn + 0.55, (at - 0.74) / 0.26));
          here *= uFlowGather * part * (1.0 - leaving);
          vec2 to = figure(mod(floor(uFlowStory) + uLifeKind, 4.0), seed, life, at * 70.0, smoothstep(0.22, 0.6, at));
          to *= 5.2 * clamp(uAspect * 1.1, 0.5, 1.0) / pow(zoom, 0.5);
          // They come in along a curve, not in a straight line.
          float bend = (1.0 - here) * here * 2.4;
          to = mat2(cos(bend), sin(bend), -sin(bend), cos(bend)) * to;
          pos = mix(pos, to, here);
        }
        pos -= vec2(uPanX, uPanY);

        float colliderActive = step(0.5, uLogoCollider) * step(0.5, uLogoColliderVisible);
        vec2 halfExt = max(uLogoColliderHalfExtents, vec2(0.02));
        float shape = floor(uLogoColliderShape + 0.5);

        if (colliderActive > 0.5) {
          vec2 screenPos = pos;
          float d = logoColliderDistance(screenPos, shape, halfExt);
          if (d < 0.0) {
            vec2 n = logoColliderNormal(screenPos, shape, halfExt);
            screenPos -= n * d;
            vec2 fieldPos = vec2(screenPos.x * aspect, screenPos.y) * zoom;
            vec2 dir = flow(fieldPos, t + life * 10.0);
            vec2 dirScreen = normalize(vec2(dir.x / aspect, dir.y) + vec2(1e-5, 1e-5));
            dirScreen = reflect(dirScreen, n);
            screenPos += dirScreen * 0.02 * (0.35 + uLogoColliderBounce * 0.65);
            pos = screenPos;
          }
        }

        // Clicks blow the dots away from the spot; they drift back. One picture height is 4.6188 here.
        for (int i = 0; i < uTapCount; i++) {
          vec4 tap = uTaps[i];
          vec2 off = pos - tap.xy * 4.6188;
          float reach = 1.3 * uTapSize;
          float blow = tap.w * (1.0 - exp(-tap.z * 7.0)) * exp(-tap.z * 0.5) * (1.0 - smoothstep(2.0, 6.9, tap.z));
          pos += off / (length(off) + 0.02) * reach * blow * exp(-dot(off, off) / (reach * reach)) * (0.55 + 0.9 * life);
        }

        float density = sqrt(3200.0 / max(uParticleCount, 800.0));
        vCover = clamp(density, 0.22, 1.35);

        vColor = palette(colorLook(life, pos, t * (0.15 + uColorSpeed), life * 3.0 + t * 0.06 + length(pos) * 0.2 + uHueShift));
        if (uFlowRainbow > 0.001) {
          vec3 own = palette(fract(seed.x * 3.7 + seed.y * 5.3 + life * 11.0) + t * 0.05 + uHueShift);
          vColor = mix(vColor, own, uFlowRainbow);
        }
        vAlpha = (0.35 + 0.45 * sin(t * 2.0 + life * 40.0)) * vCover;
        vAlpha *= smoothstep(0.0, 0.2, part) * (1.0 - leaving);
        vSpark = 0.0;
        if (uFlowTwinkle > 0.001) {
          float flick = 0.5 + 0.5 * sin(t * 9.0 + life * 97.0 + seed.x * 31.0);
          vAlpha *= mix(1.0, 0.25 + 1.1 * flick, uFlowTwinkle);
          float flash = pow(max(sin(t * 2.7 + life * 173.0), 0.0), 24.0);
          vSpark = flash * uFlowTwinkle;
          vAlpha = max(vAlpha, vSpark * 0.9);
        }

        vec4 mvPosition = modelViewMatrix * vec4(pos, 0.0, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float sizeMix = mix(1.0, 0.22 + life * 1.9, clamp(uSizeSpread, 0.0, 1.0));
        float size = uPointSize * sizeMix * (140.0 / -mvPosition.z) * (0.55 + vCover * 0.25);
        gl_PointSize = clamp(size * max(uObjectScale, 0.05), 1.5, 480.0) * uPixelScale;
      }
    `,
    fragment: /* glsl */ `
      uniform float uBrightness;
      uniform float uSaturation;
      uniform float uBloom;
      uniform float uFlowDotShape;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vCover;
      varying float vSpark;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float stamp = exp(-d * d * 14.0);
        float dotShape = floor(uFlowDotShape + 0.5);
        if (dotShape > 0.5) {
          if (dotShape < 1.5) {
            float ring = (d - 0.2) * 16.0;
            stamp = exp(-ring * ring);
          } else if (dotShape < 2.5) {
            vec2 a = abs(uv);
            float rays = exp(-a.x * 26.0) * exp(-a.y * 4.5) + exp(-a.y * 26.0) * exp(-a.x * 4.5);
            stamp = max(rays, exp(-d * d * 60.0));
          } else {
            vec2 a = abs(uv);
            stamp = 1.0 - smoothstep(0.15, 0.19, max(a.x, a.y));
          }
        }
        float alpha = stamp * vAlpha;
        if (alpha < 0.008) discard;

        vec3 col = vColor * stamp;
        float gray = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(gray), col, uSaturation);
        col *= uBrightness * (0.85 + stamp * 0.55) * vCover;

        float halo = exp(-d * d * 6.0) * uBloom * 0.45 * vCover;
        col += vColor * halo;
        if (vSpark > 0.001) {
          col += vec3(1.0) * vSpark * stamp * 1.6 * uBrightness;
        }

        alpha = clamp(alpha * 0.95 + halo * 0.25, 0.0, 0.9);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  },

  metaballs: {
    label: 'Metaballs',
    uniforms: {
      ...SHADER_UNIFORM_TEMPLATES.metaballs,
      uMetaballsSize: { ...center(50, -1, 1), label: 'Ball size', help: 'How big the balls are. Low makes them separate drops with dark space around them, high melts them into one. Middle = normal.' },
      uMetaballsWobble: { ...pct(0, 0, 1), label: 'Jelly wobble', help: 'Each blob swells and shrinks on its own, like jelly. 0 = steady size.' },
      uMetaballsCores: { ...pct(0, 0, 1), label: 'Glowing cores', help: 'Puts a bright glowing dot in the middle of every blob. 0 = no dots.' },
      uMetaballsRings: { ...pct(0, 0, 1), label: 'Contour rings', help: 'Draws rings inside the blobs, like lines on a map. 0 = smooth blobs.' },
      uMetaballsShine: { ...pct(0, 0, 1), label: 'Shiny highlight', help: 'Adds a glossy light spot so blobs look like wet 3D drops. 0 = flat.' },
      uMetaballsOutline: { ...toggle(0), label: 'Outline only', help: 'On draws only thin outline lines around and inside the blobs, like neon tubes. Off = filled blobs.' },
      uMetaballsColorCycle: { ...pct(0, 0, 1), label: 'Color cycle', help: 'Slowly rolls the blob colors through the palette. 0 = colors stay put.' },
      uMetaballsStripes: { ...center(50, 0.2, 1.8), label: 'Stripe amount', help: 'Fewer or more color stripes inside the blobs. Middle = normal.' },
      uMetaballsFine: { ...toggle(0), label: 'Fine stripes', extra: true, help: 'On crowds the stripes together towards the middle of each blob, until they turn into a fine grain. Off = clean rings. Older looks have it on.' },
    },
    vertex: FLAT_VERTEX,
    fragment: /* glsl */ `
      ${LOOK_UNIFORMS}
      uniform float uSpeed;
      uniform float uScale;
      uniform float uComplexity;
      uniform float uBallCount;
      uniform float uSoftness;
      uniform float uEdgeGlow;
      uniform float uDrift;
      uniform float uWarp;
      uniform float uNoise;
      uniform vec2 uResolution;
      uniform float uObjectScale;
      uniform float uMetaballsSize;
      uniform float uMetaballsWobble;
      uniform float uMetaballsCores;
      uniform float uMetaballsRings;
      uniform float uMetaballsShine;
      uniform float uSurfShine;
      uniform float uMetaballsOutline;
      uniform float uMetaballsColorCycle;
      uniform float uMetaballsStripes;
      uniform float uMetaballsFine;
      ${TAPS_GLSL}
      ${PALETTE_UNIFORMS}
      ${PALETTE_FN}
      ${LIFE_GLSL}
      ${PLANTS_GLSL}
      vec3 palette(float t) {
        return namedPalette(t, uPalette);
      }

      void main() {
        vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0) * clamp(2.0 / max(abs(uZoom), 0.22), 0.09, 6.5);
        uv -= vec2(uPanX, uPanY);
        float t = uTime;

        t += uLifeKind * 7.3; // life cycle: every life they start out in another formation
        float ballSize = uSoftness * exp2(uMetaballsSize * (uMetaballsSize < 0.0 ? 6.0 : 1.5));
        float field = 0.0;
        float core = 0.0;
        vec2 grad = vec2(0.0);
        vec2 mother = vec2(0.0);
        for (float i = 0.0; i < 12.0; i++) {
          if (i >= uBallCount) break;
          float fi = i + 1.0;
          float angle = t * (0.55 + fi * 0.09 * uComplexity) + fi * 2.094;
          float radius = uScale * uObjectScale * (0.22 + 0.2 * sin(t * (0.35 + uDrift) + fi));
          vec2 center = vec2(cos(angle), sin(angle)) * radius;
          center += vec2(sin(t * 1.3 + fi * 1.3), cos(t * 1.1 + fi)) * (0.16 + uWarp * 0.2) * uComplexity;
          center += vec2(sin(fi * 9.1 + t * 2.2), cos(fi * 6.3 - t * 1.7)) * uNoise * 0.28;
          float part = 1.0;
          if (i < 0.5) {
            // Life cycle: at first and at the end there is one drop, big and in the middle.
            float alone = uLifeOn < 0.5 ? 0.0 : 1.0 - smoothstep(0.0, 0.7, uLifeGrow * (1.0 - uLifeOld));
            center *= 1.0 - 0.8 * alone;
            part += 1.6 * alone;
            mother = center;
          }
          else {
            // Life cycle: every ball splits off from the first one, and goes back into it.
            part = lifePart(0.1 + 0.9 * (i - 1.0) / uBallCount, 1.0 - i / uBallCount);
            if (part <= 0.0) continue;
            center = mix(mother, center, smoothstep(0.0, 1.0, part));
          }
          float d = length(uv - center);
          float soft = ballSize * mix(0.12, 1.0, part);
          if (uMetaballsWobble > 0.001) {
            soft *= 1.0 + uMetaballsWobble * 0.75 * sin(t * 2.3 + fi * 1.9);
          }
          float denom = d * d + 0.002;
          field += soft / denom;
          if (uMetaballsCores > 0.001) {
            core += exp(-d * d * 120.0);
          }
          if (uMetaballsShine > 0.001) {
            grad += -2.0 * soft * (uv - center) / (denom * denom);
          }
        }

        // Life cycle: balls that clicks brought to life stay, and swim around where they came.
        for (int i = 0; uLifeOn > 0.5 && i < uLifePlantCount; i++) {
          vec4 plant = uLifePlants[i];
          vec2 center = plant.xy * clamp(2.0 / max(abs(uZoom), 0.22), 0.09, 6.5) - vec2(uPanX, uPanY);
          float slow = t * (0.6 + plant.w) + plant.w * 40.0;
          center += vec2(sin(slow), cos(slow * 1.3)) * (0.05 + 0.2 * plant.z);
          vec2 off = uv - center;
          float denom = dot(off, off) + 0.002;
          float soft = uSoftness * (0.35 + 0.4 * plant.w) * plant.z;
          field += soft / denom;
          if (uMetaballsCores > 0.001) core += exp(-dot(off, off) * 120.0) * plant.z;
          if (uMetaballsShine > 0.001) grad += -2.0 * soft * off / (denom * denom);
        }

        // Clicks: one more ball, that wobbles, wanders to the others and shrinks away.
        for (int i = 0; i < uTapCount; i++) {
          vec4 tap = uTaps[i];
          vec2 center = tap.xy * clamp(2.0 / max(abs(uZoom), 0.22), 0.09, 6.5) - vec2(uPanX, uPanY);
          center *= 1.0 - 0.65 * smoothstep(0.8, 6.5, tap.z);
          float grown = tap.w * (1.0 - exp(-tap.z * 4.0) * cos(tap.z * 9.0)) * (1.0 - smoothstep(3.0, 6.9, tap.z));
          vec2 off = uv - center;
          float denom = dot(off, off) + 0.002;
          float soft = ballSize * 0.7 * uTapSize * uTapSize * grown;
          field += soft / denom;
          if (uMetaballsCores > 0.001) core += exp(-dot(off, off) * 120.0) * min(grown, 1.0);
          if (uMetaballsShine > 0.001) grad += -2.0 * soft * off / (denom * denom);
        }

        float edge = smoothstep(0.95, 1.05, field);
        if (uMetaballsOutline > 0.5) {
          float contour = abs(fract(log2(max(field, 1e-3)) + 0.5) - 0.5);
          edge *= 1.0 - smoothstep(0.03, 0.09, contour);
        }
        float glow = exp(-abs(field - 1.0) * 3.0) * uEdgeGlow;

        // Near the middle of a ball the field shoots up. Past 6 the colors follow its logarithm, or the
        // rings get thinner than a pixel and turn into noise.
        float rings = field < 6.0 || uMetaballsFine > 0.5 ? field : 6.0 + 6.0 * log(field / 6.0);
        float huePhase = rings * 0.22 * uMetaballsStripes + t * 0.18 + length(uv) * 0.8;
        if (uMetaballsColorCycle > 0.001) {
          huePhase += t * uMetaballsColorCycle * 0.3;
        }
        vec3 col = palette(colorLook(length(uv), uv, t * 0.2, huePhase));
        col *= edge * uBrightness * 1.3 + glow * uBloom * 1.4;
        col += palette(rings * 0.1 + 0.35) * glow * 0.45;

        if (uMetaballsRings > 0.001) {
          float ringDist = abs(fract(log(max(field, 1e-3)) * 2.5 - t * 0.25) - 0.5);
          float ringLine = smoothstep(0.34, 0.47, ringDist);
          col *= 1.0 - uMetaballsRings * ringLine * 0.85 * edge;
        }
        if (uMetaballsShine > 0.001) {
          vec2 slope = grad / max(field, 1e-3) * 0.3;
          vec3 n = normalize(vec3(-slope, 1.0));
          vec3 l = normalize(vec3(-0.5, 0.6, 0.65));
          float diffuse = clamp(dot(n, l), 0.0, 1.0);
          float spec = pow(clamp(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 28.0);
          col = mix(col, min(col, vec3(1.2)) * (0.12 + diffuse), uMetaballsShine * edge);
          col += vec3(1.0) * spec * uSurfShine * uMetaballsShine * edge * 1.2;
        }
        if (uMetaballsCores > 0.001) {
          vec3 coreCol = palette(t * 0.1 + 0.6);
          float coreAmt = clamp(core, 0.0, 1.0) * uMetaballsCores;
          col = mix(col, coreCol * 0.25, smoothstep(0.0, 0.5, coreAmt) * 0.85);
          col += (coreCol + 0.5) * pow(coreAmt, 3.0) * 1.6;
        }

        float gray = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(gray), col, uSaturation);

        gl_FragColor = vec4(keepColor(col), 1.0);
      }
    `,
  },

  wormhole: {
    label: 'Wormhole',
    uniforms: {
      ...SHADER_UNIFORM_TEMPLATES.wormhole,
      uWormholeShape: { ...choice(0, 'Tunnel shape', ['Round', 'Square', 'Triangle', 'Hexagon', 'Flower']), help: 'The outline of the tunnel walls. Round is the normal look.' },
      uWormholeTint: { ...pct(45, 0, 1), label: 'Tint strength', help: 'How far the Tint color pulls all other colors along. 0 is not at all, 100 leaves almost only that color.' },
      uWormholeSpin: { ...center(50, -1, 1), label: 'Spin', help: 'Turns the whole tunnel left or right. Middle = no extra spin.' },
      uWormholeStars: { ...pct(0, 0, 1), label: 'Star streaks', help: 'Streaks of light rush past, like flying at warp speed. 0 = none.' },
      uWormholeRings: { ...pct(0, 0, 1), label: 'Light rings', help: 'Bright rings fly toward you down the tunnel. 0 = none.' },
      uWormholeHole: { ...pct(0, 0, 1), label: 'Black hole', help: 'Puts a dark hole at the far end of the tunnel. 0 = no hole.' },
      uWormholeRainbow: { ...pct(0, 0, 1), label: 'Rainbow walls', help: 'Spreads more palette colors around the tunnel walls. 0 = normal colors.' },
    },
    vertex: FLAT_VERTEX,
    fragment: /* glsl */ `
      ${LOOK_UNIFORMS}
      uniform float uSpeed;
      uniform float uScale;
      uniform float uComplexity;
      uniform float uChevrons;
      uniform float uRingSize;
      uniform float uRingWidth;
      uniform float uTunnelDepth;
      uniform float uSwirl;
      uniform float uNoise;
      uniform float uHorizonGlow;
      uniform float uChevronGlow;
      uniform float uLineThickness;
      uniform float uTrailShape;
      uniform float uHueShift;
      uniform float uColorSpeed;
      uniform float uColorSpread;
      uniform float uTintRed;
      uniform float uTintGreen;
      uniform float uTintBlue;
      uniform float uWormholeShape;
      uniform float uWormholeSpin;
      uniform float uWormholeTint;
      uniform float uWormholeStars;
      uniform float uWormholeRings;
      uniform float uWormholeHole;
      uniform float uWormholeRainbow;
      uniform float uObjectScale;
      uniform vec2 uResolution;

      varying vec2 vUv;

      mat2 rot(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, -s, s, c);
      }

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.55;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p = rot(0.55) * p * 2.05 + 1.7;
          amp *= 0.5;
        }
        return v;
      }

      ${PALETTE_UNIFORMS}
      ${PALETTE_FN}
      ${LIFE_GLSL}
      vec3 paletteBase(float t) {
        return namedPalette(t + uHueShift, uPalette);
      }

      vec3 palette(float t) {
        vec3 tint = vec3(uTintRed, uTintGreen, uTintBlue);
        vec3 ink = paletteBase(t);
        float tintAmt = clamp(max(tint.r, max(tint.g, tint.b)), 0.0, 1.0);
        return mix(ink, ink * tint, tintAmt * uWormholeTint);
      }

      float cellRand(vec2 id) {
        return hash(id * 17.3 + vec2(3.7, 9.1));
      }

      float sdCircle(vec2 p, float r) {
        return length(p) - r;
      }

      float sdBox(vec2 p, vec2 b) {
        vec2 q = abs(p) - b;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      }

      float sdTri(vec2 p, float r) {
        p.y += r * 0.32;
        return max(abs(p.x) * 0.866025 + p.y * 0.5, -p.y * 1.05) - r;
      }

      float sdHex(vec2 p, float r) {
        vec2 q = abs(p);
        return max(q.x * 0.866025 + q.y * 0.5, q.y) - r;
      }

      float sdDiamond(vec2 p, float r) {
        return sdBox(rot(0.785398) * p, vec2(r * 0.82));
      }

      float sdStar(vec2 p, float r) {
        float a = atan(p.y, p.x);
        float s = r * (0.52 + 0.48 * cos(a * 5.0));
        return length(p) - s;
      }

      float softStamp(float d, float edge, float soft) {
        return smoothstep(edge, -soft, d);
      }

      float shapeStamp(vec2 p, float sid, float rnd) {
        p = rot(rnd * 6.28318) * p;
        float sz = 0.1 + rnd * 0.11;

        if (sid < 0.5) {
          float d = sdCircle(p, sz);
          d = min(d, sdCircle(p - vec2(sz * 0.55, 0.0), sz * 0.62));
          d = min(d, sdCircle(p + vec2(sz * 0.3, sz * 0.35), sz * 0.5));
          return softStamp(d, 0.1, 0.08);
        }
        if (sid < 1.5) {
          return softStamp(sdCircle(p, sz * 0.95), 0.05, 0.04);
        }
        if (sid < 2.5) {
          float d = sdCircle(p, sz * 0.35);
          d = min(d, sdTri(p, sz * 0.9));
          d = min(d, sdCircle(p + vec2(sz * 0.45, -sz * 0.2), sz * 0.22));
          return softStamp(d, 0.06, 0.04);
        }
        if (sid < 3.5) {
          return softStamp(sdTri(p, sz * 1.05), 0.05, 0.03);
        }
        if (sid < 4.5) {
          return softStamp(sdHex(p, sz * 0.88), 0.05, 0.03);
        }
        if (sid < 5.5) {
          float spiral = sin(atan(p.y, p.x) * 3.0 + length(p) * 14.0);
          float d = sdCircle(p, sz * 0.55 + spiral * sz * 0.08);
          d = min(d, sdCircle(p, sz * 0.2));
          return softStamp(d, 0.05, 0.035);
        }
        if (sid < 6.5) {
          vec2 q = floor(p / (sz * 0.42)) * (sz * 0.42);
          vec2 lp = p - q - sz * 0.21;
          return softStamp(sdBox(lp, vec2(sz * 0.2)), 0.02, 0.01);
        }
        if (sid < 7.5) {
          vec2 q = p;
          q.x += step(0.0, sin(p.y * 40.0 + rnd * 12.0)) * sz * 0.15;
          float d = sdBox(q, vec2(sz * 0.75, sz * 0.22));
          d = min(d, sdBox(rot(1.1) * q, vec2(sz * 0.35, sz * 0.12)));
          return softStamp(d, 0.03, 0.015);
        }
        if (sid < 8.5) {
          float d = min(sdBox(p, vec2(sz * 1.1, sz * 0.07)), sdBox(p, vec2(sz * 0.07, sz * 1.1)));
          d = min(d, sdCircle(p, sz * 0.16));
          return softStamp(d, 0.025, 0.012);
        }
        if (sid < 9.5) {
          return softStamp(sdDiamond(p, sz * 0.95), 0.04, 0.02);
        }
        if (sid < 10.5) {
          return softStamp(sdStar(p, sz * 0.92), 0.04, 0.025);
        }
        float smear = sdCircle(p, sz * 0.75);
        smear = min(smear, sdCircle(p - vec2(sz * 0.5, 0.0), sz * 0.45));
        return softStamp(smear, 0.12, 0.09);
      }

      float organicField(vec2 tdir, float z) {
        vec2 gv = vec2(tdir.x * 3.4 + tdir.y * 2.0, z * 0.38) * 1.35;
        vec2 id = floor(gv);
        vec2 f = fract(gv);
        float md = 1.0;
        // Only the web's nearest 0.38 shows, so the cells on the far sides can't matter.
        vec2 side = step(0.5, f) - 1.0;
        for (int j = 0; j < 2; j++) {
          for (int i = 0; i < 2; i++) {
            vec2 g = side + vec2(float(i), float(j));
            vec2 o = vec2(cellRand(id + g), cellRand(id + g + 2.7));
            float d = length(g + o - f);
            md = min(md, d);
          }
        }
        float web = smoothstep(0.38, 0.06, md);
        float mist = pow(fbm(vec2(tdir.x * 2.2 + z * 0.15, z * 0.55)), 1.6);
        return max(web * 0.55, mist * 0.45);
      }

      float stampField(vec2 tdir, float z, float sid, float density) {
        vec2 gv = vec2(tdir.x * 4.0 + tdir.y * 2.5, z * density);
        float m = 0.0;
        // All shapes but the pixels stay inside their own cell.
        int reach = sid > 5.5 && sid < 6.5 ? 1 : 0;
        for (int j = -reach; j <= reach; j++) {
          for (int i = -reach; i <= reach; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 id = floor(gv) + g;
            vec2 f = gv - id - 0.5;
            vec2 off = vec2(cellRand(id), cellRand(id + 3.3)) - 0.5;
            vec2 p = (f - off * 0.34) * 2.1;
            float rnd = cellRand(id + 9.9);
            m = max(m, shapeStamp(p, sid, rnd));
          }
        }
        return m;
      }

      float trailMask(vec2 tdir, float depth, float travel, float shapeId) {
        float sid = floor(shapeId + 0.5);
        float z = depth * 9.0 - travel * 1.5;
        float density = (0.34 + uRingWidth * 0.1) * max(uObjectScale, 0.05);

        if (sid < 0.5) {
          return organicField(tdir, z);
        }
        if (sid < 1.5) {
          float mist = fbm(vec2(tdir.x * 2.8 + z * 0.2, z * 0.62));
          mist += fbm(vec2(tdir.y * 3.2 - z * 0.18, z * 0.48)) * 0.65;
          return pow(mist, 1.35) * 0.85;
        }
        return stampField(tdir, z, sid, density);
      }

      void main() {
        vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0) * clamp(2.0 / max(uZoom, 0.22), 0.1, 7.0);
        uv -= vec2(uPanX, uPanY);
        float t = uTime * (0.3 + uSpeed * 0.65);
        float travel = t * (0.55 + uTunnelDepth * 0.45);
        float wander = 0.16 + uHorizonGlow * 0.14 + uSwirl * 0.04;

        vec2 starPos = vec2(
          sin(t * 0.62) * wander + sin(t * 1.43 + 1.1) * wander * 0.5,
          cos(t * 0.53) * wander * 0.9 + cos(t * 1.17 + 0.6) * wander * 0.45
        );

        float roll = t * 0.22 + sin(t * 0.71) * 0.55 * uSwirl;
        float bend = sin(t * 0.41) * 0.22 * uSwirl + cos(t * 0.88) * 0.12 * uSwirl;

        vec2 rel = uv - starPos;
        rel += vec2(sin(t * 2.3 + travel), cos(t * 1.7)) * uNoise * 0.18;
        rel = rot(roll) * rel;
        rel.x += rel.y * bend;
        rel.y += rel.y * rel.y * sin(t * 0.57) * 0.1 * uSwirl;

        if (abs(uWormholeSpin) > 0.001) {
          rel = rot(t * uWormholeSpin * 1.5) * rel;
        }

        float r = length(rel) + 0.001;
        vec2 dir = rel / r;
        float wallAng = atan(rel.y, rel.x);
        float tunnelShape = floor(uWormholeShape + 0.5);
        if (tunnelShape > 0.5) {
          if (tunnelShape < 1.5) {
            r = max(abs(rel.x), abs(rel.y)) * 1.15 + 0.001;
          } else if (tunnelShape < 3.5) {
            float sides = tunnelShape < 2.5 ? 3.0 : 6.0;
            float sector = 6.2831853 / sides;
            float local = mod(wallAng + 1.5707963, sector) - sector * 0.5;
            r = r * cos(local) / cos(3.14159265 / sides) * 0.9 + 0.001;
          } else {
            r = r * (1.0 + 0.22 * sin(wallAng * 5.0 + t * 0.3)) + 0.001;
          }
        }
        float depth = travel - log(r + 0.06) * (0.85 + uRingSize * uScale * 0.55);

        float twistPhase = depth * uSwirl * 0.28 + t * uSwirl * 0.12;
        vec2 tdir = rot(twistPhase) * dir;
        float ribs = clamp(floor(uChevrons + 0.5), 4.0, 16.0);
        float stroke = max(uLineThickness, 0.05);
        float ribWave = 0.5 + 0.5 * cos(ribs * (tdir.x * 3.05 + tdir.y * 1.85));
        float rib = smoothstep(0.52 - uRingWidth * 0.12 * stroke, 0.98, ribWave);

        float flow = sin(depth * (4.5 + uComplexity * 1.8) + tdir.x * ribs * 0.35);
        flow = pow(flow * 0.5 + 0.5, 1.2 + uRingWidth * 0.35);

        float rings = (sin(depth * (2.8 + ribs * 0.15) - t * 0.4) * 0.5 + 0.5) * 0.1 * uRingWidth * stroke;

        vec2 np = vec2(tdir.x * (1.8 + uComplexity * 0.35), depth * (1.6 + uRingWidth * 0.4)) + uLifeKind * vec2(7.3, 3.9);
        float surface = fbm(np);
        float structure = mix(surface, rib, clamp(uChevronGlow * 0.6, 0.0, 1.0));
        structure = structure * flow + rings;

        float wallShade = 0.22 + smoothstep(0.03, 1.25, r) * 0.78;
        float distStar = length(uv - starPos);
        float centerGlow = exp(-distStar * (2.0 - uHorizonGlow * 0.32));
        float endLight = exp(-distStar * 10.0) * uHorizonGlow;

        float colorDrift = travel * 0.08 * (0.35 + uColorSpeed)
          + sin(t * (0.55 + uColorSpeed * 1.4) + tdir.x * 2.4 + tdir.y * 1.6) * 0.14 * uColorSpread;
        float colorPhase = colorLook(depth * 0.05, tdir, t * uColorSpeed, depth * 0.24 + structure * 0.72 + r * 0.38 + colorDrift + uHueShift);
        if (uWormholeRainbow > 0.001) {
          colorPhase += uWormholeRainbow * (0.7 * sin(wallAng * 3.0 + t * 0.3) + 0.3 * sin(depth * 0.8));
        }

        vec3 col = palette(colorPhase);
        col *= 0.28 + structure * 1.85 * wallShade;
        col = mix(col, palette(colorPhase + 0.38 + rib * 0.15), rib * uChevronGlow * 0.62 * flow);

        vec3 starCol = palette(travel * 0.1 + uHueShift + sin(t * 0.48) * 0.1);
        col += starCol * centerGlow * uHorizonGlow * 0.72;
        col += starCol * 1.25 * endLight * 0.55;

        if (uLifeOn > 0.5) {
          // Life cycle: first there is only the star. The tunnel opens around it, and falls back into it.
          float open = 0.12 + 2.4 * uLifeGrow * (1.0 - 0.95 * uLifeOld);
          float wall = smoothstep(open, open * 0.45, distStar - 0.15 * structure);
          col *= wall;
          col += starCol * exp(-abs(distStar - open * 0.75) * 9.0) * 0.5 * (1.0 - uLifeGrow * (1.0 - uLifeOld));
        }

        float streak = trailMask(tdir, depth, travel, uTrailShape);
        vec3 trailCol = palette(colorPhase + 0.22 + streak * 0.18);
        col += trailCol * streak * centerGlow * uBloom * 0.58;
        col += palette(colorPhase + 0.42) * pow(streak, 2.2) * centerGlow * uBloom * 0.28;

        if (uWormholeRings > 0.001) {
          float ringPos = fract(depth * 0.45) - 0.5;
          float lightRing = exp(-ringPos * ringPos * 160.0);
          col += (palette(colorPhase + 0.5) + 0.35) * lightRing * uWormholeRings * 1.5 * wallShade;
        }
        if (uWormholeStars > 0.001) {
          float lanes = wallAng * 0.1591549 * 140.0;
          float laneId = floor(lanes);
          float pick = hash(vec2(laneId, 7.3));
          float lane = 1.0 - smoothstep(0.08, 0.4, abs(fract(lanes) - 0.5));
          float dash = pow(fract(depth * 0.3 + pick * 13.0), 6.0);
          float starStreak = step(0.72, pick) * lane * dash * smoothstep(0.04, 0.5, r);
          col += mix(vec3(1.0), starCol, 0.35) * starStreak * uWormholeStars * 2.2;
        }
        if (uWormholeHole > 0.001) {
          float holeR = uWormholeHole * 0.35;
          col *= smoothstep(holeR * 0.7, holeR, distStar);
          float rim = distStar - holeR;
          col += starCol * exp(-rim * rim * 900.0) * uWormholeHole * 1.2;
        }

        float vignette = smoothstep(1.45, 0.25, r);
        col *= 0.32 + vignette * 0.68;

        float gray = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(gray), col, uSaturation);
        col *= uBrightness;
        col += palette(colorPhase + 0.5) * structure * uBloom * 0.14;

        gl_FragColor = vec4(keepColor(col), 1.0);
      }
    `,
  },

  layers: {
    label: 'Ripple Layers',
    uniforms: {
      ...SHADER_UNIFORM_TEMPLATES.layers,
      uLayersSpin: { ...pct(0, 0, 1), label: 'Layer spin', help: 'Each layer slowly turns at its own speed, so the patterns slide over each other. 0 = no turning.' },
      uLayersDrift: { ...pct(0, 0, 1), label: 'Layer drift', help: 'Layers float around in circles, off center from each other. 0 = all centered.' },
      uLayersSharp: { ...pct(0, 0, 1), label: 'Sharp bands', help: 'Turns the soft waves into crisp stripes with hard edges. 0 = soft.' },
      uLayersLines: { ...pct(0, 0, 1), label: 'Glow lines', help: 'Draws thin bright lines along the wave edges. 0 = none.' },
      uLayersBulge: { ...center(50, -1, 1), label: 'Bulge', help: 'Left pinches the middle in, right puffs it out like a fishbowl. Middle = flat.' },
      uLayersColorCycle: { ...pct(0, 0, 1), label: 'Color cycle', help: 'Rolls the colors through the palette over time. 0 = normal colors.' },
    },
    vertex: FLAT_VERTEX,
    fragment: /* glsl */ `
      ${LOOK_UNIFORMS}
      uniform float uSpeed;
      uniform float uScale;
      uniform float uComplexity;
      uniform float uPatternA;
      uniform float uPatternB;
      uniform float uPatternC;
      uniform float uLayerCount;
      uniform float uMix;
      uniform float uLayerScale;
      uniform float uSpeedOffset;
      uniform float uNoise;
      uniform float uObjectScale;
      uniform float uLayersSpin;
      uniform float uLayersDrift;
      uniform float uLayersSharp;
      uniform float uLayersLines;
      uniform float uLayersBulge;
      uniform float uLayersColorCycle;
      ${PALETTE_UNIFORMS}
      ${PALETTE_FN}
      ${LIFE_GLSL}

      varying vec2 vUv;

      float ripple(vec2 p, float t) {
        return sin(length(p) * 16.0 - t * 2.6);
      }

      float interference(vec2 p, float t) {
        vec2 a = p - vec2(0.32, 0.05);
        vec2 b = p + vec2(0.28, -0.08);
        return 0.5 * (sin(length(a) * 20.0 - t * 2.2) + sin(length(b) * 20.0 - t * 1.7));
      }

      float moire(vec2 p, float t) {
        return sin(p.x * 26.0 + t * 1.1) * sin(p.y * 24.0 - t * 0.9);
      }

      float spokes(vec2 p, float t) {
        float ang = atan(p.y, p.x);
        return sin(ang * 7.0 + t * 0.8) * sin(length(p) * 12.0 - t * 1.4);
      }

      float doubleSlit(vec2 p, float t) {
        float x = p.x * 22.0;
        float sinc = sin(x) / max(abs(x), 0.18);
        float envelope = sinc * sinc;
        float fringes = pow(cos(x * 1.65 + sin(t * 0.35) * 0.4), 2.0);
        float along = 0.55 + 0.45 * sin(p.y * 6.0 - t * 0.6);
        return envelope * fringes * along;
      }

      float singleSlit(vec2 p, float t) {
        float x = p.x * 14.0 + sin(t * 0.25) * 0.4;
        float sinc = sin(x) / max(abs(x), 0.16);
        return sinc * sinc * (0.6 + 0.4 * sin(p.y * 5.0 + t * 0.4));
      }

      float patternSignal(vec2 p, float t, float id) {
        float kind = floor(id + 0.5);
        if (kind < 0.5) return ripple(p, t);
        if (kind < 1.5) return doubleSlit(p, t) * 2.0 - 1.0;
        if (kind < 2.5) return singleSlit(p, t) * 2.0 - 1.0;
        if (kind < 3.5) return moire(p, t);
        if (kind < 4.5) return interference(p, t);
        return spokes(p, t);
      }

      void main() {
        vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0);
        uv -= vec2(uPanX, uPanY);
        uv *= clamp((2.1 / max(uZoom, 0.22)) / max(uScale * max(uObjectScale, 0.2), 0.15), 0.08, 8.0);
        float t = uTime;
        if (abs(uLayersBulge) > 0.001) {
          uv *= 1.0 - uLayersBulge * 0.65 * exp(-dot(uv, uv) * 0.5);
        }
        float count = clamp(floor(uLayerCount + 0.5), 2.0, 6.0);
        vec3 acc = vec3(0.0);
        float weightSum = 0.0;
        for (float i = 0.0; i < 6.0; i++) {
          if (i >= count) break;
          float fi = i;
          float lt = t * (1.0 + (0.15 + uSpeedOffset) * fi);
          vec2 lp = uv * (1.0 + uLayerScale * fi);
          if (uLifeKind > 0.5) {
            // Another seed or life: the sheets lie at other angles, and a little apart.
            float ka = uLifeKind * 2.4 + fi * uLifeKind * 1.1;
            lp = mat2(cos(ka), sin(ka), -sin(ka), cos(ka)) * lp + 0.22 * vec2(sin(ka * 1.7 + fi), cos(ka * 2.3 + fi * 2.0));
          }
          if (uLayersSpin > 0.001) {
            float la = uLayersSpin * 2.5 * sin(t * 0.15 * (fi + 1.0) + fi * 1.7);
            float lc = cos(la), ls = sin(la);
            lp = vec2(lp.x * lc - lp.y * ls, lp.x * ls + lp.y * lc);
          }
          if (uLayersDrift > 0.001) {
            lp += vec2(cos(t * 0.3 * (1.0 + fi * 0.3) + fi * 2.1), sin(t * 0.37 * (1.0 + fi * 0.25) + fi * 1.3)) * uLayersDrift * 0.4;
          }
          lp += vec2(sin(lp.y * 8.0 + lt), cos(lp.x * 8.0 - lt)) * uNoise * 0.08;
          float slot = mod(fi, 3.0);
          float patternId = uPatternA;
          if (slot > 0.5 && slot < 1.5) patternId = uPatternB;
          else if (slot > 1.5) patternId = uPatternC;
          float sig = patternSignal(lp, lt, patternId);
          float band = smoothstep(0.05, 0.82, sig * 0.5 + 0.5);
          if (uLayersSharp > 0.001) {
            band = mix(band, smoothstep(0.46, 0.54, band), uLayersSharp);
          }
          float layerHue = fi * 0.37 + band * 0.9 + lt * 0.08 + uComplexity * 0.05;
          if (uLayersColorCycle > 0.001) {
            layerHue += t * uLayersColorCycle * 0.3;
          }
          vec3 ink = namedPalette(colorLook(fi / count, lp, lt, layerHue), uPalette);
          float fade = mix(1.0, 1.0 / (fi + 1.0), clamp(uMix, 0.0, 1.0));
          float whole = fade;
          if (uLifeOn > 0.5) {
            // Life cycle: one sheet after another spreads out from the middle, and the last one goes first.
            float part = lifePart(fi / count, 1.0 - fi / count);
            float far = length((vUv - 0.5) * vec2(uAspect, 1.0)) + 0.1 * sig;
            float reach = i < 0.5 ? max(part * 1.4, 0.12) : part * 1.4;
            fade *= smoothstep(reach, reach - 0.12, far);
          }
          acc += ink * (0.15 + band * 1.35) * fade;
          if (uLayersLines > 0.001) {
            float edgeLine = 1.0 - smoothstep(0.0, 0.14, abs(sig));
            acc += (ink + 0.45) * edgeLine * uLayersLines * 1.8 * fade;
          }
          weightSum += whole;
        }
        vec3 col = acc / max(weightSum, 0.001);
        float gray = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(gray), col, uSaturation);
        col *= uBrightness;
        col += col * uBloom * 0.22;
        gl_FragColor = vec4(keepColor(col), 1.0);
      }
    `,
  },
};

for (const [id, shader] of Object.entries(SHADERS)) tagModeExtras(id, shader.uniforms);

export const SHADER_IDS = Object.keys(SHADERS);

export function getShaderLabel(shaderId) {
  if (!shaderId) return 'Shader';
  const shader = SHADERS[shaderId];
  return shader?.label ?? shaderId.charAt(0).toUpperCase() + shaderId.slice(1);
}

/** Families in the visual lists. The ◀ ▶ order follows this too; a visual that is not here comes last, under More. */
export const VISUAL_GROUPS = [
  ['Lines & threads', ['spocks', 'spiro', 'knot', 'lace', 'ribbons', 'starspin', 'flow']],
  ['Patterns', ['kaleido', 'mandala', 'layers', 'fractals', 'illusions', 'coderain']],
  ['Places to travel through', ['wormhole', 'tunnel', 'mirrors', 'blocks', 'cave']],
  ['Nature & scenes', ['aurora', 'fireworks', 'particles', 'rain', 'jelly', 'smoke']],
  ['Solarpunk', ['skygarden', 'sunwindow', 'gardentown']],
  ['Scenery to put on top', ['landscape', 'city', 'water']],
  ['Liquid & living', ['metaballs', 'marble', 'reaction', 'life', 'cyclic']],
  ['Objects & crystals', ['orb', 'gears', 'frost', 'gem']],
  ['Music', ['spectrum']],
];

export const SCENERY = new Set(['landscape', 'city', 'water']);

/** The visuals that can carry a picture by themselves: shows and random picks leave the scenery out. */
export const SHOW_IDS = () => SHADER_IDS.filter((id) => !SCENERY.has(id));

/** Put the visuals in family order. The first one stays first: the site starts on it. */
export function sortShaderIds() {
  const order = VISUAL_GROUPS.flatMap(([, ids]) => ids);
  const at = (id) => (order.includes(id) ? order.indexOf(id) : order.length);
  SHADER_IDS.sort((a, b) => at(a) - at(b));
}

export function getShaderChoices() {
  const choices = {};
  for (const id of SHADER_IDS) {
    choices[getShaderLabel(id)] = id;
  }
  return choices;
}

/** Give a list of visuals (a <select> in getShaderChoices order) its family headings. */
export function groupVisualList(select) {
  const options = [...select.options];
  const byId = new Map(options.map((option, index) => [SHADER_IDS[index], option]));
  const picked = select.selectedIndex;
  const known = new Set(VISUAL_GROUPS.flatMap(([, ids]) => ids));
  const families = [...VISUAL_GROUPS, ['More', SHADER_IDS.filter((id) => !known.has(id))]];
  for (const [name, ids] of families) {
    const own = ids.map((id) => byId.get(id)).filter(Boolean);
    if (!own.length) continue;
    const family = document.createElement('optgroup');
    family.label = name;
    family.append(...own);
    select.append(family);
  }
  select.selectedIndex = picked;
}

export { BACKGROUND_UNIFORMS, CAMERA_UNIFORMS, DEPTH_UNIFORMS, FILTER_UNIFORMS, GLOBAL_UNIFORMS, MIRROR_UNIFORMS, POST_UNIFORMS };
