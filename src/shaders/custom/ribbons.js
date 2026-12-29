import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

export default {
  id: 'ribbons',
  label: 'Ribbons',
  uniforms: {
    uRibbonsStripes: {
      ...pct(0, 0, 1), label: 'Stripes',
      help: 'Cuts each ribbon into moving stripes, like a candy cane. More = deeper gaps. 0 = smooth ribbons.',
    },
    uRibbonsShimmer: {
      ...pct(0, 0, 1), label: 'Shimmer',
      help: 'Bright flashes of light run along the ribbons, like light catching silk. 0 = off.',
    },
    uRibbonsSparkle: {
      ...pct(0, 0, 1), label: 'Sparkles',
      help: 'Little twinkling sparkles glitter along and around the ribbons. 0 = off.',
    },
    uRibbonsRainbow: {
      ...pct(0, 0, 1), label: 'Rainbow along',
      help: 'Each ribbon changes color along its length instead of being one color. 0 = off.',
    },
    uRibbonsRipple: {
      ...pct(0, 0, 1), label: 'Ripples',
      help: 'Adds ripples that run along each ribbon, like a flag in the wind. 0 = smooth.',
    },
    uRibbonsEcho: {
      ...pct(0, 0, 1), label: 'Echo trail',
      help: 'Adds a faint copy of each ribbon that follows a moment behind it. 0 = off. Uses a little more power.',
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
    uniform float uSpeed;
    uniform float uScale;
    uniform float uComplexity;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uRibbonCount;
    uniform float uThickness;
    uniform float uTwistAmount;
    uniform float uWave;
    uniform float uGlow;
    uniform float uSpread;
    uniform float uAngle;
    uniform float uRibbonShape;
    uniform float uSpinPattern;
    uniform float uNoise;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uAspect;
    uniform float uPalette;
    uniform float uShapeWaves;
    uniform float uShapeCurl;
    uniform float uShapeTaper;
    uniform float uShapeSharp;
    uniform float uShapeVariety;
    uniform float uRibbonsStripes;
    uniform float uRibbonsShimmer;
    uniform float uRibbonsSparkle;
    uniform float uRibbonsRainbow;
    uniform float uRibbonsRipple;
    uniform float uRibbonsEcho;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
    }

    float strokeW(float d, float w) {
      float line = w / (abs(d) + 0.002);
      float glow = exp(-abs(d) * (18.0 + (1.0 - uGlow) * 16.0)) * (0.25 + uGlow * 0.55);
      return line + glow;
    }

    float stroke(float d) {
      return strokeW(d, uThickness);
    }

    // Sharpness pushes a -1..1 wave from a round sine toward flat-topped, squarer bends.
    float sharpen(float w) {
      if (uShapeSharp <= 0.0) return w;
      return mix(w, sign(w) * sqrt(sqrt(abs(w))), uShapeSharp);
    }

    // Shapes 0-4 are the original drawings and stay exactly as they were.
    // 5 zigzag, 6 lens, 7 spiral, 8 silk band, 9 braid.
    float ribbon(vec2 p, float phase, float t, float shapeId, float freqMul, float ampMul) {
      float freq = 4.0 * uComplexity * uShapeWaves * freqMul;
      float wave = sharpen(sin(p.x * freq + t * 1.6 + phase * 3.0));
      wave += sin(p.x * 11.0 * uShapeWaves + t * 2.4 + phase) * uNoise * 0.65;
      float amp = (0.18 + uWave * 0.45) * max(uScale, 0.2) * ampMul;
      float shape = floor(shapeId + 0.5);
      // Taper: the line swells and pinches along its length.
      float w = uThickness;
      if (uShapeTaper > 0.0) {
        w *= mix(1.0, 0.12 + 0.88 * (0.5 + 0.5 * sin(p.x * 2.3 + phase * 2.0 + t * 0.4)), uShapeTaper);
      }
      if (shape < 0.5) {
        return strokeW(p.y - wave * amp, w);
      }
      if (shape < 1.5) {
        float radius = 0.28 + 0.22 * sin(phase) + wave * amp * 0.35;
        return strokeW(length(p) - radius, w);
      }
      if (shape < 2.5) {
        return strokeW(abs(p.y) - abs(p.x) * (0.25 + uWave * 0.35) - wave * amp * 0.2, w);
      }
      if (shape < 3.5) {
        float a = strokeW(p.y - wave * amp, w);
        float b = strokeW(p.y - sharpen(sin(p.x * freq + t * 1.6 + phase * 3.0 + 1.7)) * amp, w);
        return max(a, b);
      }
      if (shape < 4.5) {
        float along = fract(p.x * (2.0 + uComplexity) * uShapeWaves * freqMul + t * 0.35 + phase);
        float bead = length(vec2(along - 0.5, p.y - wave * amp * 0.45));
        return stroke(bead - (0.04 + w));
      }
      if (shape < 5.5) {
        // Zigzag: a triangle wave with softened corners.
        float x = p.x * freq * 0.5 / 3.14159 + t * 0.25 + phase;
        float tri = abs(fract(x) * 2.0 - 1.0) * 2.0 - 1.0;
        tri = mix(tri, sharpen(tri), 0.5);
        return strokeW(p.y - (tri * 0.9 + wave * 0.15) * amp, w);
      }
      if (shape < 6.5) {
        // Lens: the wave swells and pinches into a chain of long leaf shapes.
        float env = sin(p.x * freq * 0.25 + t * 0.5 + phase);
        return strokeW(p.y - wave * amp * env * 1.3, w);
      }
      if (shape < 7.5) {
        // Spiral: an open spiral arm that unwinds outward, with the wave riding along it.
        float r = length(p);
        float a = atan(p.y, p.x);
        float pitch = 0.16 + uWave * 0.22;
        float u = (r - wave * amp * 0.12) / pitch - a / 6.28318 - t * 0.08 - phase * 0.1;
        float d = (fract(u) - 0.5) * pitch;
        return strokeW(d, w) * smoothstep(0.02, 0.12, r) * smoothstep(1.6, 0.5, r);
      }
      if (shape < 8.5) {
        // Silk band: two edges of a flat ribbon that turns over as it travels, with a soft fill.
        float c = p.y - wave * amp;
        float hw = (0.06 + uWave * 0.12) * max(uScale, 0.2) * cos(p.x * freq * 0.35 + t * 0.9 + phase);
        float edges = max(strokeW(c - hw, w * 0.8), strokeW(c + hw, w * 0.8));
        float fill = smoothstep(abs(hw) + 0.01, abs(hw) * 0.4, abs(c)) * 0.22;
        return edges + fill;
      }
      // Braid: three strands woven around one path.
      float c = p.y - wave * amp * 0.6;
      float bx = p.x * freq * 0.8 + t * 1.2 + phase;
      float bAmp = (0.08 + uWave * 0.16) * max(uScale, 0.2);
      float s0 = strokeW(c - sin(bx) * bAmp, w * 0.75);
      float s1 = strokeW(c - sin(bx + 2.0944) * bAmp, w * 0.75);
      float s2 = strokeW(c - sin(bx + 4.1888) * bAmp, w * 0.75);
      return max(s0, max(s1, s2));
    }

    float hash21(vec2 q) {
      return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0) * clamp(2.4 / max(uZoom, 0.04), 0.24, 32.5);
      uv -= vec2(uPanX, uPanY);
      float t = uTime;
      vec3 col = vec3(0.0);
      float count = max(uRibbonCount, 1.0);
      float spinMode = floor(uSpinPattern + 0.5);

      for (float i = 0.0; i < 10.0; i++) {
        if (i >= uRibbonCount) break;
        float fi = i + 1.0;
        float phase = fi * 1.618;
        float spin = t * (0.15 + uTwistAmount * 0.22);
        float ang = (fi - (count + 1.0) * 0.5) * uAngle;
        vec2 p = uv;
        float breathe = 1.0;
        if (spinMode < 0.5) {
          ang += spin + phase * 0.2;
        } else if (spinMode < 1.5) {
          ang += spin * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.2);
        } else if (spinMode < 2.5) {
          ang += spin + length(uv) * (0.4 + uTwistAmount);
        } else if (spinMode < 3.5) {
          breathe = 0.72 + 0.38 * sin(t * (0.6 + uSpeed * 0.15) + phase);
          ang += spin * 0.35;
        } else {
          ang += spin;
          ang = abs(mod(ang + 3.14159, 6.28318) - 3.14159);
        }
        p = rot(ang) * p;
        p *= breathe;
        p.x += sin(t * 0.55 + fi + uLifeKind) * 0.22 * (spinMode < 2.5 ? 1.0 : 0.35);
        p.y += (fi - (count + 1.0) * 0.5) * uSpread * 0.16;
        // Variety gives each ribbon its own wave count, height and curl.
        float freqMul = 1.0;
        float ampMul = 1.0;
        float curl = uShapeCurl;
        if (uShapeVariety > 0.0) {
          float h1 = fract(sin(fi * 12.9898) * 43758.5453) - 0.5;
          float h2 = fract(sin(fi * 78.233) * 12543.137) - 0.5;
          freqMul += h1 * uShapeVariety * 1.2;
          ampMul += h2 * uShapeVariety * 1.4;
          curl += h1 * uShapeVariety * 0.8;
        }
        // Curl bends the ribbon into an arc.
        p.y -= curl * p.x * p.x * 0.6;
        if (uRibbonsRipple > 0.001) p.y += sin(p.x * 7.0 - t * 1.4 + phase) * 0.4 * uRibbonsRipple;
        float grown = 1.0;
        if (uLifeOn > 0.5) {
          // Life cycle: one after another they grow out of the middle, and shorten again.
          float order = fract(fi * 0.618034 + 0.2);
          float part = i < 0.5 ? max(lifePart(0.0, 1.0), 0.05) : lifePart(order, 1.0 - order);
          float reach = part * 1.25;
          float far = length((vUv - 0.5) * vec2(uAspect, 1.0));
          grown = smoothstep(reach, reach * 0.8, far) * smoothstep(0.0, 0.1, part) * mix(0.5, 1.0, part);
          if (grown <= 0.0) continue;
          grown *= 1.0 + 2.5 * smoothstep(0.1, 0.0, abs(far - reach * 0.9)) * (1.0 - part); // the growing tip is brightest
        }
        float r = ribbon(p, phase, t, uRibbonShape, freqMul, ampMul) * grown;
        float hue = colorLook(fi / 10.0, p, t * 0.2, fi * 0.17 + t * 0.16);
        if (uRibbonsRainbow > 0.001) hue += uRibbonsRainbow * (p.x * 0.45 + t * 0.05);
        vec3 ink = namedPalette(hue, uPalette);
        if (uRibbonsEcho > 0.001) {
          float e = ribbon(p, phase, t - 0.7, uRibbonShape, freqMul, ampMul);
          col += ink * min(e, 6.0) * uRibbonsEcho * 0.35 * grown;
        }
        if (uRibbonsStripes > 0.001) {
          float st = smoothstep(0.3, 0.7, 0.5 + 0.5 * sin(p.x * 16.0 - t * 2.2 + phase));
          r *= mix(1.0, 0.08 + 0.92 * st, uRibbonsStripes);
        }
        if (uRibbonsShimmer > 0.001) {
          float sh = pow(0.5 + 0.5 * sin(p.x * 2.6 - t * 1.6 + phase * 2.0), 6.0);
          r *= 1.0 + uRibbonsShimmer * 2.2 * sh;
        }
        col += ink * r;
        if (uRibbonsSparkle > 0.001) {
          // Twinkling four-point glints scattered in the glow around each ribbon.
          vec2 g = p * 10.0 + fi * 3.7;
          vec2 cell = floor(g);
          float hs = hash21(cell);
          float tw = pow(0.5 + 0.5 * sin(t * (2.5 + hs * 4.0) + hs * 40.0), 4.0);
          vec2 f = fract(g) - 0.5 - (vec2(hash21(cell + 7.1), hash21(cell + 3.3)) - 0.5) * 0.4;
          float glint = smoothstep(0.22, 0.0, length(f)) + smoothstep(0.03, 0.0, abs(f.x)) * smoothstep(0.4, 0.0, abs(f.y)) + smoothstep(0.03, 0.0, abs(f.y)) * smoothstep(0.4, 0.0, abs(f.x));
          float near = smoothstep(0.15, 0.6, r) * (1.0 - smoothstep(4.0, 9.0, r));
          col += mix(ink, vec3(1.0), 0.6) * step(0.55, hs) * glint * tw * near * uRibbonsSparkle * 3.0;
        }
      }

      col *= uBrightness * 1.15;
      col += col * uBloom * 0.4;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);

      gl_FragColor = vec4(keepColor(col), 1.0);
    }
  `,
};
