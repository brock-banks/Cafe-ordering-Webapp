<?php
if (!file_exists(__DIR__.'/dist/index.html')) { http_response_code(503); exit('Build the app first: npm install then npm run build.'); }
$html = file_get_contents(__DIR__.'/dist/index.html');
echo str_replace('./assets/', './dist/assets/', $html);
