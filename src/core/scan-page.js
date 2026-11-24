'use strict';
// Halaman telefon (HTML tunggal) untuk mengambil gambar borang OMR dan menghantarnya ke komputer.

function phonePage({ token, valid }) {
  return `<!doctype html>
<html lang="ms"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#141414"><title>MyKlas Imbas</title>
<style>
:root{--ink:#141414;--gold:#C9A227;--gold2:#A8841A;--paper:#FAF8F3;--line:#E7E2D8;--mut:#5E5A52}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--paper);color:var(--ink);-webkit-tap-highlight-color:transparent}
header{background:var(--ink);color:#fff;padding:14px 16px;display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:2}
.logo{font-weight:700;font-size:20px}.logo b{color:var(--gold)}.sub{font-size:12px;color:#bdbdbd}
main{padding:16px;display:flex;flex-direction:column;gap:14px;max-width:560px;margin:0 auto}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px}
.exam{display:flex;flex-direction:column;gap:4px}.exam h1{margin:0;font-size:19px}.mut{color:var(--mut);font-size:13px}
.bar{height:8px;border-radius:99px;background:#F2EEE6;overflow:hidden;margin-top:8px}.bar i{display:block;height:100%;background:var(--gold);width:0}
.big{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:72px;border:0;border-radius:16px;background:var(--gold);color:var(--ink);font:inherit;font-size:20px;font-weight:700;cursor:pointer}
.big:active{transform:scale(.98)}.big[aria-disabled=true]{opacity:.55}
.alt{display:block;text-align:center;margin-top:10px;font-size:14px;color:var(--mut)}
.tips{margin:0;padding-left:18px;font-size:13px;color:#4A463F;line-height:1.6}
.res{border-radius:14px;padding:16px;display:none;flex-direction:column;gap:6px}
.res.ok{display:flex;background:#E3F9EC;color:#0B5D2E;border:1px solid #BFE9CF}
.res.warn{display:flex;background:#FBF6E9;color:#5b470d;border:1px solid #E5D49A}
.res.err{display:flex;background:#FFF1EB;color:#9A3412;border:1px solid #F3C9B4}
.res .t{font-size:18px;font-weight:700}.res .s{font-size:14px}
.score{font-size:32px;font-weight:800;font-variant-numeric:tabular-nums}
.hist{display:flex;flex-direction:column}.hist div{display:flex;justify-content:space-between;gap:8px;padding:9px 0;border-top:1px solid #F2EEE6;font-size:14px}
.hist div:first-child{border-top:0}.tag{font-size:11px;font-weight:700;padding:2px 7px;border-radius:99px;background:#F6EED8;color:#7A6118}
.spin{width:22px;height:22px;border:3px solid rgba(20,20,20,.25);border-top-color:var(--ink);border-radius:50%;animation:s 1s linear infinite}@keyframes s{to{transform:rotate(360deg)}}
footer{text-align:center;font-size:11px;color:#8F8F8F;padding:18px}
input[type=file]{position:absolute;width:1px;height:1px;opacity:0}
</style></head><body>
<header><div><div class="logo">My<b>Klas</b> Imbas</div><div class="sub">Imbas borang OMR · tanda di komputer</div></div></header>
<main>
${valid ? `
<section class="card exam" aria-live="polite"><span class="mut" id="cls">Memuatkan…</span><h1 id="ename">—</h1>
<span class="mut"><span id="done">0</span> / <span id="total">0</span> murid diimbas</span><div class="bar"><i id="prog"></i></div>
<span class="mut" id="keywarn" style="display:none;color:#9A3412;font-weight:600">Skema jawapan belum diisi di komputer — markah akan dikira bila skema dimasukkan.</span></section>

<label class="big" id="shoot" for="cam"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span id="shootTxt">Ambil gambar borang</span></label>
<input id="cam" type="file" accept="image/*" capture="environment">
<label class="alt" for="pick">atau pilih gambar sedia ada</label><input id="pick" type="file" accept="image/*">

<section class="res" id="res" role="status" aria-live="assertive"><span class="t" id="rt"></span><span class="score" id="rs"></span><span class="s" id="rd"></span></section>

<section class="card"><strong style="font-size:15px">Petua gambar yang baik</strong><ul class="tips">
<li>Letak kertas di atas meja rata. Pegang telefon <b>selari</b> dengan kertas.</li>
<li>Pastikan <b>keempat-empat segi empat hitam</b> di penjuru kelihatan.</li>
<li>Elak bayang telefon/tangan dan cahaya terlalu terang.</li></ul></section>

<section class="card"><strong style="font-size:15px">Imbasan sesi ini</strong><div class="hist" id="hist"><div class="mut">Belum ada.</div></div></section>
` : `<section class="card"><h1 style="margin:0 0 6px;font-size:19px">Sesi imbasan tamat</h1><p class="mut" style="margin:0">Buka skrin Imbas OMR di komputer dan imbas kod QR yang baharu.</p></section>`}
</main>
<footer>© 2026 MyKlas · Ts Abd Rahman · Gambar dihantar terus ke komputer guru dalam rangkaian yang sama.</footer>
${valid ? `<script>
const T=${JSON.stringify(token)};const $=id=>document.getElementById(id);let busy=false;
async function info(){try{const r=await fetch('/api/'+T+'/info');const j=await r.json();if(!j.ok)return fail(j.error);
$('ename').textContent=j.exam.name;$('cls').textContent=[j.exam.class_name,j.exam.subject,j.exam.questions+' soalan'].filter(Boolean).join(' · ');
$('done').textContent=j.done;$('total').textContent=j.total;$('prog').style.width=(j.total?Math.round(j.done/j.total*100):0)+'%';
$('keywarn').style.display=j.keyMissing?'block':'none';hist(j.recent)}catch(e){}}
function hist(list){const h=$('hist');if(!list||!list.length)return;h.innerHTML='';for(const x of list){const d=document.createElement('div');
d.innerHTML=x.ok?'<span>'+(x.studentNo!=null?String(x.studentNo).padStart(2,'0')+' · ':'')+esc(x.name||'Tidak dipadan')+'</span><span>'+(x.total?x.score+'/'+x.total:'—')+(x.needsReview?' <span class=tag>Semak</span>':'')+'</span>':'<span>Gagal</span><span class=tag>Ulang</span>';h.appendChild(d)}}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function show(kind,t,s,d){const r=$('res');r.className='res '+kind;$('rt').textContent=t;$('rs').textContent=s||'';$('rd').textContent=d||''}
function fail(m){show('err','Tidak berjaya',"",m)}
function setBusy(b,txt){busy=b;$('shoot').setAttribute('aria-disabled',b);$('shootTxt').innerHTML=b?'<span class=spin></span> '+txt:'Ambil gambar borang'}
async function shrink(file){const max=2200;try{const bmp=await createImageBitmap(file,{imageOrientation:'from-image'});const k=Math.min(1,max/Math.max(bmp.width,bmp.height));
const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
return await new Promise(r=>c.toBlob(r,'image/jpeg',0.88))}catch(e){return file}}
async function send(file){if(!file||busy)return;setBusy(true,'Menghantar…');show('warn','Sedang diproses…','','Gambar sedang dihantar & ditanda di komputer.');
try{const blob=await shrink(file);setBusy(true,'Menanda…');const r=await fetch('/api/'+T+'/scan',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob});const j=await r.json();
if(!j.ok){fail(j.error||'Ralat');navigator.vibrate&&navigator.vibrate([60,60,60])}
else{const who=(j.studentNo!=null?String(j.studentNo).padStart(2,'0')+' · ':'')+(j.name||'Nombor tidak dipadankan');
const sc=j.total?j.score+' / '+j.total+'  ('+j.percent+'%)':'Skema belum diisi';
if(j.needsReview||!j.matched)show('warn','✓ Diterima — perlu semakan',sc,who+(j.flagged&&j.flagged.length?' · Soalan '+j.flagged.join(', ')+' perlu disemak di komputer':' · Sila sahkan murid di komputer'));
else show('ok','✓ '+who,sc,j.replaced?'Keputusan lama digantikan.':'Disimpan. Ambil gambar kertas seterusnya.');navigator.vibrate&&navigator.vibrate(80)}
info()}catch(e){fail('Tidak dapat menghubungi komputer. Pastikan telefon & komputer dalam Wi-Fi yang sama dan MyKlas masih terbuka.')}
setBusy(false);$('cam').value='';$('pick').value=''}
$('cam').addEventListener('change',e=>send(e.target.files[0]));$('pick').addEventListener('change',e=>send(e.target.files[0]));
info();setInterval(info,8000);
</script>` : ''}
</body></html>`;
}

