// Menemukan ikon aplikasi dari dalam APK dengan cara yang sama seperti Android:
// AndroidManifest.xml (<application android:icon>) -> resources.arsc -> path file gambar.
// Mendukung ikon biasa (PNG/WebP, termasuk nama file yang diacak) dan adaptive icon
// (lapisan depan + latar warna/gambar). Tanpa dependensi.

const u16 = (b, o) => b.readUInt16LE(o);
const u32 = (b, o) => b.readUInt32LE(o);

function readPool(b, off) {
  const count = u32(b, off + 8), flags = u32(b, off + 16), start = u32(b, off + 20), hs = u16(b, off + 2);
  const utf8 = !!(flags & 0x100);
  const out = [];
  for (let i = 0; i < count; i++) {
    let p = off + start + u32(b, off + hs + i * 4);
    if (utf8) {
      if (b[p++] & 0x80) p++;
      let n = b[p++];
      if (n & 0x80) n = ((n & 0x7f) << 8) | b[p++];
      out.push(b.toString('utf8', p, p + n));
    } else {
      let n = u16(b, p); p += 2;
      if (n & 0x8000) { n = ((n & 0x7fff) << 16) | u16(b, p); p += 2; }
      out.push(b.toString('utf16le', p, p + n * 2));
    }
  }
  return out;
}

// Binary XML -> daftar elemen beserta atributnya
function parseAxml(b) {
  const els = [];
  let pool = [];
  let p = u16(b, 2);
  while (p + 8 <= b.length) {
    const type = u16(b, p), size = u32(b, p + 4);
    if (size < 8) break;
    if (type === 0x0001) pool = readPool(b, p);
    else if (type === 0x0102) {
      const attrStart = u16(b, p + 24), attrSize = u16(b, p + 26), count = u16(b, p + 28);
      const attrs = [];
      for (let i = 0, a = p + 16 + attrStart; i < count; i++, a += attrSize) {
        const raw = u32(b, a + 8);
        attrs.push({ name: pool[u32(b, a + 4)], raw: raw === 0xffffffff ? null : pool[raw], type: b[a + 15], data: u32(b, a + 16) });
      }
      els.push({ name: pool[u32(b, p + 20)], attrs });
    }
    p += size;
  }
  return els;
}

// resources.arsc -> tabel resource: id -> daftar nilai per konfigurasi
function parseArsc(b) {
  let p = u16(b, 2), global = [];
  const pkgs = [];
  while (p + 8 <= b.length) {
    const type = u16(b, p), size = u32(b, p + 4);
    if (size < 8) break;
    if (type === 0x0001 && !global.length) global = readPool(b, p);
    else if (type === 0x0200) pkgs.push(parsePackage(b, p, size));
    p += size;
  }
  return { global, pkgs };
}
function parsePackage(b, p, size) {
  const id = u32(b, p + 8), hs = u16(b, p + 2), end = p + size;
  const types = new Map();
  for (let q = p + hs; q + 8 <= end;) {
    const t = u16(b, q), h = u16(b, q + 2), s = u32(b, q + 4);
    if (s < 8) break;
    if (t === 0x0201) {
      const tid = b[q + 8], flags = b[q + 9], cnt = u32(b, q + 12), es = u32(b, q + 16);
      const density = u16(b, q + 20 + 14);
      const entries = new Map();
      for (let i = 0; i < cnt; i++) {
        let idx = i, off;
        const v = u32(b, q + h + i * 4);
        if (flags & 1) { idx = v & 0xffff; off = (v >>> 16) * 4; }
        else { if (v === 0xffffffff) continue; off = v; }
        const e = q + es + off, esz = u16(b, e);
        if (u16(b, e + 2) & 1) continue; // entri kompleks (map), tidak relevan untuk ikon
        entries.set(idx, { dt: b[e + esz + 3], data: u32(b, e + esz + 4) });
      }
      if (!types.has(tid)) types.set(tid, []);
      types.get(tid).push({ density, entries });
    }
    q += s;
  }
  return { id, types };
}

const dens = (d) => (d === 0 || d === 0xfffe || d === 0xffff ? 1 : d); // anydpi/nodpi/default = terendah
const hex = (n) => '#' + (n & 0xffffff).toString(16).padStart(6, '0');

export function findIcon(read) {
  const manifest = read('AndroidManifest.xml');
  if (!manifest) return null;
  const app = parseAxml(manifest).find((e) => e.name === 'application');
  const attr = app?.attrs.find((a) => a.name === 'icon');
  if (!attr) return null;
  if (attr.type === 0x03 && attr.raw) return { img: attr.raw };

  const arscBuf = read('resources.arsc');
  if (!arscBuf) return null;
  const arsc = parseArsc(arscBuf);

  // Resolve id resource -> { img | xml | color }
  const resolve = (id, depth = 0) => {
    if (depth > 4) return null;
    const pkg = arsc.pkgs.find((x) => x.id === id >>> 24);
    if (!pkg) return null;
    const cands = [];
    for (const c of pkg.types.get((id >>> 16) & 0xff) || []) {
      const v = c.entries.get(id & 0xffff);
      if (v) cands.push({ ...v, d: dens(c.density) });
    }
    const files = cands.filter((c) => c.dt === 0x03).map((c) => ({ path: arsc.global[c.data] || '', d: c.d }));
    const imgs = files.filter((f) => /\.(png|webp)$/i.test(f.path)).sort((a, b) => b.d - a.d);
    if (imgs.length) return { img: imgs[0].path };
    const xml = files.find((f) => /\.xml$/i.test(f.path));
    if (xml) return { xml: xml.path };
    const color = cands.find((c) => c.dt === 0x1c || c.dt === 0x1d);
    if (color) return { color: hex(color.data) };
    const ref = cands.find((c) => c.dt === 0x01);
    return ref ? resolve(ref.data, depth + 1) : null;
  };
  const layer = (el, depth = 0) => {
    const a = el?.attrs.find((x) => x.name === 'drawable');
    if (!a) return null;
    const r = a.type === 0x01 ? resolve(a.data) : a.type === 0x03 && a.raw ? { img: a.raw } : null;
    if (r?.xml && depth < 2) { // mis. <inset> yang membungkus gambar
      const buf = read(r.xml);
      return buf ? layer(parseAxml(buf).find((e) => e.name !== 'adaptive-icon') , depth + 1) : null;
    }
    return r;
  };

  const top = attr.type === 0x01 ? resolve(attr.data) : null;
  if (!top) return null;
  if (top.img) return { img: top.img };
  if (!top.xml) return null;

  // Adaptive icon: gabungkan lapisan depan + latar
  const xmlBuf = read(top.xml);
  if (!xmlBuf) return null;
  const els = parseAxml(xmlBuf);
  const fg = layer(els.find((e) => e.name === 'foreground'));
  if (!fg?.img) return null; // vektor XML tidak bisa dirender, pakai cadangan
  const bg = layer(els.find((e) => e.name === 'background'));
  return { img: fg.img, fg: true, ...(bg?.color && { bgColor: bg.color }), ...(bg?.img && { bgImg: bg.img }) };
}
