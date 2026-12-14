import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const ssrDir = path.join(rootDir, 'dist-ssr');
const indexHtmlPath = path.join(distDir, 'index.html');
const ssrEntryPath = path.join(ssrDir, 'entry-server.js');

const PLACEHOLDER = '<!--app-html-->';

async function prerender() {
  const template = await fs.readFile(indexHtmlPath, 'utf-8');
  if (!template.includes(PLACEHOLDER)) {
    throw new Error(`Missing ${PLACEHOLDER} placeholder in ${indexHtmlPath}`);
  }

  const { render } = await import(pathToFileURL(ssrEntryPath).href);
  const appHtml = render('/');
  if (!appHtml || appHtml.trim().length === 0) {
    throw new Error('Prerender returned empty HTML for "/"');
  }

  const finalHtml = template.replace(PLACEHOLDER, appHtml);
  await fs.writeFile(indexHtmlPath, finalHtml, 'utf-8');
  await fs.rm(ssrDir, { recursive: true, force: true });

  console.log(`Prerendered "/" into dist/index.html (${appHtml.length} chars)`);
}

prerender().catch((err) => {
  console.error('Prerender failed:', err);
  process.exit(1);
});
