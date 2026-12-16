<?php /** @var string $title */ ?><!doctype html>
<html lang="ms">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="<?= e($robots ?? 'noindex') ?>">
<title><?= e($title ?? 'MyKlas') ?> · MyKlas</title>
<link rel="icon" href="<?= e(($root ?? '') . 'assets/favicon.png') ?>">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=IBM+Plex+Mono:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="<?= e(($root ?? '') . 'assets/style.css?v=7') ?>">
</head>
<body>
<?php if (isset($adminBar)): echo $adminBar; else: ?><header class="top"><div class="wrap"><a class="brand" href="<?= e(($root ?? '') . './') ?>"><img src="<?= e(($root ?? '') . 'assets/logo-dark.svg') ?>" alt=""><span>My<b>Klas</b></span></a><?= $headerRight ?? '' ?></div></header><?php endif; ?>
