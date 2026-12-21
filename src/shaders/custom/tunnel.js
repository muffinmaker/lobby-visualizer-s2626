import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { choice, pct } from '../../uniformSpecs.js';

export default {
  id: 'tunnel',
  label: 'Tunnel',
  uniforms: {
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
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    const float TAU = 6.2831853;

    // World point -> point in the moving, twisting tunnel's own space.
    vec3 tunnelSpace(vec3 p) {
      float travel = uTime * (0.35 + uSpeed * 0.55);
      p.z += travel;
      p.xy = rot(p.z * uTwist * 0.35 + travel * 0.2) * p.xy;
      p.x += sin(p.z * (1.5 + uWarp * 4.0) + travel) * uWarp * 0.18;
      return p;
    }

    // Distance from the axis, measured in the chosen tunnel outline.
    float shapeRadius(vec2 q) {
      float sh = floor(uTunnelShape + 0.5);
      if (sh < 0.5) return length(q);
      vec2 a = abs(q);
      if (sh < 1.5) return max(a.x, a.y);
      if (sh < 2.5) return max(a.x * 0.866 + a.y * 0.5, a.y);
      if (sh < 3.5) return max(a.x * 0.866 + q.y * 0.5, -q.y) * 1.25;
      return length(q) * (1.0 + 0.24 * cos(atan(q.y, q.x) * 4.0));
    }

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }

    float gridLine(float x, float w) {
      return smoothstep(w, 0.0, abs(fract(x + 0.5) - 0.5));
    }

    float mapScene(vec3 p) {
      p = tunnelSpace(p);
      // Non-round shapes calm the bulges and ribs so the outline reads clearly.
      float calm = uTunnelShape > 0.5 ? 0.35 : 1.0;
      float radius = 1.05 + 0.16 * calm * sin(p.z * (1.2 + uDetail * 2.0));
      float ribs = 0.045 * calm * sin(atan(p.y, p.x) * (6.0 + uDetail * 6.0) + p.z * 3.0);
      return radius - shapeRadius(p.xy) + ribs;
    }

    vec3 normalAt(vec3 p) {
      float e = 0.003;
      vec2 h = vec2(e, 0.0);
      return normalize(vec3(
        mapScene(p + h.xyy) - mapScene(p - h.xyy),
        mapScene(p + h.yxy) - mapScene(p - h.yxy),
        mapScene(p + h.yyx) - mapScene(p - h.yyx)
      ));
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0);
      uv -= vec2(uPanX, uPanY) * 0.28;
      float zoom = max(uZoom, 0.22);
      vec3 ro = vec3(uv * 0.15, -0.2);
      vec3 rd = normalize(vec3(uv * (0.85 / zoom), 1.0));
      float t = 0.0;
      float hit = 0.0;
      for (int i = 0; i < 56; i++) {
        vec3 p = ro + rd * t;
        float d = mapScene(p);
        if (d < 0.004) { hit = 1.0; break; }
        t += max(d, 0.02);
        if (t > 14.0) break;
      }
      vec3 col = vec3(0.012, 0.01, 0.02);
      if (hit > 0.5) {
        vec3 p = ro + rd * t;
        vec3 n = normalAt(p);
        float light = clamp(dot(n, normalize(vec3(0.2, 0.35, 0.8))), 0.0, 1.0);
        float fog = exp(-t * (0.08 + uFog * 0.28));
        float hue = colorLook(p.z * 0.05, p.xy, uTime * 0.1, 0.08 + atan(p.y, p.x) * 0.08 + p.z * 0.05);
        vec3 ink = namedPalette(hue, uPalette);
        col = ink * (0.12 + light) * fog;
        col += ink * (uBloom + uGlow) * fog * 0.28;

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