/** Halaman telefon "Snap Surat" — ambil gambar setiap halaman surat; komputer menggabungkannya menjadi satu PDF. */
function letterPage({ token }) {
  return `<!doctype html>
<html lang="ms"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#141414"><title>MyKlas Snap Surat</title>
<style>
:root{--ink:#141414;--gold:#C9A227;--paper:#FAF8F3;--line:#E7E2D8;--mut:#5E5A52}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--paper);color:var(--ink);-webkit-tap-highlight-color:transparent}
header{background:var(--ink);color:#fff;padding:14px 16px;position:sticky;top:0}.logo{font-weight:700;font-size:20px}.logo b{color:var(--gold)}.sub{font-size:12px;color:#bdbdbd}
main{padding:16px;display:flex;flex-direction:column;gap:14px;max-width:560px;margin:0 auto}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px}
.big{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:72px;border:0;border-radius:16px;background:var(--gold);color:var(--ink);font:inherit;font-size:20px;font-weight:700;cursor:pointer}
.big[aria-disabled=true]{opacity:.55}.alt{display:block;text-align:center;margin-top:10px;font-size:14px;color:var(--mut)}
.n{font-size:40px;font-weight:800;font-variant-numeric:tabular-nums}.mut{color:var(--mut);font-size:13px}
.msg{border-radius:12px;padding:12px 14px;font-size:14px;display:none}.msg.ok{display:block;background:#E3F9EC;color:#0B5D2E}.msg.err{display:block;background:#FFF1EB;color:#9A3412}
.tips{margin:0;padding-left:18px;font-size:13px;color:#4A463F;line-height:1.6}
.spin{display:inline-block;width:20px;height:20px;border:3px solid rgba(20,20,20,.25);border-top-color:var(--ink);border-radius:50%;animation:s 1s linear infinite}@keyframes s{to{transform:rotate(360deg)}}
input[type=file]{position:absolute;width:1px;height:1px;opacity:0}footer{text-align:center;font-size:11px;color:#8F8F8F;padding:18px}
</style></head><body>
<header><div class="logo">My<b>Klas</b> Snap Surat</div><div class="sub">Gambar setiap halaman · digabung menjadi satu PDF di komputer</div></header>
<main>
<section class="card" aria-live="polite"><span class="mut">Halaman diterima komputer</span><div class="n" id="n">0</div></section>
<label class="big" id="shoot" for="cam"><span id="shootTxt">Snap halaman 1</span></label>
<input id="cam" type="file" accept="image/*" capture="environment">
<label class="alt" for="pick">atau pilih gambar sedia ada</label><input id="pick" type="file" accept="image/*" multiple>
<div class="msg" id="msg" role="status"></div>
<section class="card"><strong style="font-size:15px">Petua</strong><ul class="tips">
<li>Letak surat di atas meja rata yang gelap, pegang telefon selari dengan kertas.</li>
<li>Snap halaman mengikut turutan: 1, 2, 3…</li>
<li>Selesai? Kembali ke komputer, semak halaman dan tekan <b>Seterusnya</b>.</li></ul></section>
</main>
<footer>© 2026 MyKlas · Ts Abd Rahman · Gambar dihantar terus ke komputer guru dalam rangkaian yang sama.</footer>
<script>
const T=${JSON.stringify(token)};const $=id=>document.getElementById(id);let busy=false,n=0;
function label(){$('shootTxt').textContent='Snap halaman '+(n+1)}
function msg(k,t){const m=$('msg');m.className='msg '+k;m.textContent=t}
async function shrink(file){const max=2200;try{const bmp=await createImageBitmap(file,{imageOrientation:'from-image'});const k=Math.min(1,max/Math.max(bmp.width,bmp.height));
const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
return await new Promise(r=>c.toBlob(r,'image/jpeg',0.88))}catch(e){return file}}
async function send(files){if(busy||!files||!files.length)return;busy=true;$('shoot').setAttribute('aria-disabled','true');
for(const f of files){$('shootTxt').innerHTML='<span class=spin></span> Menghantar…';
try{const r=await fetch('/api/'+T+'/page',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:await shrink(f)});const j=await r.json();
if(!j.ok){msg('err',j.error||'Tidak berjaya');break}n=j.n;$('n').textContent=n;msg('ok','✓ Halaman '+n+' diterima. Snap halaman seterusnya, atau kembali ke komputer.');navigator.vibrate&&navigator.vibrate(60)}
catch(e){msg('err','Tidak dapat menghubungi komputer. Pastikan telefon & komputer dalam Wi-Fi yang sama dan MyKlas masih terbuka.');break}}
busy=false;$('shoot').setAttribute('aria-disabled','false');label();$('cam').value='';$('pick').value=''}
$('cam').addEventListener('change',e=>send([...e.target.files]));$('pick').addEventListener('change',e=>send([...e.target.files]));
fetch('/api/'+T+'/info').then(r=>r.json()).then(j=>{if(j.ok){n=j.n;$('n').textContent=n;label()}else msg('err',j.error)}).catch(()=>{});
</script></body></html>`;
}

module.exports = { phonePage, letterPage };
