// Membaca data/releases.json, melengkapi ukuran file + checksum SHA-256
// dari APK di public/downloads, lalu menulis public/data/releases.json.
// Tanpa dependensi. Dijalankan otomatis oleh Vercel saat deploy.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findIcon } from './apk-icon.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'data', 'releases.json');
const output = join(root, 'public', 'data', 'releases.json');
const downloads = join(root, 'public', 'downloads');
const iconsDir = join(root, 'public', 'icons');

// Baca ikon langsung dari APK (APK = file ZIP). Tanpa dependensi.
const DENSITY = { xxxhdpi: 640, xxhdpi: 480, xhdpi: 320, hdpi: 240, mdpi: 160 };
function readZipEntries(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('bukan file ZIP/APK yang valid');
  const count = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  const out = [];
  for (let i = 0; i < count && buf.readUInt32LE(p) === 0x02014b50; i++) {
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    out.push({ name: buf.toString('utf8', p + 46, p + 46 + nameLen), method: buf.readUInt16LE(p + 10), csize: buf.readUInt32LE(p + 20), offset: buf.readUInt32LE(p + 42) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}
function entryData(buf, en) {
  const start = en.offset + 30 + buf.readUInt16LE(en.offset + 26) + buf.readUInt16LE(en.offset + 28);
  const raw = buf.subarray(start, start + en.csize);
  return en.method === 0 ? raw : inflateRawSync(raw);
}
async function extractIcon(apkPath, id) {
  try {
    const buf = await readFile(apkPath);
    const entries = readZipEntries(buf);
    const byName = new Map(entries.map((e) => [e.name, e]));
    const read = (n) => (byName.has(n) ? entryData(buf, byName.get(n)) : null);

    // 1) Cara utama: baca ikon yang dideklarasikan di AndroidManifest + resources.arsc
    try {
      const f = findIcon(read);
      const data = f && read(f.img);
      if (data) {
        await mkdir(iconsDir, { recursive: true });
        const ext = /\.webp$/i.test(f.img) ? 'webp' : 'png';
        await writeFile(join(iconsDir, `${id}.${ext}`), data);
        let bg;
        if (f.bgColor) bg = f.bgColor;
        else if (f.bgImg && read(f.bgImg)) {
          const bext = /\.webp$/i.test(f.bgImg) ? 'webp' : 'png';
          await writeFile(join(iconsDir, `${id}-bg.${bext}`), read(f.bgImg));
          bg = `/icons/${id}-bg.${bext}`;
        }
        return { src: `/icons/${id}.${ext}`, fg: !!f.fg, bg };
      }
    } catch (err) {
      console.warn(`! pembacaan manifest/resources gagal (${err.message}), mencoba cara cadangan.`);
    }

    // 2) Cadangan: tebak dari nama file
    let best = null;
    for (const en of entries) {
      const m = en.name.match(/^res\/(?:mipmap|drawable)([^/]*)\/([^/]+)\.(png|webp)$/i);
      if (!m) continue;
      const base = m[2].toLowerCase();
      if (!/(launcher|app_icon|^icon|logo)/.test(base) || /background|monochrome|banner/.test(base)) continue;
      const fg = /foreground/.test(base); // adaptive icon: hanya lapisan depan (transparan)
      const dens = Object.entries(DENSITY).find(([k]) => m[1].toLowerCase().includes(k));
      const score = (fg ? 0 : 100000) + (dens ? dens[1] : 100) * 10 + (base.includes('round') ? 0 : 5) + (base === 'ic_launcher' ? 3 : 0);
      if (!best || score > best.score) best = { en, ext: m[3].toLowerCase(), score, fg };
    }
    if (!best) {
      const imgs = entries.map((e) => e.name).filter((n) => /^res\/.*\.(png|webp)$/i.test(n));
      console.warn(`! ikon tidak ditemukan di ${apkPath}. Contoh gambar di dalam APK (${imgs.length}): ${imgs.slice(0, 8).join(', ') || '-'}`);
      return null;
    }
    await mkdir(iconsDir, { recursive: true });
    const fileName = `${id}.${best.ext}`;
    await writeFile(join(iconsDir, fileName), entryData(buf, best.en));
    return { src: `/icons/${fileName}`, fg: best.fg };
  } catch (err) {
    console.warn(`! ikon tidak bisa dibaca dari ${apkPath}: ${err.message}`);
    return null;
  }
}

const sha256 = (path) =>
  new Promise((ok, fail) => {
    const hash = createHash('sha256');
    createReadStream(path).on('data', (c) => hash.update(c)).on('error', fail).on('end', () => ok(hash.digest('hex')));
  });

await rm(iconsDir, { recursive: true, force: true }); // ikon dibuat ulang tiap build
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
      if (!r.icon) { const ic = await extractIcon(path, name.replace(/[^\w.-]/g, '_')); if (ic) { item.icon = ic.src; if (ic.fg) item.iconFg = true; if (ic.bg) item.iconBg = ic.bg; } }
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
  const icon = await extractIcon(path, name.replace(/[^\w.-]/g, '_'));
  releases.push({ version, file: name, ...(icon && { icon: icon.src, ...(icon.fg && { iconFg: true }), ...(icon.bg && { iconBg: icon.bg }) }), size: info.size, sha256: await sha256(path), date: info.mtime.toISOString().slice(0, 10), notes: [] });
  console.log(`+ ${name}: terdeteksi otomatis sebagai versi ${version} (tambahkan catatan di data/releases.json bila perlu).`);
}

// Cadangan: jika ikon tidak terbaca dari APK, pakai public/assets/icon.(png|webp|jpg|svg) bila ada.
const fallback = ['png', 'webp', 'jpg', 'svg'].find((e) => existsSync(join(root, 'public', 'assets', `icon.${e}`)));
for (const r of releases) {
  if (r.icon) continue;
  if (fallback) r.icon = `/assets/icon.${fallback}`;
  else if (r.file) console.warn(`! ${r.file}: ikon tidak ditemukan di APK. Taruh gambar di public/assets/icon.png sebagai cadangan.`);
}

releases.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify({ app: data.app || {}, releases }, null, 2) + '\n');
console.log(`OK: ${releases.length} rilis ditulis ke public/data/releases.json`);
