// Génère icon 1024 et splash à partir de icons/icon-512.png (sans dépendance native obligatoire).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'icons', 'icon-512.png');
const assetsDir = path.join(root, 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

async function withSharp() {
  try {
    const sharp = (await import('sharp')).default;
    await sharp(src).resize(1024, 1024).png().toFile(path.join(assetsDir, 'icon.png'));
    await sharp(src).resize(2732, 2732, { fit: 'contain', background: '#0d1226' }).png().toFile(path.join(assetsDir, 'splash.png'));
    await sharp(src).resize(2732, 2732, { fit: 'contain', background: '#0d1226' }).png().toFile(path.join(assetsDir, 'splash-dark.png'));
    return true;
  } catch {
    return false;
  }
}

if (!(await withSharp())) {
  fs.copyFileSync(src, path.join(assetsDir, 'icon-only.png'));
  const r = spawnSync('python3', ['-c', `
from pathlib import Path
print('sharp indisponible — copier icon-512, capacitor-assets pourra scaler')
`], { encoding: 'utf8' });
  if (r.stdout) process.stdout.write(r.stdout);
}

console.log('assets iOS préparés dans assets/');
