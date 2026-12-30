import { LIFE_GLSL } from '../../lifeCycle.js';
import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { center, choice, pct } from '../../uniformSpecs.js';
import { PLACE_TURNS, turnGlsl } from '../../turning.js';

export default {
  id: 'tunnel',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  label: 'Tunnel',
  // Living walls: the same growing pattern as Reaction, wrapped around the tunnel. Runs only while that slider is up.
  simulation: 'reactionDiffusion',
  uniforms: {
    uTunnelLookX: {
      ...center(50, -3.1416, 3.1416), label: 'Look left / right',
      help: 'Turns your head while you fly on: 50 is straight ahead, 25 and 75 are the walls beside you, 0 and 100 look back. With the mouse: press the scroll wheel and drag, or hold Shift and drag.',
    },
    uTunnelLookY: {
      ...center(50, -3.1416, 3.1416), label: 'Look up / down',
      help: 'Tips your head up or down while you fly on. 50 is straight ahead. With the mouse: press the scroll wheel and drag, or hold Shift and drag.',
    },
    ...PLACE_TURNS,
    uTunnelWormhole: {
      ...pct(0, 0, 1), label: 'Wormhole',
      help: 'Turns the walls into a sci-fi wormhole: glossy streams of energy race past you towards a blazing exit. 0 = off.',
    },
    uTunnelLiving: {
      ...pct(0, 0, 1), label: 'Living walls',
      help: 'A living pattern, like the one in Reaction, grows over the walls in raised shapes. 0 = plain walls.',
    },
    uTunnelPattern: {
      ...choice(0, 'Living pattern', ['Coral', 'Cells', 'Maze', 'Spots', 'Waves', 'Holes']),
      help: 'Which pattern grows on the walls. Needs Living walls above 0.',
    },
    uTunnelShine: {
      ...pct(0, 0, 1), label: 'Wet shine',
      help: 'Makes the walls glossy and wet, with soft reflections that slide along them. 0 = matte walls.',
    },
    uTunnelOrganic: {
      ...pct(0, 0, 1), label: 'Organic shape',
      help: 'The tunnel winds and swells softly, like something alive, instead of having hard ribs. 0 = straight tunnel.',
    },
    uTunnelShape: {
      ...choice(0, 'Tunnel shape', ['Round', 'Square', 'Hexagon', 'Triangle', 'Flower']),
      help: 'The outline of the tunnel you fly through. Round is the classic tube.',
    },
    uTunnelLights: {
      ...pct(0, 0, 1), label: 'Ring lights',
      help: 'Glowing rings of light on the walls that rush past you. 0 = no rings.',
    },
    uTunnelGrid: {
      ...pct(0, 0, 1), label: 'Wall grid',
      help: 'Draws a bright grid on the walls, like a sci-fi corridor. 0 = plain walls.',
    },
    uTunnelStreaks: {
      ...pct(0, 0, 1), label: 'Speed lines',
      help: 'Thin streaks of light along the walls for a warp-speed feel. 0 = off.',
    },
    uTunnelEnd: {
      ...pct(0, 0, 1), label: 'Light at the end',
      help: 'A bright glow far down the tunnel. 0 = the far end stays dark.',
    },
    uTunnelStripes: {
      ...pct(0, 0, 1), label: 'Color stripes',
      help: 'Paints the walls in stripes of different colors that swirl with the twist. 0 = off.',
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
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uTwist;
    uniform float uDetail;
    uniform float uGlow;
    uniform float uFog;
    uniform float uWarp;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uTunnelShape;
    uniform float uTunnelLights;
    uniform float uTunnelGrid;
    uniform float uTunnelStreaks;
    uniform float uTunnelEnd;
    uniform float uTunnelStripes;
    uniform float uTunnelWormhole;
    uniform float uTunnelRun;
    uniform float uTunnelLiving;
    uniform float uTunnelShine;
    uniform float uTunnelOrganic;
    uniform sampler2D uState;
    uniform vec2 uStateTexel;
    ${SURFACE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    ${turnGlsl('uTunnelLookX', 'uTunnelLookY')}

    varying vec2 vUv;

    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    const float TAU = 6.2831853;

    // How far the camera has flown. A wormhole is much faster than a tunnel.
    float travelled() {
      return uTime * (0.35 + uSpeed * 0.55) + (uTunnelWormhole > 0.001 ? uTunnelRun : 0.0);
    }

    // Where the middle of a winding tunnel is, at this distance along it.
    vec2 windAt(float z) {
      float w = 0.4 * sin(z * 0.89 + 1.0);
      return vec2(sin(z * 0.43) + w, cos(z * 0.36) - w) * 0.42;
    }

    // Set once per pixel in main: where the camera's own bend is, and whether the fine ribs count.
    vec2 gCamWind = vec2(0.0);
    float gRibs = 1.0;

    mat2 twistAt(float z) {
      return rot(z * uTwist * 0.35 + uTime * (0.35 + uSpeed * 0.55) * 0.2);
    }

    // World point -> point in the winding tunnel's own space, before the twist. The camera rides
    // along the middle, so the bends only show further ahead.
    vec3 bentSpace(vec3 p) {
      float travel = travelled();
      p.z += travel;
      p.xy -= (windAt(p.z) - gCamWind) * uTunnelOrganic;
      p.x += sin(p.z * (1.5 + uWarp * 4.0) + travel) * uWarp * 0.18;
      return p;
    }

    // World point -> point in the moving, twisting tunnel's own space.
    vec3 tunnelSpace(vec3 p) {
      if (uTunnelOrganic > 0.001) {
        p = bentSpace(p);
        p.xy = twistAt(p.z) * p.xy;
        return p;
      }
      float travel = travelled();
      p.z += travel;
      p.xy = rot(p.z * uTwist * 0.35 + travel * 0.2) * p.xy;
      p.x += sin(p.z * (1.5 + uWarp * 4.0) + travel) * uWarp * 0.18;
      return p;
    }

    // The bumps of the material, laid on in the wall's own space, so they fly past and twist with it.
    // q is the spot there, already twisted.
    vec3 bumpedWall(vec3 n, vec3 q, float px) {
      mat2 turn = uTunnelOrganic > 0.001 ? twistAt(q.z) : rot(q.z * uTwist * 0.35 + travelled() * 0.2);
      n.xy = turn * n.xy;
      n = surfBump3(n, q * 5.0, px * 5.0);
      n.xy = n.xy * turn;
      return n;
    }

    // Distance from the axis, measured in the chosen tunnel outline.
    float shapeRadius(vec2 q) {
      float sh = floor(uTunnelShape + 0.5);
      if (sh < 0.5) return length(q);
      vec2 a = abs(q);
      if (sh < 1.5) return max(a.x, a.y);
      if (sh < 2.5) return max(a.x * 0.866 + a.y * 0.5, a.y);
      if (sh < 3.5) return max(a.x * 0.866 + q.y * 0.5, -q.y) * 1.25;
      // Flower: the cosine of four times the angle, without asking for the angle.
      float l2 = max(dot(q, q), 1e-8);
      float c2 = (q.x * q.x - q.y * q.y) / l2;
      return sqrt(l2) * (0.76 + 0.48 * c2 * c2);
    }

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }

    float gridLine(float x, float w) {
      return smoothstep(w, 0.0, abs(fract(x + 0.5) - 0.5));
    }

    // The winding tunnel. Dozens of these run for every pixel, so it uses as few waves as it can:
    // directions instead of angles, no twist where it can't be seen, and ribs only for the shading.
    float mapOrganic(vec3 p) {
      vec3 q = bentSpace(p);
      float len = length(q.xy);
      vec2 c = q.xy / max(len, 0.2);
      float calm = uTunnelShape > 0.5 ? 0.35 : 1.0;
      float swell = 0.15 * sin(q.z * 1.1 + 1.2 * c.y + uTime * 0.1 + uLifeKind * 2.4)
        + 0.22 * c.x * c.y * sin(q.z * 0.8 - uTime * 0.21);
      float wall = mix(1.05 + 0.16 * calm * sin(q.z * (1.2 + uDetail * 2.0)), 1.08 + swell * mix(1.0, calm, 0.6), uTunnelOrganic);
      if (uTunnelShape > 0.5 || gRibs > 0.5) {
        q.xy = twistAt(q.z) * q.xy;
        len = shapeRadius(q.xy);
        if (gRibs > 0.5) {
          wall += 0.045 * calm * sin(atan(q.y, q.x) * floor(6.5 + uDetail * 6.0) + q.z * 3.0) * (1.0 - 0.85 * uTunnelOrganic);
        }
      }
      return wall - len;
    }

    float mapScene(vec3 p) {
      if (uTunnelOrganic > 0.001) return mapOrganic(p);
      p = tunnelSpace(p);
      // Non-round shapes calm the bulges and ribs so the outline reads clearly.
      float calm = uTunnelShape > 0.5 ? 0.35 : 1.0;
      float radius = 1.05 + 0.16 * calm * sin(p.z * (1.2 + uDetail * 2.0));
      float ribCount = 6.0 + uDetail * 6.0;
      // A whole number of ribs closes the ring without a crack.
      if (uTunnelOrganic + uTunnelShine + uTunnelLiving > 0.001) ribCount = floor(ribCount + 0.5);
      float wall = radius - shapeRadius(p.xy);
      return wall + 0.045 * calm * sin(atan(p.y, p.x) * ribCount + p.z * 3.0);
    }

    // The straight tunnel without its ribs: never further than the real wall. The first steps of a ray use it.
    float mapBare(vec3 p) {
      p = tunnelSpace(p);
      float calm = uTunnelShape > 0.5 ? 0.35 : 1.0;
      return 1.05 + calm * (0.16 * sin(p.z * (1.2 + uDetail * 2.0)) - 0.045) - shapeRadius(p.xy);
    }

    vec3 normalAt(vec3 p) {
      float e = 0.003;
      // Two thirds of the work of looking to both sides along x, y and z.
      vec2 k = vec2(1.0, -1.0) * e;
      return normalize(k.xyy * mapScene(p + k.xyy) + k.yyx * mapScene(p + k.yyx)
        + k.yxy * mapScene(p + k.yxy) + k.xxx * mapScene(p + k.xxx));
    }

    // The living pattern (0 to about 0.4). Smooth (bicubic) read: the walls are close, and plain
    // filtering would show the grid as facets in the shine.
    float living(vec2 at) {
      vec2 st = at / uStateTexel - 0.5;
      vec2 f = fract(st);
      st -= f;
      vec2 f2 = f * f;
      vec2 f3 = f2 * f;
      vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
      vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
      vec2 w3 = f3 / 6.0;
      vec2 g0 = w0 + w1;
      vec2 g1 = 1.0 - g0;
      vec2 a = (st - 0.5 + w1 / g0) * uStateTexel;
      vec2 b = (st + 1.5 + w3 / g1) * uStateTexel;
      return (texture2D(uState, a).g * g0.x + texture2D(uState, vec2(b.x, a.y)).g * g1.x) * g0.y
           + (texture2D(uState, vec2(a.x, b.y)).g * g0.x + texture2D(uState, b).g * g1.x) * g1.y;
    }

    float hash2(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }

    // Soft noise that repeats every 'around' cells sideways, so it closes the ring without a seam.
    float ringNoise(vec2 p, float around) {
      vec2 i = floor(p);
      vec2 f = p - i;
      f = f * f * (3.0 - 2.0 * f);
      float x0 = mod(i.x, around);
      float x1 = mod(i.x + 1.0, around);
      return mix(mix(hash2(vec2(x0, i.y)), hash2(vec2(x1, i.y)), f.x),
        mix(hash2(vec2(x0, i.y + 1.0)), hash2(vec2(x1, i.y + 1.0)), f.x), f.y);
    }

    // Streams of energy, drawn out along the tunnel. x = around it (0 to 1), y = along it.
    // Returns the broad streams and the finer ones on top of them.
    vec2 streams(vec2 at) {
      return vec2(ringNoise(vec2(at.x * 13.0, at.y * 0.13), 13.0), ringNoise(vec2(at.x * 31.0, at.y * 0.22 + 7.0), 31.0));
    }

    // Wall color and light for Wormhole.
    vec3 wormholeWall(vec3 q, float ang, vec3 rd, vec3 n, float t, float hue, vec3 ink) {
      // The streams run a little faster than the walls themselves.
      vec2 at = vec2(ang / TAU + 0.5, q.z + uTunnelRun * 0.75);
      float fine = exp(-t * 0.35);
      at.x += (ringNoise(vec2(at.x * 5.0, at.y * 0.22), 5.0) - 0.5) * 0.17;
      vec2 e = vec2(0.0035, 0.08);
      vec2 s = streams(at);
      vec2 rise = vec2(0.62, 0.28);
      vec2 slope = vec2(dot(streams(at + vec2(e.x, 0.0)) - s, rise), dot(streams(at + vec2(0.0, e.y)) - s, rise));
      slope /= e * vec2(TAU, 1.0);
      float thin = (ringNoise(vec2(at.x * 83.0, at.y * 0.34 + 19.0), 83.0) - 0.5) * fine;
      float height = dot(s, rise) + thin * 0.16;
      // Thin bright threads between the streams.
      float thread = 1.0 - abs(s.y * 2.0 - 1.0);
      thread *= thread;
      thread *= thread * thread * smoothstep(0.35, 0.75, s.x + thin * 0.5);
      vec3 around = normalize(vec3(n.y, -n.x, 0.0) + vec3(1e-4, 0.0, 0.0));
      vec3 along = cross(n, around);
      if (along.z < 0.0) along = -along;
      n = normalize(n - (around * slope.x + along * slope.y) * 0.55 * exp(-t * 0.10));

      vec3 hot = namedPalette(hue + 0.33, uPalette);
      vec3 deep = namedPalette(hue + 0.6, uPalette);
      float body = smoothstep(0.30, 0.68, height);
      vec3 col = mix(deep * 0.05, ink * 0.42, body * body);

      // The exit lights the wet streams from the front.
      vec3 exitDir = normalize(vec3(0.0, 0.10, 1.0));
      vec3 m = reflect(rd, n);
      float graze = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
      float room = 0.5 + 0.5 * sin(m.y * 4.6 + m.x * 3.1 + 0.6);
      col += ink * max(dot(n, exitDir), 0.0) * 0.6 * body;
      float wet = (0.25 + 0.75 * uTunnelShine) * surfShine;
      col += (hot * 0.6 + 0.08) * room * room * room * (0.16 + 0.5 * graze) * wet;
      float glint = max(dot(m, normalize(vec3(-0.45, 0.65, 0.62))), 0.0);
      col += vec3(0.92, 0.97, 1.0) * (pow(glint, 70.0) * 1.0 + pow(glint, 14.0) * 0.12) * wet;

      col += mix(hot, vec3(1.0), 0.3) * thread * (0.15 + uGlow * 0.4) * (0.3 + 0.7 * surfShine);

      // Stars streak past in the dark gaps between the streams.
      vec2 cell = vec2(at.x * 120.0, at.y * 0.55);
      float lane = floor(cell.x);
      cell.y += hash1(lane + 3.0) * 7.0;
      float star = hash2(vec2(lane, floor(cell.y)));
      vec2 in01 = fract(cell);
      float streak = smoothstep(0.5, 0.1, abs(in01.x - 0.5)) * smoothstep(0.0, 0.75, in01.y) * smoothstep(1.0, 0.85, in01.y);
      col += mix(vec3(1.0), hot, 0.25) * streak * smoothstep(0.86, 1.0, star) * (1.0 - body) * 1.1 * fine;

      // Ease bright spots down so they keep their color instead of burning out.
      float peak = max(max(col.r, col.g), col.b);
      col *= (min(peak, 0.45) + 0.5 * (1.0 - exp(-max(peak - 0.45, 0.0) * 1.3))) / max(peak, 1e-3);

      // Light pours in from the exit and swallows the far walls.
      // Its own color first, white only at the heart of it.
      float far = 1.0 - exp(-max(t - 2.0, 0.0) * (0.10 + uFog * 0.16));
      float heart = smoothstep(0.45, 0.85, far);
      vec3 blaze = mix(ink * 0.62 + 0.08, vec3(1.0), heart * heart * 0.9) * (0.66 + 0.12 * uBloom);
      return mix(col, blaze, smoothstep(0.05, 0.75, far) * 0.96);
    }

    // Wall color and light for Living walls, Wet shine and Organic shape.
    vec3 aliveWall(vec3 q, float ang, vec3 rd, vec3 n, float t, float fog, float hue, vec3 ink) {
      float grown = 0.0;
      float rim = 0.0;
      if (uTunnelLiving > 0.001) {
        // Once around the tunnel is one copy of the grid, and it is as long as it is wide.
        vec2 at = vec2(ang / TAU, q.z / 6.6);
        vec2 e = uStateTexel * 1.3;
        float v = living(at);
        vec2 slope = vec2(living(at + vec2(e.x, 0.0)) - v, living(at + vec2(0.0, e.y)) - v);
        grown = smoothstep(0.07, 0.30, v) * uTunnelLiving;
        rim = (1.0 - abs(smoothstep(0.05, 0.36, v) - 0.5) * 2.0) * uTunnelLiving;
        // Lean the wall's direction by the pattern's slope, along the two ways to walk on the wall.
        vec3 around = normalize(vec3(n.y, -n.x, 0.0) + vec3(1e-4, 0.0, 0.0));
        vec3 along = cross(n, around);
        if (along.z < 0.0) along = -along;
        slope.y -= slope.x * uTwist * 0.35;
        float raise = 13.0 * uTunnelLiving * exp(-t * 0.16);
        n = normalize(n - (around * slope.x + along * slope.y) * raise);
      }

      if (grown > 0.0) ink = mix(ink, namedPalette(hue + 0.16, uPalette), grown);
      vec3 deep = namedPalette(hue + 0.3, uPalette);
      vec3 base = mix(ink, mix(deep * 0.22, ink, grown), uTunnelLiving);

      vec3 l = normalize(vec3(-0.35, 0.55, -0.55));
      float light = clamp(dot(n, l) * 0.6 + 0.4, 0.0, 1.0);
      float facing = clamp(dot(n, -rd), 0.0, 1.0);
      vec3 col = base * (0.10 + 0.95 * light * light) + ink * rim * (0.12 + uGlow * 0.32);
      col += base * (uBloom + uGlow) * 0.14;

      if (uTunnelShine > 0.001) {
        // A made-up room mirrored in the wall: soft bands of light, brighter at a low angle.
        vec3 m = reflect(rd, n);
        float room = 0.5 + 0.5 * sin(m.y * 4.0 + m.x * 2.4 + 0.7 + 0.4 * sin(q.z * 0.7 + uTime * 0.3));
        float graze = pow(1.0 - facing, 3.0);
        vec3 gloss = (vec3(0.16) + ink * 0.95) * room * room * room * (0.25 + 0.8 * graze);
        gloss += mix(deep, ink, facing) * graze * 0.45;
        float spec = max(0.0, dot(n, normalize(l - rd)));
        gloss += vec3(1.0, 0.97, 0.92) * (pow(spec, 90.0) * 1.1 + pow(spec, 18.0) * 0.22);
        col = mix(col, col * 0.72 + gloss * surfShine, uTunnelShine);
      }
      // Far away the walls fade into a soft glow of their own color, not into black.
      // Ease very bright walls down so they keep their color and shading instead of going flat.
      float peak = max(max(col.r, col.g), col.b);
      float eased = min(peak, 0.6) + 0.4 * (1.0 - exp(-max(peak - 0.6, 0.0) * 1.6));
      col = mix(col * eased / max(peak, 1e-3), vec3(eased), smoothstep(1.2, 3.2, peak) * 0.6);
      return col * fog + deep * (1.0 - fog) * 0.16;
    }

    void main() {
      surfStart();
      vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0);
      uv -= vec2(uPanX, uPanY) * 0.28;
      float zoom = max(uZoom, 0.22);
      vec3 ro = vec3(uv * 0.15, -0.2);
      vec3 rd = turnedView(normalize(vec3(uv * (0.85 / zoom), 1.0)));
      float t = 0.0;
      float hit = 0.0;
      float alive = max(max(uTunnelLiving, uTunnelWormhole), max(uTunnelShine, uTunnelOrganic));
      if (uTunnelOrganic > 0.001) {
        gCamWind = windAt(travelled() - 0.2);
        gRibs = 0.0;
      }
      // How fast a ray can close in on a winding wall: rays down the middle may take longer steps.
      float stride = uTunnelOrganic > 0.001 ? clamp(1.0 / (length(rd.xy) + 0.6 * uTunnelOrganic), 0.8, 1.7) : 1.0;
      // With a strong Bend (above 50), or zoomed in on the far end (Zoom above 60), what you see depends on
      // where exactly a ray stops, so it takes the same steps there as it always did.
      bool quick = uTunnelOrganic <= 0.001 && uWarp < 0.71 && uZoom < 1.53;
      if (quick) {
        // The same for a straight one: how much its bulges, twist and waves can come closer, per step ahead.
        float calm = uTunnelShape > 0.5 ? 0.35 : 1.0;
        float closing = calm * (0.16 * (1.2 + uDetail * 2.0) + 0.135) + uWarp * 0.18 * (1.5 + uWarp * 4.0)
          + (uTunnelShape > 0.5 ? 0.5 * abs(uTwist) : 0.0);
        stride = clamp(1.0 / (1.25 * length(rd.xy) + closing), 1.0, 1.7);
        for (int i = 0; i < 40; i++) {
          float d = mapBare(ro + rd * t);
          if (d < 0.04 || t > 14.0) break;
          t += d * stride;
        }
        stride = 1.0;
      }
      for (int i = 0; i < 56; i++) {
        vec3 p = ro + rd * t;
        float d = mapScene(p);
        // Close enough: in the winding tunnel that means less exact further away (it settles below).
        if (d < 0.004 + (uTunnelOrganic > 0.001 ? 0.004 + 0.006 * t : 0.0)) { hit = 1.0; break; }
        t += max(d * stride, 0.02);
        // Nothing past 10 can be made out in a winding tunnel, and a wormhole's exit light hides even more.
        if (t > 14.0 - 4.0 * uTunnelOrganic - 3.0 * uTunnelWormhole) break;
      }
      // Rays that run out of steps are next to a wall or very far off: draw that instead of a black crack.
      if (alive > 0.001) {
        hit = 1.0;
        // Settle exactly on the wall, or the shine shows the steps the ray took.
        for (int i = 0; i < 4; i++) t += mapScene(ro + rd * t) * stride;
        gRibs = uTunnelWormhole > 0.5 ? 0.0 : 1.0; // too fine to see under the streams
      }
      // After quick steps some rays stop a hair earlier than others, and lights and lines on the wall show it.
      else if (quick && hit > 0.5 && uTunnelLights + uTunnelGrid > 0.001) t += mapScene(ro + rd * t) - 0.002;
      vec3 col = vec3(0.012, 0.01, 0.02);
      if (hit > 0.5) {
        vec3 p = ro + rd * t;
        vec3 n = normalAt(p);
        if (uSurfTexture > 0.5) n = bumpedWall(n, tunnelSpace(p), surfPx * 0.85 * t / zoom);
        float light = clamp(dot(n, normalize(vec3(0.2, 0.35, 0.8))), 0.0, 1.0);
        float fog = exp(-t * (0.08 + uFog * 0.28));
        float hue;
        vec3 wall = vec3(0.0);
        if (alive > 0.001) {
          // Color runs around the wall in whole waves, so its two ends meet without a seam.
          wall = tunnelSpace(p);
          float a = atan(wall.y, wall.x);
          hue = colorLook(wall.z * 0.05, p.xy, uTime * 0.1, 0.08 + wall.z * 0.05 + 0.10 * sin(a + wall.z * 0.35) + 0.05 * sin(a * 2.0 - uTime * 0.2));
        } else {
          hue = colorLook(p.z * 0.05, p.xy, uTime * 0.1, 0.08 + atan(p.y, p.x) * 0.08 + p.z * 0.05);
        }
        vec3 ink = namedPalette(hue, uPalette);
        col = ink * (0.12 + light) * fog;
        col += ink * (uBloom + uGlow) * fog * 0.28;
        if (alive > 0.001 && uTunnelWormhole < 0.999) col = mix(col, aliveWall(wall, atan(wall.y, wall.x), rd, n, t, fog, hue, ink), smoothstep(0.0, 0.25, alive));
        if (uTunnelWormhole > 0.001) col = mix(col, wormholeWall(wall, atan(wall.y, wall.x), rd, n, t, hue, ink), uTunnelWormhole);

        col = mix(col, surfPaint(col), exp(-t * 0.25)); // not on the light at the far end

        if (uTunnelLights + uTunnelGrid + uTunnelStreaks + uTunnelStripes > 0.001) {
          vec3 q = tunnelSpace(p);
          float ang = atan(q.y, q.x) / TAU + 0.5;
          vec3 ink2 = namedPalette(hue + 0.5, uPalette);
          if (uTunnelStripes > 0.001) {
            float band = floor(ang * 8.0 + q.z * 0.25);
            float alt = mod(band, 2.0) < 0.5 ? 1.0 : 0.0;
            vec3 bandInk = namedPalette(hue + band * 0.37, uPalette);
            vec3 stripe = bandInk * ((0.12 + light) * (0.25 + alt * 1.2) + alt * 0.35) * fog;
            col = mix(col, stripe, uTunnelStripes);
          }
          if (uTunnelGrid > 0.001) {
            float g = max(gridLine(ang * 16.0, 0.06), gridLine(q.z * 1.5, 0.05));
            col = mix(col, ink2 * (0.6 + uGlow * 0.5) * fog, g * uTunnelGrid);
          }
          if (uTunnelLights > 0.001) {
            float ringD = abs(fract(q.z * 0.5 + 0.5) - 0.5) * 2.0;
            float ring = exp(-ringD * 14.0);
            col += mix(ink2, vec3(1.0), 0.35) * ring * uTunnelLights * 2.2 * (0.25 + fog);
          }
          if (uTunnelStreaks > 0.001) {
            float lanes = 40.0;
            float lane = floor(ang * lanes);
            float h = hash1(lane);
            float across = smoothstep(0.35, 0.0, abs(fract(ang * lanes) - 0.5));
            float along = fract(q.z * (0.12 + h * 0.1) - uTime * (0.4 + h) + h * 9.0);
            float dash = smoothstep(0.55, 0.95, along) * step(0.45, h);
            col += mix(ink, vec3(1.0), 0.6) * across * dash * uTunnelStreaks * 1.8 * (0.3 + fog);
          }
        }
      }
      if (uLifeOn > 0.5) {
        // Life cycle: a light far away comes nearer until the whole tunnel is lit, and goes back again.
        float open = uLifeGrow * mix(0.5, 1.0, uLifeGrow) * (1.0 - 0.9 * uLifeOld);
        float from = 12.0 * (1.0 - open) - 0.5;
        col *= mix(0.05 + 0.2 * open, 1.0, smoothstep(from - 5.0, from + 0.5, t));
        col += namedPalette(uTime * 0.03 + 0.5, uPalette) * (exp(-length(rd.xy) * 9.0) * 0.8 + exp(-length(rd.xy) * 60.0)) * (1.0 - open);
      }
      if (uTunnelEnd > 0.001) {
        float far = smoothstep(2.5, 12.0, t);
        float core = pow(max(rd.z, 0.0), 120.0);
        vec3 endInk = mix(namedPalette(uTime * 0.03 + 0.5, uPalette), vec3(1.0), 0.45);
        col += endInk * (far * 1.4 + core * 1.5) * uTunnelEnd;
      }
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
