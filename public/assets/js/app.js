(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (v) => {
    if (!v) return '';
    const d = new Date(v);
    return isNaN(d) ? esc(v) : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  };
  const fmtSize = (b) => {
    if (!b) return '';
    const mb = b / 1048576;
    return mb >= 1 ? `${mb.toFixed(mb >= 100 ? 0 : 1)} mb` : `${Math.max(1, Math.round(b / 1024))} kb`;
  };
  const href = (r) => (r.file ? `/downloads/${encodeURIComponent(r.file)}` : r.url);
  // latar adaptive icon: warna (#rrggbb) atau gambar
  const bgStyle = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? `background:${v}` : /^\/icons\/[\w.-]+$/.test(v || '') ? `background:url(${v}) center/cover` : '');
  const iconDown = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19.5h14"/></svg>';

  // catatan rilis: array atau teks per baris -> daftar poin
  const notesHTML = (notes) => {
    const items = (Array.isArray(notes) ? notes : String(notes || '').split('\n')).map((t) => String(t).trim()).filter(Boolean);
    if (!items.length) return '<p class="note-text">pembaruan dan perbaikan umum.</p>';
    return `<ul class="note-list">${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  };

  /* ---------- muncul saat scroll (bouncy) ---------- */
  const revealIO = 'IntersectionObserver' in window && !reduce
    ? new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' })
    : null;
  const observeReveals = () => document.querySelectorAll('.reveal:not(.in)').forEach((el) => (revealIO ? revealIO.observe(el) : el.classList.add('in')));

  /* ---------- dock: indikator jelly ---------- */
  $('#year').textContent = new Date().getFullYear();
  const dock = $('#dock'), ind = $('#dockInd');
  const links = [...dock.querySelectorAll('a')];
  let current = null;
  function place(link, animate = true) {
    if (!link) return;
    if (!animate) ind.classList.add('still');
    ind.style.left = `${link.offsetLeft}px`;
    ind.style.width = `${link.offsetWidth}px`;
    if (animate && !reduce) { ind.classList.remove('go'); void ind.offsetWidth; ind.classList.add('go'); }
    if (!animate) { void ind.offsetWidth; ind.classList.remove('still'); }
  }
  function setActive(id, animate = true) {
    const link = links.find((a) => a.dataset.sec === id);
    if (!link || link === current) return;
    current = link;
    links.forEach((a) => a.classList.toggle('active', a === link));
    place(link, animate);
  }
  setActive('unduh', false);
  addEventListener('resize', () => place(current, false));
  addEventListener('load', () => place(current, false));
  if (document.fonts?.ready) document.fonts.ready.then(() => place(current, false));

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) setActive(en.target.id); }), { rootMargin: '-45% 0px -50% 0px' });
    ['unduh', 'riwayat', 'panduan', 'faq'].forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }
  links.forEach((a) => a.addEventListener('click', () => setActive(a.dataset.sec)));

  /* ---------- render ---------- */
  function renderEmpty(el, list) {
    el.innerHTML = `<div class="empty-state">
      <div class="ico"><svg width="26" height="26" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7l7-4 7 4v6l-7 4-7-4V7z"/><path d="M3 7l7 4 7-4M10 11v6"/></svg></div>
      <h2>rilis belum tersedia</h2>
      <p>versi pertama akan muncul di sini setelah dipublikasikan. silakan kembali lagi nanti.</p></div>`;
    list.innerHTML = '<p class="state-loading">belum ada riwayat versi.</p>';
  }

  function renderLatest(el, r, app) {
    const size = fmtSize(r.size);
    el.innerHTML = `
      <div class="latest-top"><span class="badge">rilis terbaru</span><span class="latest-date">${fmtDate(r.date)}</span></div>
      <div class="latest-id">${r.icon ? `<span class="app-icon${r.iconFg ? ' fg' : ''}" style="${esc(bgStyle(r.iconBg))}"><img src="${esc(r.icon)}" alt="" width="76" height="76"></span>` : ''}
        <div><p class="latest-version">versi ${esc(r.version)}</p>
        <p class="latest-sub">${esc(app.name || 'lumen')} untuk android</p></div></div>
      <dl class="facts">
        <div class="fact"><dt>ukuran</dt><dd>${size || '—'}</dd></div>
        <div class="fact"><dt>format</dt><dd>apk</dd></div>
        <div class="fact"><dt>kebutuhan</dt><dd>${esc(r.minAndroid || app.minAndroid || 'android')}</dd></div>
      </dl>
      <a class="btn primary" href="${esc(href(r))}" ${r.file ? 'download' : 'target="_blank" rel="noopener"'}>${iconDown}unduh apk${size ? ` · ${size}` : ''}</a>
      <div class="release-notes"><h3>yang baru di versi ini</h3>${notesHTML(r.notes)}</div>
      ${r.sha256 ? `<div class="hash"><div class="hash-label">checksum sha-256</div>
        <div class="hash-box"><code title="${esc(r.sha256)}">${esc(r.sha256)}</code><button class="copy" type="button" data-copy="${esc(r.sha256)}">salin</button></div></div>` : ''}`;
  }

  function renderHistory(list, releases) {
    list.innerHTML = releases.map((r, i) => {
      const size = fmtSize(r.size);
      return `<article class="rel gummy-card reveal" style="--d:${Math.min(i, 4)}">
        <div class="rel-side"><div><div class="rel-ver">versi ${esc(r.version)}</div><div class="rel-date">${fmtDate(r.date)}</div></div>${i === 0 ? '<span class="badge">terbaru</span>' : ''}</div>
        <div class="rel-body">${notesHTML(r.notes)}${size ? `<div class="rel-meta">${size} · apk</div>` : ''}</div>
        <a class="dl" href="${esc(href(r))}" ${r.file ? 'download' : 'target="_blank" rel="noopener"'} aria-label="unduh versi ${esc(r.version)}">${iconDown}unduh</a>
      </article>`;
    }).join('');
  }

  // salin checksum + goyang ikon saat disentuh
  document.addEventListener('click', async (e) => {
    const icon = e.target.closest('.app-icon');
    if (icon) { icon.classList.remove('wob'); void icon.offsetWidth; icon.classList.add('wob'); }
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'tersalin'; b.classList.add('done'); }
    catch { b.textContent = 'gagal'; }
    setTimeout(() => { b.textContent = 'salin'; b.classList.remove('done'); }, 1800);
  });

  async function init() {
    const latest = $('#latest'), list = $('#versionList');
    try {
      const res = await fetch('/data/releases.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      const { app = {}, releases = [] } = await res.json();

      document.querySelectorAll('[data-app-name]').forEach((n) => { n.textContent = app.name || 'lumen'; });
      if (app.description) $('#appDescription').textContent = app.description;
      if (app.name) document.title = `${app.name} — unduh untuk android`.toLowerCase();

      if (!releases.length) { renderEmpty(latest, list); return; }
      renderLatest(latest, releases[0], app);
      if (releases[0].icon) {
        document.querySelectorAll('.brand-mark').forEach((m) => {
          m.classList.add('has-img');
          if (releases[0].iconFg) { m.classList.add('fg'); m.style.cssText = bgStyle(releases[0].iconBg); }
          m.innerHTML = `<img src="${esc(releases[0].icon)}" alt="">`;
        });
        const fav = document.querySelector('link[rel=icon]'); if (fav) fav.href = releases[0].icon;
      }
      renderHistory(list, releases);
    } catch {
      latest.innerHTML = '<div class="empty-state"><h2>gagal memuat data</h2><p>periksa koneksi internet anda, lalu muat ulang halaman.</p></div>';
      list.innerHTML = '';
    } finally {
      observeReveals();
      requestAnimationFrame(() => place(current, false));
    }
  }
  observeReveals();
  init();
})();
