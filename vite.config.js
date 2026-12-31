import { defineConfig } from 'vite';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { slimShaders, slimStyles, slimThree } from './slimBuild.js';

const PRESETS_FILE = fileURLToPath(new URL('./presets/saved-presets.json', import.meta.url));

// While `npm run dev` runs, the page can POST its saved presets here and they are
// written into presets/saved-presets.json, a normal project file that git keeps.
// The live site has no such endpoint, so it falls back to browser storage.
function savePresetsToProject() {
  return {
    name: 'save-presets-to-project',
    configureServer(server) {
      server.middlewares.use('/__save-presets', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
          if (body.length > 5_000_000) req.destroy();
        });
        req.on('end', async () => {
          try {
            const data = JSON.parse(body);
            const presets = Array.isArray(data?.presets) ? data.presets : null;
            if (!presets) throw new Error('Expected { presets: [...] }');
            await writeFile(PRESETS_FILE, `${JSON.stringify({ presets }, null, 2)}\n`);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, count: presets.length }));
          } catch (error) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: String(error?.message ?? error) }));
          }
        });
      });
    },
    // Saving rewrites the file. Don't reload open pages (they already have the new
    // list), but drop Vite's cached copy so the next page load reads the new file.
    handleHotUpdate({ file, server, modules }) {
      if (file !== PRESETS_FILE) return undefined;
      for (const mod of modules) server.moduleGraph.invalidateModule(mod);
      return [];
    },
  };
}

export default defineConfig({
  plugins: [savePresetsToProject(), slimShaders(), slimThree(), slimStyles()],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: 'esnext',
    // three.js and lil-gui go in their own file. They rarely change, so a lobby screen that
    // already has them keeps them cached after each new deploy and only downloads our code.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three') || id.includes('node_modules/lil-gui')) return 'vendor';
          return undefined;
        },
      },
    },
  },
});
