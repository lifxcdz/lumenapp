// Membaca data/releases.json, melengkapi ukuran file + checksum SHA-256
// dari APK di public/downloads, lalu menulis public/data/releases.json.
// Tanpa dependensi. Dijalankan otomatis oleh Vercel saat deploy.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'data', 'releases.json');
const output = join(root, 'public', 'data', 'releases.json');
const downloads = join(root, 'public', 'downloads');

const sha256 = (path) =>
  new Promise((ok, fail) => {
    const hash = createHash('sha256');
    createReadStream(path).on('data', (c) => hash.update(c)).on('error', fail).on('end', () => ok(hash.digest('hex')));
  });

const data = JSON.parse(await readFile(source, 'utf8'));
const releases = [];

for (const [i, r] of (data.releases || []).entries()) {
  const label = `releases[${i}] (${r.version || 'tanpa versi'})`;
  if (!r.version) { console.warn(`! ${label}: field "version" wajib diisi, dilewati.`); continue; }
  const item = { ...r };

  if (r.file) {
    const name = String(r.file).replace(/[\\/]/g, '');
    const path = join(downloads, name);
    try {
      const info = await stat(path);
      item.file = name;
      item.size = info.size;
      item.sha256 = await sha256(path);
      item.date = r.date || info.mtime.toISOString().slice(0, 10);
    } catch {
      console.warn(`! ${label}: file public/downloads/${name} tidak ditemukan, rilis dilewati.`);
      continue;
    }
  } else if (!r.url) {
    console.warn(`! ${label}: isi "file" (APK di public/downloads) atau "url" (tautan eksternal), dilewati.`);
    continue;
  }
  releases.push(item);
}

// Deteksi otomatis: APK di public/downloads yang belum ditulis di JSON tetap ditampilkan.
// Versi diambil dari nama file (mis. LUMEN-1.2.0.apk -> 1.2.0), tanggal dari waktu file.
const known = new Set(releases.map((r) => r.file).filter(Boolean));
for (const name of await readdir(downloads).catch(() => [])) {
  if (!/\.apk$/i.test(name) || known.has(name)) continue;
  const path = join(downloads, name);
  const info = await stat(path);
  const version = (name.match(/(\d+(?:\.\d+)+)/) || [])[1] || name.replace(/\.apk$/i, '');
  releases.push({ version, file: name, size: info.size, sha256: await sha256(path), date: info.mtime.toISOString().slice(0, 10), notes: [] });
  console.log(`+ ${name}: terdeteksi otomatis sebagai versi ${version} (tambahkan catatan di data/releases.json bila perlu).`);
}

releases.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify({ app: data.app || {}, releases }, null, 2) + '\n');
console.log(`OK: ${releases.length} rilis ditulis ke public/data/releases.json`);
