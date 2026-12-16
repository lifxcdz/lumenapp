(() => {
  const $ = (s, el = document) => el.querySelector(s);

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (v) => {
    if (!v) return '';
    const d = new Date(v);
    return isNaN(d) ? esc(v) : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  };
  const fmtSize = (b) => {
    if (!b) return '';
    const mb = b / 1048576;
    return mb >= 1 ? `${mb.toFixed(mb >= 100 ? 0 : 1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
  };
  const href = (r) => (r.file ? `/downloads/${encodeURIComponent(r.file)}` : r.url);
  // Latar adaptive icon: warna (#rrggbb) atau gambar
  const bgStyle = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? `background:${v}` : /^\/icons\/[\w.-]+$/.test(v || '') ? `background:url(${v}) center/cover` : '');
  const iconDown = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3v10m0 0l-4-4m4 4l4-4M4 16h12"/></svg>';

  // Catatan rilis: array atau teks per baris -> daftar poin
  const notesHTML = (notes) => {
    const items = (Array.isArray(notes) ? notes : String(notes || '').split('\n')).map((t) => String(t).trim()).filter(Boolean);
    if (!items.length) return '<p class="note-text">Pembaruan dan perbaikan umum.</p>';
    return `<ul class="note-list">${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  };

  // Navigasi
  $('#year').textContent = new Date().getFullYear();
  const nav = $('#nav'), btn = $('#menuBtn');
  btn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
  });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });

  // Tandai menu aktif saat scroll
  const links = [...nav.querySelectorAll('a')];
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${en.target.id}`));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['unduh', 'riwayat', 'panduan', 'faq'].forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  function renderEmpty(el, list) {
    el.innerHTML = `<div class="empty-state">
      <div class="ico"><svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7l7-4 7 4v6l-7 4-7-4V7z"/><path d="M3 7l7 4 7-4M10 11v6"/></svg></div>
      <h2>Rilis belum tersedia</h2>
      <p>Versi pertama akan muncul di sini setelah dipublikasikan. Silakan kembali lagi nanti.</p></div>`;
    list.innerHTML = '<p class="state-loading" style="padding:24px 26px;margin:0">Belum ada riwayat versi.</p>';
  }

  function renderLatest(el, r, app) {
    const size = fmtSize(r.size);
    el.innerHTML = `
      <div class="latest-top"><span class="badge">Rilis terbaru</span><span class="latest-date">${fmtDate(r.date)}</span></div>
      <div class="latest-id">${r.icon ? `<span class="app-icon${r.iconFg ? ' fg' : ''}" style="${esc(bgStyle(r.iconBg))}"><img src="${esc(r.icon)}" alt="" width="64" height="64"></span>` : ''}
        <div><p class="latest-version">Versi ${esc(r.version)}</p>
        <p class="latest-sub">${esc(app.name || 'LUMEN')} untuk Android</p></div></div>
      <dl class="facts">
        <div><dt>Ukuran</dt><dd>${size || '—'}</dd></div>
        <div><dt>Format</dt><dd>APK</dd></div>
        <div><dt>Kebutuhan</dt><dd>${esc(r.minAndroid || app.minAndroid || 'Android')}</dd></div>
      </dl>
      <a class="btn primary" href="${esc(href(r))}" ${r.file ? 'download' : 'target="_blank" rel="noopener"'}>${iconDown}Unduh APK${size ? ` · ${size}` : ''}</a>
      <div class="release-notes"><h3>Yang baru di versi ini</h3>${notesHTML(r.notes)}</div>
      ${r.sha256 ? `<div class="hash"><div class="hash-label">Checksum SHA-256</div>
        <div class="hash-box"><code title="${esc(r.sha256)}">${esc(r.sha256)}</code><button class="copy" type="button" data-copy="${esc(r.sha256)}">Salin</button></div></div>` : ''}`;
  }

  function renderHistory(list, releases) {
    list.innerHTML = releases.map((r, i) => {
      const size = fmtSize(r.size);
      return `<article class="rel">
        <div class="rel-side"><div><div class="rel-ver">Versi ${esc(r.version)}</div><div class="rel-date">${fmtDate(r.date)}</div></div>${i === 0 ? '<span class="badge">Terbaru</span>' : ''}</div>
        <div class="rel-body">${notesHTML(r.notes)}${size ? `<div class="rel-meta">${size} · APK</div>` : ''}</div>
        <a class="dl" href="${esc(href(r))}" ${r.file ? 'download' : 'target="_blank" rel="noopener"'} aria-label="Unduh versi ${esc(r.version)}">${iconDown}Unduh</a>
      </article>`;
    }).join('');
  }

  // Salin checksum
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Tersalin'; b.classList.add('done'); }
    catch { b.textContent = 'Gagal'; }
    setTimeout(() => { b.textContent = 'Salin'; b.classList.remove('done'); }, 1800);
  });

  async function init() {
    const latest = $('#latest'), list = $('#versionList');
    try {
      const res = await fetch('/data/releases.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      const { app = {}, releases = [] } = await res.json();

      document.querySelectorAll('[data-app-name]').forEach((n) => { n.textContent = app.name || 'LUMEN'; });
      if (app.description) $('#appDescription').textContent = app.description;
      if (app.name) document.title = `${app.name} — Unduh untuk Android`;

      if (!releases.length) return renderEmpty(latest, list);
      renderLatest(latest, releases[0], app);
      if (releases[0].icon) {
        document.querySelectorAll('.brand-mark').forEach((m) => { m.classList.add('has-img'); if (releases[0].iconFg) { m.classList.add('fg'); m.style.cssText = bgStyle(releases[0].iconBg); } m.innerHTML = `<img src="${esc(releases[0].icon)}" alt="">`; });
        const fav = document.querySelector('link[rel=icon]'); if (fav) fav.href = releases[0].icon;
      }
      renderHistory(list, releases);
    } catch {
      latest.innerHTML = '<div class="empty-state"><h2>Gagal memuat data</h2><p>Periksa koneksi internet Anda, lalu muat ulang halaman.</p></div>';
      list.innerHTML = '';
    }
  }
  init();
})();
