import { Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry } from 'three';
import { LIFE_GLSL } from '../../lifeCycle.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { center, count, pct } from '../../uniformSpecs.js';
import { GALAXY_ROLE_GLSL } from '../../galaxies.js';
import { THING_TURNS } from '../../turning.js';
import { GRAIN_GLSL, MOST, particleCount, SIDE } from '../../particleSim.js';

// Particles: thousands of real particles that remember where they were. src/particleSim.js moves
// them; this draws each one as a small square, stretched along the way it flies.

function buildGeometry() {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 1, 3, 2]);
  geometry.setAttribute('aId', new InstancedBufferAttribute(new Float32Array(MOST).map((_, i) => i), 1));
  geometry.instanceCount = 0;
  return geometry;
}

export default {
  id: 'particles',
  label: 'Particles',
  simulation: 'particles',
  particles: buildGeometry,
  fed: ['uWhere', 'uMove', 'uGrainSeed', 'uYaw', 'uPitch', 'uRoll', 'uHandTurn', 'uFit', 'uMids', 'uHeart', 'uJets', 'uDusty'],
  frame(u, _step, geometry, lite) {
    geometry.instanceCount = particleCount(u.uGrains.value, lite);
  },
  uniforms: {
    ...THING_TURNS,
    uParticlesArms: {
      ...count(3, 1, 8), label: 'Arms',
      help: 'Galaxy: how many arms it has. A Barred spiral has 2, 4, 6 or 8; Feathery gets more feathers and Wheel more spokes.',
    },
    uParticlesWind: {
      ...center(50, 0.3, 1.7), label: 'Winding',
      help: 'Galaxy: how tightly the arms are rolled up. Low is wide open, high goes round and round.',
    },
    uParticlesView: {
      ...center(50, -1, 1), label: 'Seen from',
      help: 'Galaxy: low looks straight down on it, high sees it from the side, as a thin line. 50 = as this galaxy looks best.',
    },
    uParticlesNatural: {
      ...pct(0, 0, 1), label: 'Real star colors',
      help: 'Galaxy: old golden stars in the middle and young blue ones in the arms, as in photos from space. 0 = the colors of the palette.',
    },
    uParticlesClouds: {
      ...pct(0, 0, 1), label: 'Glowing clouds',
      help: 'Galaxy: soft clouds in the arms, where new stars are born. Pink with Real star colors. 0 = none.',
    },
    uParticlesDust: {
      ...pct(0, 0, 1), label: 'Dark dust',
      help: 'Galaxy: dark lanes of dust along the arms that hide the stars behind them. 0 = none. A Star ball has no dust.',
    },
    uParticlesFar: {
      ...pct(0, 0, 1), label: 'Far stars',
      help: 'A still sky of tiny stars and other galaxies, far away behind the particles. 0 = plain black.',
    },
    uParticlesTwinkle: {
      ...pct(0, 0, 1), label: 'Twinkle',
      help: 'Each particle gets brighter and darker on its own. 0 = steady light.',
    },
    uParticlesHeat: {
      ...pct(0, 0, 1), label: 'Color by speed',
      help: 'Fast particles take on another color than slow ones, so every push shows. 0 = off.',
    },
    uParticlesBlur: {
      ...pct(0, 0, 1), label: 'Camera blur',
      help: 'Particles that are nearer or farther than the middle turn into big soft circles, as with a camera lens. 0 = all sharp.',
    },
    uParticlesBursts: {
      ...pct(0, 0, 1), label: 'Bursts',
      help: 'Now and then a burst somewhere in the picture blows the particles apart. Higher = more often and stronger. Calm switches it off.',
    },
    uParticlesBeat: {
      ...pct(0, 0, 1), label: 'Jump on the beat',
      help: 'Every beat of the music pushes the particles outward. Needs Music Mode. Calm switches it off.',
    },
    uParticlesPointer: {
      ...center(50, -1, 1), label: 'Mouse pull',
      help: 'The mouse pointer pulls particles toward it (above 50) or pushes them away (below 50). 50 = off.',
    },
  },
  vertex: /* glsl */ `
    precision highp sampler2D;
    attribute float aId;
    uniform sampler2D uWhere;
    uniform sampler2D uMove;
    uniform float uYaw;
    uniform float uPitch;
    uniform float uRoll;
    uniform mat3 uHandTurn;
    uniform vec4 uMids;
    uniform float uHeart;
    uniform float uJets;
    uniform float uDusty; // 0 in a Star ball
    uniform float uParticlesNatural;
    uniform float uParticlesFar;
    uniform float uFit;
    uniform float uTime;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uAspect;
    uniform vec2 uResolution;
    uniform float uPalette;
    uniform float uGlow;
    uniform float uDance;
    uniform float uGrainLook;
    uniform float uGrainSize;
    uniform float uGrainMix;
    uniform float uGrainTail;
    uniform float uParticlesTwinkle;
    uniform float uParticlesHeat;
    uniform float uParticlesBlur;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    ${GRAIN_GLSL}
    ${GALAXY_ROLE_GLSL}

    varying vec4 vInk;  // color, and how sharp the edge is (below 0: dark dust)
    varying vec4 vSpot; // where in the particle, half its length, how far the glow reaches (all in radii)

    void main() {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vInk = vec4(0.0);
      vSpot = vec4(0.0);
      ivec2 at = ivec2(mod(aId, ${SIDE}.0), floor(aId / ${SIDE}.0));
      vec4 where = texelFetch(uWhere, at, 0);
      vec4 move = texelFetch(uMove, at, 0);
      vec4 r = grainRandom(aId, 0.0);
      vec4 r2 = grainRandom(aId, 1.0);

      float shine = 1.0;
      bool galaxy = uDance > 0.5 && uDance < 1.5;
      vec4 q = vec4(0.5);
      float role = 0.0;
      if (galaxy || uParticlesFar > 0.001) q = grainRandom(aId, 2.0);
      if (galaxy) role = galaxyRole(q);
      bool distant = q.z < 0.12 * uParticlesFar;
      if (distant) role = 0.0;
      if (uLifeOn > 0.5) {
        // Life cycle: a pinch of dust in the middle that flies apart. In the end they sink and settle.
        float out1 = lifeBorn(0.9 * r2.y);
        where.xyz = mix(where.xyz / (0.15 + length(where.xyz)) * (0.03 + 0.14 * r2.w), where.xyz, out1 * out1);
        float down = lifeGone(r2.x);
        where.y = mix(where.y, -0.4 + 0.05 * r2.y * r2.y, down * down);
        shine = 1.0 - 0.25 * down;
      }

      mat3 turn = uHandTurn * viewStand(vec3(uYaw, uPitch, uRoll));
      vec3 turned = turn * where.xyz;
      if (turned.z > 2.0 && !distant) return;
      vec3 head = onScreen(turned);
      if (distant) { // hangs still, whatever the galaxy does, and hardly moves with zoom and pan
        vec2 at = (r2.yx - 0.5) * vec2(uAspect, 1.0) * 1.3 * pow(max(uZoom, 0.1), -0.75);
        head = vec3((at - vec2(uPanX, uPanY) * 0.04) / uFit, 0.8);
        turned = vec3(0.0);
        move = vec4(0.0);
      }

      // Particles that come and go (Currents, Fountain, Tornado) fade in and out.
      if (!distant && (uDance < 0.5 || (uDance > 1.5 && uDance < 3.5))) shine *= smoothstep(0.0, 0.1, where.w) * smoothstep(1.0, 0.75, where.w);
      if (uJets > 0.001 && role < 0.5 && r.z > 0.8 && !distant) shine *= mix(1.0, 2.2 * smoothstep(0.0, 0.05, where.w) * smoothstep(1.0, 0.3, where.w), uJets);
      // Farther ones are darker, and no two are equally bright: that keeps depth in a thick crowd.
      shine *= clamp(pow(head.z, 3.5), 0.12, 1.6) * (0.4 + 0.75 * r2.w) * (1.0 + 0.8 * move.w);
      if (uParticlesTwinkle > 0.001) {
        float wink = 0.5 + 0.5 * sin(uTime * (8.0 + 14.0 * r2.x) + r2.y * 6.2831853);
        shine *= mix(1.0, 0.12 + 1.7 * wink * wink * wink, uParticlesTwinkle);
      }

      // Most are small and a few are big; Big and small says how much they differ.
      float real = uGrainSize * mix(1.0, 0.45 + 2.6 * pow(r2.z, 5.0), uGrainMix) * head.z;
      float soft = 1.0;
      if (role > 1.5) { // dust: big, soft and dark
        real = (0.009 + 0.013 * r2.z) * head.z;
        shine = uDusty;
        soft = 0.15;
        // Seen from the side, only the dust in front of the middle is in the way.
        shine *= mix(1.0, smoothstep(-0.1, 0.04, turned.z), smoothstep(0.88, 0.97, length(turn[1].xy)));
      } else if (role > 0.5) { // clouds
        real = (0.012 + 0.022 * r2.z) * head.z;
        shine *= 0.17;
        soft = 0.1;
      }
      if (uParticlesBlur > 0.001) {
        float out1 = 1.0 + 26.0 * uParticlesBlur * max(abs(turned.z) - 0.06, 0.0) * (0.004 / max(uGrainSize, 0.002));
        real *= out1;
        shine *= 1.6 / (0.6 + out1);
        soft = mix(1.0, 0.35, clamp(out1 - 1.0, 0.0, 1.0));
      }
      float zoom = max(uZoom, 0.1);
      float pixel = 1.0 / (max(uResolution.y, 1.0) * zoom * uFit);
      float drawn = max(real, pixel * 0.9);
      shine *= (real / drawn) * (real / drawn);
      if (shine < 0.004) return;

      // Stretched from where it is back to where it was a moment ago.
      vec2 way = head.xy - onScreen(turn * (where.xyz - move.xyz * uGrainTail * 0.3)).xy;
      float len = uGrainLook < 0.5 && role < 0.5 && !distant ? min(length(way), 0.3) : 0.0;
      way = len > pixel ? normalize(way) : vec2(1.0, 0.0);
      if (distant && r2.z > 0.93) { // another galaxy, very far away
        real = drawn = 0.0022 + 0.003 * r2.w;
        shine = 0.35;
        soft = 0.1;
        way = vec2(cos(r.x * 6.2831853), sin(r.x * 6.2831853));
        len = 3.0 * drawn * r.y;
      }
      float half1 = len * 0.5 / drawn;
      float reach = 1.0 + min(uGlow * 2.6, 0.012 / drawn);
      vec2 spot = position.xy * vec2(half1 + reach, reach);
      // Shapes other than dots tumble slowly.
      if (uGrainLook > 0.5) {
        float a = uGrainLook > 2.5 ? 0.5 * sin(uTime * 3.0 + r2.w * 40.0) : (r2.w - 0.5) * (uTime * 6.0 + 20.0);
        way = vec2(cos(a), sin(a));
      }
      vec2 p = head.xy - (uGrainLook < 0.5 ? way * len * 0.5 : vec2(0.0))
        + (way * spot.x + vec2(-way.y, way.x) * spot.y) * drawn;
      gl_Position = vec4((p * uFit + vec2(uPanX, uPanY) * 0.05) * zoom / vec2(uAspect, 1.0) * 2.0, 0.0, 1.0);

      float out2 = length(where.xyz); // from the middle (Two meeting: from the nearest of the two)
      if (galaxy) out2 = min(length(where.xyz - vec3(uMids.x, 0.0, uMids.y)), length(where.xyz - vec3(uMids.z, 0.0, uMids.w)));
      float T = uTime * 4.0;
      float hue = colorLook(r.x, head.xy, T * 0.05, r2.y * (uDance > 3.5 ? 0.07 : 0.18) + out2 * (galaxy ? 0.9 : 0.45) + where.y * 0.35 + T * 0.012);
      if (uParticlesHeat > 0.001) hue += uParticlesHeat * (0.9 * min(length(move.xyz), 1.2) + 0.3 * move.w);
      vec3 ink = namedPalette(hue, uPalette);
      ink = mix(ink, vec3(1.0), clamp(0.3 * move.w + 0.3 * step(0.94, r2.z), 0.0, 0.6));
      if (galaxy) {
        if (role > 0.5) ink = mix(ink, namedPalette(hue + 0.35, uPalette), 0.7);
        if (uParticlesNatural > 0.001) {
          bool young = q.y < 0.4;
          vec3 real1 = mix(vec3(1.0, 0.74, 0.42), young ? vec3(0.42, 0.62, 1.0) : vec3(0.9, 0.86, 0.88), smoothstep(0.06, young ? 0.2 : 0.42, out2));
          real1 = mix(real1, young ? vec3(0.72, 0.85, 1.0) : vec3(1.0, 0.62, 0.4), 0.5 * r2.y);
          if (role > 0.5) real1 = mix(vec3(1.0, 0.24, 0.42), vec3(0.75, 0.35, 1.0), 0.5 * r2.y);
          ink = mix(ink, real1, uParticlesNatural);
        }
        if (role < 0.5) ink = mix(ink, vec3(1.0, 0.93, 0.84), uHeart * exp(-out2 * out2 * 70.0)); // the bright heart of the galaxy
      }
      if (uJets > 0.001 && role < 0.5 && r.z > 0.8) ink = mix(ink, vec3(0.55, 0.75, 1.0), 0.7 * uJets);
      if (distant) ink = mix(ink, vec3(0.85, 0.9, 1.0), 0.6);
      if (role > 1.5) {
        ink = vec3(0.10, 0.045, 0.02) * 0.4;
        soft = -soft;
      }
      vInk = vec4(ink * shine, soft);
      vSpot = vec4(spot, half1, reach);
    }
  `,
  fragment: /* glsl */ `
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uGlow;
    uniform float uGrainLook;

    varying vec4 vInk;
    varying vec4 vSpot;

    void main() {
      vec2 q = vSpot.xy;
      float along = 1.0;
      if (vSpot.z > 0.01) {
        along = clamp((q.x + vSpot.z) / (2.0 * vSpot.z), 0.0, 1.0);
        along *= along;
        q.x = sign(q.x) * max(abs(q.x) - vSpot.z, 0.0);
      }
      float d = length(q);
      float shape = d;
      if (uGrainLook > 2.5) { // heart
        vec2 h = vec2(abs(q.x), q.y + 0.25) * 1.05;
        shape = h.x + h.y > 1.0 ? length(h - vec2(0.25, 0.75)) - 0.3535534 + 1.0
          : 1.0 + sqrt(min(dot(h - vec2(0.0, 1.0), h - vec2(0.0, 1.0)), dot(h - 0.5 * max(h.x + h.y, 0.0), h - 0.5 * max(h.x + h.y, 0.0)))) * sign(h.x - h.y);
      } else if (uGrainLook > 1.5) { // bubble
        shape = 1.0 + (abs(d - 0.82) - 0.13) * 1.6;
      } else if (uGrainLook > 0.5) { // star
        float a = atan(q.x, q.y);
        float k = abs(fract(a * 0.7957747 + 0.5) - 0.5) * 2.0;
        shape = d / mix(1.0, 0.42, k);
      }
      if (vInk.a < 0.0) { // dust only takes light away
        float thick = 1.0 - min(d, 1.0);
        gl_FragColor = vec4(vInk.rgb * uBrightness, 1.0) * thick * thick * 0.62 * clamp(vInk.r * 25.0, 0.0, 1.0);
        return;
      }
      if (vInk.a < 0.12) { // clouds: only a soft glow that lets the stars through
        float thick = 1.0 - min(d, 1.0);
        vec3 glow = vInk.rgb * thick * thick * (1.0 + 0.18 * uBloom);
        glow = max(mix(vec3(dot(glow, vec3(0.299, 0.587, 0.114))), glow, uSaturation), 0.0) * uBrightness;
        gl_FragColor = vec4(glow, max(glow.r, max(glow.g, glow.b)) * 0.8);
        return;
      }
      float sharp = vInk.a;
      float m = smoothstep(1.0 + 0.35 * sharp, 1.0 - 0.6 * sharp, shape);
      if (uGrainLook > 1.5 && uGrainLook < 2.5) m += 0.14 * smoothstep(0.9, 0.6, d) + 0.6 * smoothstep(0.2, 0.05, length(q - vec2(-0.3, 0.35)));
      float halo = max(1.0 - d / vSpot.w, 0.0);
      m = (m + 0.3 * uGlow * halo * halo) * along;
      if (m < 0.003) discard;
      vec3 col = vInk.rgb * m;
      col += col * uBloom * 0.18;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = max(mix(vec3(gray), col, uSaturation), 0.0) * uBrightness;
      // Covers a part of what is behind it: a thick crowd keeps its color instead of turning white.
      gl_FragColor = vec4(col, min(max(col.r, max(col.g, col.b)) * 0.9, 1.0));
    }
  `,
};
