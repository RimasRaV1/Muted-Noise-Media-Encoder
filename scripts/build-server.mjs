import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.cwd(), 'dist-server');
fs.mkdirSync(outDir, { recursive: true });

await build({
  entryPoints: [path.resolve(process.cwd(), 'server.ts')],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: path.join(outDir, 'server.cjs'),
  external: ['vite'],
  minify: true,
  sourcemap: false,
  logLevel: 'info',
});

console.log('Standalone backend bundled -> dist-server/server.cjs');
