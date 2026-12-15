import { handleUpload } from '@vercel/blob/client';
import { put } from '@vercel/blob';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const jsonResponse = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        let data = {};
        try { data = JSON.parse(clientPayload || '{}'); } catch {}
        if (!process.env.ADMIN_PASSWORD || data.password !== process.env.ADMIN_PASSWORD) {
          throw new Error('Password admin salah.');
        }
        if (!pathname.toLowerCase().endsWith('.apk')) throw new Error('Hanya file APK yang diizinkan.');
        return {
          allowedContentTypes: ['application/vnd.android.package-archive', 'application/octet-stream'],
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({
            name: String(data.name || 'LUMEN').slice(0,80),
            version: String(data.version || 'Versi baru').slice(0,40),
            notes: String(data.notes || '').slice(0,2000),
            uploadedAt: new Date().toISOString()
          })
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const meta = JSON.parse(tokenPayload || '{}');
        await put(`metadata/${encodeURIComponent(blob.pathname)}.json`, JSON.stringify({
          ...meta, pathname: blob.pathname, size: blob.size, url: blob.url
        }), { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
      }
    });
    return res.status(200).json(jsonResponse);
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Upload gagal.' });
  }
}