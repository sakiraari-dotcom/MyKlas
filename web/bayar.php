<?php
// MyKlas · Ke halaman bayaran Stripe bagi pesanan sedia ada (sesi baharu dicipta jika yang lama tamat)
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require __DIR__ . '/lib.php';
$o = find_order((string)($_GET['no'] ?? ''));
if (!$o || !hash_equals($o['t'], (string)($_GET['t'] ?? '')) || !stripe_on()) { header('Location: ./'); exit; }
$back = 'pesanan.php?no=' . rawurlencode($o['no']) . '&t=' . $o['t'];
if (in_array($o['status'], ['selesai', 'batal'], true)) { header('Location: ' . $back); exit; }
try {
    // Sesi lama masih terbuka? Guna semula supaya tiada bayaran berganda.
    if (!empty($o['stripe_sesi'])) {
        $s = stripe_req('GET', 'checkout/sessions/' . rawurlencode($o['stripe_sesi']));
        if (($s['payment_status'] ?? '') === 'paid') { stripe_paid($s); header('Location: ' . $back); exit; }
        if (($s['status'] ?? '') === 'open') { header('Location: ' . $s['url'], true, 303); exit; }
    }
    header('Location: ' . stripe_checkout($o), true, 303);
} catch (Throwable $e) {
    ensure_data(); file_put_contents(DATA_DIR . '/stripe.log', date('c') . " bayar {$o['no']} " . $e->getMessage() . "\n", FILE_APPEND);
    header('Location: ' . $back . '&ralat=1');
}
