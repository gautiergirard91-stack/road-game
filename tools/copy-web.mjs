// Assemble les fichiers statiques du PWA dans www/ pour Capacitor — aucun bundler.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dest = path.join(root, 'www');

const FILES = [
  'index.html',
  'manifest.webmanifest',
  'version.json',
  'privacy.html',
  'cgu.html',
  'mentions-legales.html',
  'favicon.ico',
];
const DIRS = ['css', 'js', 'icons'];

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true });
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, ent.name);
    const to = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

rmrf(dest);
fs.mkdirSync(dest, { recursive: true });

for (const f of FILES) {
  const src = path.join(root, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(dest, f));
}
for (const d of DIRS) {
  const src = path.join(root, d);
  if (fs.existsSync(src)) copyDir(src, path.join(dest, d));
}

// Plugins StoreKit : le JS CdvPurchase doit être servi dans la WebView native uniquement.
const vendor = path.join(dest, 'vendor');
fs.mkdirSync(vendor, { recursive: true });
const storeJs = path.join(root, 'node_modules/capacitor-plugin-cdv-purchase/www/store.js');
if (fs.existsSync(storeJs)) {
  fs.copyFileSync(storeJs, path.join(vendor, 'cdv-purchase-store.js'));
}

console.log('www/ assemblé (PWA statique, sans bundler)');
