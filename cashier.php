<?php
if (str_ends_with(parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?? '', '/')) {
    header('Location: ../cashier', true, 302);
    exit;
}
require __DIR__.'/index.php';
