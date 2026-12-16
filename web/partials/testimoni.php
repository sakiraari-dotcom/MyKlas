<?php
// MyKlas · Carousel testimoni (laman utama & pratonton admin)
// Pemboleh ubah: $testi (testi_data()), $root ('' atau '../'), $preview (bool, pilihan)
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
$tShown = testi_shown($testi);
if (!$testi['on'] || !$tShown) { if (!empty($preview)) echo '<div class="note">' . (!$testi['on'] ? 'Bahagian testimoni disembunyikan daripada laman utama.' : 'Tiada testimoni dipapar — bahagian ini tidak muncul di laman utama.') . '</div>'; return; }
$tAvg = array_sum(array_map(fn($t) => (int)$t['bintang'], $tShown)) / count($tShown);
$tStars = fn($n) => str_repeat('★', (int)$n) . str_repeat('☆', 5 - (int)$n);
$tPal = ['#7A6118,#C9A227', '#1D4F91,#5B8FD9', '#0B5D2E,#3FAE6B', '#6B2D5C,#B5629F', '#A3261B,#E0745F'];
?>
<section class="testi" id="testimoni" aria-labelledby="testi-h">
  <div class="wrap">
    <div class="sec-head" style="margin-left:auto;margin-right:auto;text-align:center">
      <div class="eyebrow">Testimoni</div>
      <h2 id="testi-h"><?= e($testi['tajuk']) ?></h2>
      <p class="testi-avg"><span aria-hidden="true">★</span> <?= e(number_format($tAvg, 1)) ?> purata daripada <?= count($tShown) ?> guru</p>
    </div>
    <div class="tc" role="region" aria-roledescription="carousel" aria-label="Testimoni guru" data-laju="<?= (int)$testi['laju'] ?>">
      <button class="tc-nav prev" type="button" aria-label="Testimoni sebelum">‹</button>
      <div class="tc-track" aria-live="off">
      <?php foreach ($tShown as $i => $t): $ini = testi_initials($t['nama']); ?>
        <article class="tc-slide" role="group" aria-roledescription="slaid" aria-label="<?= $i + 1 ?> daripada <?= count($tShown) ?>"<?= $i ? ' hidden' : '' ?>>
          <div class="tc-photo" style="background:linear-gradient(135deg,<?= $tPal[crc32($t['id']) % count($tPal)] ?>)">
            <?php if (!empty($t['foto'])): ?><img src="<?= e($root . 'assets/testimoni/' . $t['foto']) ?>" alt="Gambar <?= e($t['nama']) ?>" loading="lazy"><?php else: ?><span aria-hidden="true"><?= e($ini) ?></span><?php endif; ?>
            <?php if (testi_verified($t)): ?><span class="tc-sah">✓ Pembeli sah</span><?php endif; ?>
          </div>
          <div class="tc-body">
            <span class="tc-q" aria-hidden="true">“</span>
            <blockquote><?= nl2br(e($t['teks'])) ?></blockquote>
            <div class="tc-foot">
              <div><b><?= e($t['nama']) ?></b><?php if ($t['peranan'] !== ''): ?><span><?= e($t['peranan']) ?></span><?php endif; ?></div>
              <div class="tc-meta"><span class="tc-stars" aria-label="<?= (int)$t['bintang'] ?> daripada 5 bintang"><?= $tStars($t['bintang']) ?></span><?php if ($t['pakej'] !== ''): ?><span class="tc-pkg">Pengguna <?= e(ucfirst($t['pakej'])) ?></span><?php endif; ?></div>
            </div>
          </div>
        </article>
      <?php endforeach; ?>
      </div>
      <button class="tc-nav next" type="button" aria-label="Testimoni seterusnya">›</button>
    </div>
    <?php if (count($tShown) > 1): ?>
    <div class="tc-dots" role="group" aria-label="Pilih testimoni">
      <?php foreach ($tShown as $i => $t): ?><button type="button" aria-label="<?= e($t['nama']) ?>" aria-current="<?= $i ? 'false' : 'true' ?>" class="tc-thumb" style="background:linear-gradient(135deg,<?= $tPal[crc32($t['id']) % count($tPal)] ?>)"><?php if (!empty($t['foto'])): ?><img src="<?= e($root . 'assets/testimoni/' . $t['foto']) ?>" alt="" loading="lazy"><?php else: ?><?= e(testi_initials($t['nama'])) ?><?php endif; ?></button><?php endforeach; ?>
    </div>
    <?php endif; ?>
  </div>
</section>
<script>
(function () {
  var root = document.currentScript.previousElementSibling, box = root.querySelector('.tc');
  var slides = box.querySelectorAll('.tc-slide'), dots = root.querySelectorAll('.tc-thumb'), n = slides.length, i = 0, timer = null;
  var laju = parseInt(box.dataset.laju, 10) || 0, still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function go(k) { i = (k + n) % n; slides.forEach(function (s, j) { s.hidden = j !== i; }); dots.forEach(function (d, j) { d.setAttribute('aria-current', j === i ? 'true' : 'false'); }); }
  function play() { stop(); if (laju && !still && n > 1) timer = setInterval(function () { go(i + 1); }, laju * 1000); }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  box.querySelector('.prev').onclick = function () { go(i - 1); play(); };
  box.querySelector('.next').onclick = function () { go(i + 1); play(); };
  if (n < 2) box.querySelectorAll('.tc-nav').forEach(function (b) { b.hidden = true; });
  dots.forEach(function (d, j) { d.onclick = function () { go(j); play(); }; });
  ['mouseenter', 'focusin'].forEach(function (ev) { box.addEventListener(ev, stop); });
  ['mouseleave', 'focusout'].forEach(function (ev) { box.addEventListener(ev, play); });
  var x0 = null; // leret di telefon
  box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; stop(); }, { passive: true });
  box.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); x0 = null; play(); });
  box.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { go(i - 1); play(); } if (e.key === 'ArrowRight') { go(i + 1); play(); } });
  play();
})();
</script>
