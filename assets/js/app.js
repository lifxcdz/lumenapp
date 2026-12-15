const $ = (s) => document.querySelector(s);
$('#year').textContent = new Date().getFullYear();
$('#menuBtn').addEventListener('click',()=> $('nav').classList.toggle('open'));
document.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=> $('nav').classList.remove('open')));
const dateLabel = value => value ? new Date(value).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}) : 'Tanggal tidak tersedia';
const escapeHTML = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function loadReleases(){
 const list=$('#versionList'), latest=$('#latest');
 try{
  const response=await fetch('/api/releases');
  if(!response.ok) throw new Error('API belum siap. Pastikan Vercel Blob sudah dikonfigurasi.');
  const data=await response.json(), releases=data.releases||[];
  $('#releaseCount').textContent=releases.length;
  if(!releases.length){latest.classList.add('hidden');$('#emptyLatest').classList.remove('hidden');list.innerHTML='<p class="empty">Belum ada riwayat versi. APK akan tampil setelah admin mengunggahnya.</p>';return;}
  const newest=releases[0];
  latest.classList.remove('hidden');$('#emptyLatest').classList.add('hidden');
  latest.querySelector('.release-info').innerHTML=`<span class="tag">VERSI TERBARU · ${escapeHTML(newest.version)}</span><h3>${escapeHTML(newest.name||'LUMEN')}</h3><p>${escapeHTML(newest.notes||'Rilis aplikasi LUMEN.')}</p>`;
  latest.querySelector('.release-action').innerHTML=`<a class="btn primary" href="${escapeHTML(newest.url)}" target="_blank" rel="noopener">Unduh APK <span>↓</span></a><small>${newest.size?`${(newest.size/1048576).toFixed(1)} MB`:'APK'} · ${dateLabel(newest.uploadedAt)}</small>`;
  list.innerHTML=releases.map(r=>`<article class="version-item"><i class="version-dot"></i><div class="version-main"><strong>Versi ${escapeHTML(r.version)}</strong><p>${escapeHTML(r.notes||'Pembaruan aplikasi LUMEN.')}</p></div><span class="version-date">${dateLabel(r.uploadedAt)}</span><a class="download-small" href="${escapeHTML(r.url)}" target="_blank" rel="noopener">Unduh ↓</a></article>`).join('');
 }catch(e){list.innerHTML=`<p class="empty">${escapeHTML(e.message)}</p>`;latest.classList.add('hidden');$('#emptyLatest').classList.remove('hidden');$('#emptyLatest').textContent=e.message;}
}
$('#adminForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const file=$('#apkFile').files[0], status=$('#formStatus'), button=$('#uploadBtn');
 if(!file||!file.name.toLowerCase().endsWith('.apk')){status.textContent='Pilih file dengan format .apk.';status.className='form-status error';return;}
 const password=$('#password').value;
 button.disabled=true;button.textContent='Menyiapkan upload…';status.className='form-status';status.textContent='Meminta izin upload ke server…';
 try{
  const { upload } = await import('https://cdn.jsdelivr.net/npm/@vercel/blob@latest/+esm');
  const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');\n  const pathname=`releases/${Date.now()}-${safeName}`;\n  await upload(pathname,file,{
   access:'public',handleUploadUrl:'/api/upload',
   clientPayload:JSON.stringify({password,name:$('#appName').value,version:$('#version').value,notes:$('#notes').value}),
   onUploadProgress: p=>{button.textContent=`Mengunggah ${Math.round(p.percentage)}%`;status.textContent='File sedang diunggah ke penyimpanan.';}
  });
  status.textContent='Upload berhasil. Memuat ulang daftar versi…';$('#adminForm').reset();$('#appName').value='LUMEN';await loadReleases();
 }catch(err){status.textContent=err.message||'Upload gagal. Periksa password dan konfigurasi Blob.';status.className='form-status error';}
 finally{button.disabled=false;button.innerHTML='Unggah versi <span>↑</span>';}
});
loadReleases();