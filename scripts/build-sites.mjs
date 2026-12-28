// Builds the Cloudflare Worker bundle for Freebuff Sites deployment.
// Run after `npm run build` so public/ holds fresh frontend assets.
import { build } from 'esbuild';
import { mkdir, readFile } from 'node:fs/promises';
import { load } from 'js-yaml';

const cfg = load(await readFile('netlify/server/config.yaml', 'utf8'));
const embedded = {
  analysis: cfg.analysis,
  instruments: cfg.instruments,
};

await mkdir('sites/dist', { recursive: true });
await build({
  entryPoints: ['sites/worker.ts'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  outfile: 'sites/dist/worker.mjs',
  minify: true,
  legalComments: 'none',
  define: { __ANALYSIS_CONFIG__: JSON.stringify(embedded) },
});
console.log('Worker bundle written to sites/dist/worker.mjs');
