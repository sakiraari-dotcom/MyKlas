<?php
// MyKlas · Webhook Stripe — bayaran berjaya → key lesen dijana & diemel secara automatik
// Daftar di dashboard.stripe.com › Developers › Webhooks:
//   URL: https://DOMAIN/api/stripe.php
//   Peristiwa: checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require __DIR__ . '/../lib.php';
header('Content-Type: application/json');

$secret = (string)(cfg()['stripe_webhook_secret'] ?? '');
$payload = (string)file_get_contents('php://input');
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || $secret === '' || !stripe_verify($payload, (string)($_SERVER['HTTP_STRIPE_SIGNATURE'] ?? ''), $secret)) {
    http_response_code(400); echo '{"ok":false}'; exit;
}
$ev = json_decode($payload, true);
$sess = $ev['data']['object'] ?? [];
try {
    switch ($ev['type'] ?? '') {
        case 'checkout.session.completed':
        case 'checkout.session.async_payment_succeeded':
            stripe_paid($sess); // payment_status 'unpaid' (bayaran tertangguh) diabaikan sehingga async_payment_succeeded
            break;
        case 'checkout.session.async_payment_failed':
            $no = (string)($sess['metadata']['no'] ?? '');
            if ($no && find_order($no)) update_order($no, function ($x) { if ($x['status'] !== 'selesai') $x['catatan'] = 'Bayaran Stripe gagal — pembeli boleh cuba semula.'; return $x; });
            break;
    }
} catch (Throwable $e) {
    ensure_data(); file_put_contents(DATA_DIR . '/stripe.log', date('c') . ' ' . ($ev['id'] ?? '?') . ' ' . $e->getMessage() . "\n", FILE_APPEND);
    http_response_code(500); echo '{"ok":false}'; exit; // Stripe akan cuba semula
}
echo '{"ok":true}';
