import { list } from '@vercel/blob';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { blobs } = await list({ prefix: 'releases/' });
    const apkBlobs = blobs.filter(b => /\.apk$/i.test(b.pathname));
    const metaBlobs = blobs.filter(b => b.pathname.startsWith('metadata/') && b.pathname.endsWith('.json'));
    const metadata = await Promise.all(metaBlobs.map(async b => {
      try { const r = await fetch(b.url); return await r.json(); } catch { return null; }
    }));
    const releases = apkBlobs.map(apk => {
      const meta = metadata.find(m => m && m.pathname === apk.pathname) || {};
      return {
        id: apk.pathname,
        name: meta.name || apk.pathname.split('/').pop(),
        version: meta.version || 'Versi tersedia',
        notes: meta.notes || '',
        uploadedAt: meta.uploadedAt || apk.uploadedAt,
        size: meta.size || null,
        url: apk.url
      };
    }).sort((a,b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));
    return res.status(200).json({ appName: 'LUMEN', releases });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Gagal memuat daftar APK. Periksa konfigurasi Vercel Blob.' });
  }
}