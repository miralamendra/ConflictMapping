import { mkdir, copyFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vendor = path.join(root, 'dist', 'vendor');
await mkdir(vendor, { recursive: true });
for (const file of ['leaflet.js', 'leaflet.css', 'leaflet.js.map']) {
  await copyFile(path.join(root, 'node_modules', 'leaflet', 'dist', file), path.join(vendor, file));
}
const fontDir = path.join(root, 'node_modules', '@fontsource-variable', 'public-sans', 'files');
const font = (await readdir(fontDir)).find(name => name === 'public-sans-latin-wght-normal.woff2');
if (!font) throw new Error('Public Sans Latin variable font not found');
await copyFile(path.join(fontDir, font), path.join(vendor, 'public-sans.woff2'));
for (const [packageName, filename] of [['leaflet', 'LICENSE'], ['@fontsource-variable/public-sans', 'LICENSE']]) {
  await copyFile(path.join(root, 'node_modules', packageName, filename), path.join(vendor, `${packageName.replaceAll('/', '-')}-LICENSE.txt`));
}
console.log('Static assets prepared in dist.');
