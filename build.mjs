// Builds the game.
//   dist/           the installable web app for GitHub Pages (page, offline cache, icons, manifest)
//   dist-artifact/  a single self-contained page for the claude.ai preview link
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const js = await build({
  entryPoints: ['src/app/main.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['safari15'],
  write: false,
});
const css = await build({
  entryPoints: ['src/app/style.css'],
  bundle: true,
  minify: true,
  write: false,
  loader: { '.css': 'css' },
});

const PWA_HEAD = [
  '<link rel="manifest" href="manifest.webmanifest">',
  '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
  '<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">',
].join('\n');

const template = await readFile('src/app/index.html', 'utf8');
const page = (pwa) =>
  template
    .replace('<!--__PWA__-->', pwa ? PWA_HEAD : '')
    .replace('/*__CSS__*/', () => css.outputFiles[0].text)
    .replace('/*__JS__*/', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));

// GitHub Pages
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
const html = page(true);
await writeFile('dist/index.html', html);
await cp('public', 'dist', { recursive: true });
// the offline cache version changes when the page or any music changes
const hash = createHash('sha256').update(html);
for (const f of ['theme-main', 'theme-christmas', 'theme-halloween']) hash.update(await readFile(`public/music/${f}.mp3`));
const version = hash.digest('hex').slice(0, 10);
const sw = (await readFile('src/sw.template.js', 'utf8')).replace('__VERSION__', version);
await writeFile('dist/sw.js', sw);
await writeFile('dist/.nojekyll', '');

// claude.ai preview
await mkdir('dist-artifact', { recursive: true });
await writeFile('dist-artifact/index.html', page(false));
await cp('public/music', 'dist-artifact/music', { recursive: true });

console.log(`dist/ ready (version ${version}, page ${(html.length / 1024).toFixed(1)} KB)`);
