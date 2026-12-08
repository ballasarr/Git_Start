// Builds the Claude-artifact coach: bundles web/app.ts (and the src/ modules it imports) into
// one inline script and writes web/dist/index.html, a single self-contained page.
// Run: npm run web. Publish web/dist/index.html as the artifact's page.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const result = await build({
  entryPoints: [join(root, 'web/app.ts')],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  legalComments: 'none',
  write: false,
  tsconfig: join(root, 'tsconfig.json'),
});

// Keep the script from closing its own tag or opening a comment inside the HTML.
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const template = readFileSync(join(root, 'web/page.html'), 'utf8');
if (!template.includes('<!--APP-->')) throw new Error('web/page.html is missing the <!--APP--> marker');
const html = template.replace('<!--APP-->', () => `<script>\n${js}</script>`);

const out = join(root, 'web/dist/index.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`wrote web/dist/index.html (${Math.round(html.length / 1024)} KB)`);
