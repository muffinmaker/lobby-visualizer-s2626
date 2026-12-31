import { transformWithEsbuild } from 'vite';


// Makes the built app smaller without changing what it draws. Used by vite.config.js, for `npm run build` only:
// while developing, everything stays readable.

/**
 * Shaders are text inside the program, so the normal minifier leaves them alone. This takes out what the
 * graphics card ignores: comments, indents, spare spaces and zeros (1.0 is 1.).
 * A `uniform` stays at the start of its own line, because fixUniforms in Visualizer.js looks for it there.
 */
export function slimGlsl(text) {
  const lines = text
    .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ')
    .split('\n')
    .map((line, i, all) => {
      const slim = line.replace(/\s+/g, ' ');
      // The first and last piece touch a ${…}: a space there may matter.
      const start = i === 0 ? slim : slim.trimStart();
      return i === all.length - 1 ? start : start.trimEnd();
    });
  let out = lines[0];
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line && i < lines.length - 1) continue;
    const before = out.slice(out.lastIndexOf('\n') + 1);
    const ownLine = before.trimStart().startsWith('#') || /^(#|uniform\b)/.test(line)
      // Next to a ${…} there may be a line that starts with #.
      || !line || !before;
    out += ownLine ? (out.endsWith('\n') ? '' : '\n') + line : ` ${line}`;
  }
  return out.split('\n').map((line) => (/^\s*#/.test(line) ? line : line
    .replace(/ ?([{}()[\];,=<>?:*/+|&!^%-]) ?/g, (all, sign, at) => {
      const left = all.startsWith(' ') && at === 0 ? ' ' : '';
      const right = all.endsWith(' ') && at + all.length === line.length ? ' ' : '';
      // a - -b must not become a--b.
      const twin = (sign === '-' || sign === '+') && (line[at - 1] === sign || line[at + all.length] === sign);
      return twin ? all : left + sign + right;
    })
    .replace(/(?<![\w.])(\d+)\.0+(?![\w.])/g, '$1.')
    .replace(/(?<![\w.])0\.(?=\d)/g, '.'))).join('\n');
}

const IS_GLSL = /\b(?:vec[234]|gl_\w+|uniform|sampler2D)\b/;

/** Runs slimGlsl over every shader text in our own files. */
export function slimShaders() {
  return {
    name: 'slim-shaders',
    apply: 'build',
    transform(code, id) {
      if (!/\/src\/.*\.js$/.test(id) || id.includes('node_modules')) return null;
      const edits = [];
      const walk = (node, inGlsl) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          node.forEach((each) => walk(each, inGlsl));
          return;
        }
        let glsl = inGlsl;
        if (node.type === 'TemplateLiteral') {
          glsl = /glsl\s*\*\/\s*$/.test(code.slice(Math.max(0, node.start - 20), node.start))
            || IS_GLSL.test(node.quasis.map((each) => each.value.raw).join(''));
          if (glsl) {
            for (const { start, end } of node.quasis) {
              const text = code.slice(start, end);
              if (!text.includes('\\')) edits.push([start, end, slimGlsl(text)]);
            }
          }
        }
        for (const [key, value] of Object.entries(node)) if (key !== 'type') walk(value, glsl);
      };
      walk(this.parse(code).body, false);
      let out = code;
      for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, start) + text + out.slice(end);
      return edits.length ? { code: out, map: null } : null;
    },
  };
}

/** The only shader pieces of three.js that our own shaders use; the rest is for lights, fog and materials we don't have. */
const THREE_PIECES = new Set(['common', 'colorspace_pars_fragment', 'tonemapping_pars_fragment']);

/** Leaves out three.js's own shaders. A new visual that uses a ready-made three.js material has to add its pieces above. */
export function slimThree() {
  return {
    name: 'slim-three',
    apply: 'build',
    transform(code, id) {
      if (!id.endsWith('/three/build/three.module.js')) return null;
      const list = /const ShaderChunk = \{[^}]*\}/;
      if (!list.test(code)) this.error('three.js changed: slimThree in slimBuild.js no longer finds its shader pieces.');
      return {
        code: code.replace(list, (all) => all.replace(/^(\s*)(\w+)(?:: \w+)?(?=,?$)/gm, (own, space, name) => (THREE_PIECES.has(name) ? own : `${space}${name}: ''`))),
        map: null,
      };
    },
  };
}

/** The style sheet inside index.html, without comments and spaces. */
export function slimStyles() {
  return {
    name: 'slim-styles',
    apply: 'build',
    async transformIndexHtml(html) {
      const [all, open, css, close] = html.match(/(<style>)([\s\S]*?)(<\/style>)/);
      const { code } = await transformWithEsbuild(css, 'index.css', { minify: true, target: 'esnext' });
      return html.replace(all, () => open + code.trim() + close).replace(/<!--[\s\S]*?-->\s*/g, '');
    },
  };
}
