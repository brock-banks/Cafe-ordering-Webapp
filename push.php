<?php
// Minimal Web Push sender (RFC 8030 / 8291 aes128gcm / 8292 VAPID) with no
// third-party dependencies: uses only the openssl and curl extensions.
declare(strict_types=1);

function b64u(string $raw): string { return rtrim(strtr(base64_encode($raw), '+/', '-_'), '='); }
function unb64u(string $text): string { return (string)base64_decode(strtr($text, '-_', '+/'), true); }

/** Windows PHP builds can't create or export EC keys unless they know where openssl.cnf is. */
function pushOpensslOptions(): array {
    static $options = null;
    if ($options !== null) return $options;
    $candidates = [getenv('OPENSSL_CONF') ?: '', $_SERVER['OPENSSL_CONF'] ?? '', $_SERVER['REDIRECT_OPENSSL_CONF'] ?? ''];
    foreach (array_filter([dirname(PHP_BINARY ?: ''), PHP_BINDIR]) as $base) {
        $candidates[] = $base.'/extras/ssl/openssl.cnf';
        $candidates[] = $base.'/../apache/bin/openssl.cnf';
    }
    foreach (array_unique(array_filter($candidates)) as $config) if (is_file($config)) return $options = ['config' => $config];
    return $options = [];
}

function pushNewKey(): OpenSSLAsymmetricKey {
    $key = @openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC] + pushOpensslOptions());
    while (openssl_error_string()) {}
    if (!$key) throw new RuntimeException('Unable to create an EC key; set OPENSSL_CONF to openssl.cnf.');
    return $key;
}

function pushRawPublic(OpenSSLAsymmetricKey $key): string {
    $ec = openssl_pkey_get_details($key)['ec'];
    return "\x04".str_pad($ec['x'], 32, "\0", STR_PAD_LEFT).str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
}

function pushPublicFromRaw(string $raw): OpenSSLAsymmetricKey {
    if (strlen($raw) !== 65 || $raw[0] !== "\x04") throw new InvalidArgumentException('Bad public key');
    $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200').$raw;
    $key = openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n".chunk_split(base64_encode($der), 64, "\n")."-----END PUBLIC KEY-----\n");
    if (!$key) throw new InvalidArgumentException('Bad public key');
    return $key;
}

/** Returns ['private' => PEM, 'public' => base64url raw key], creating and storing them once. */
function pushVapidKeys(PDO $db): array {
    $q = $db->query("SELECT value FROM settings WHERE key='vapid'");
    $saved = $q->fetchColumn();
    if ($saved) return json_decode($saved, true);
    $key = pushNewKey();
    if (!openssl_pkey_export($key, $pem, null, pushOpensslOptions())) throw new RuntimeException('Unable to export the VAPID key.');
    $keys = ['private' => $pem, 'public' => b64u(pushRawPublic($key))];
    $db->prepare("INSERT OR IGNORE INTO settings VALUES ('vapid',?)")->execute([json_encode($keys)]);
    return json_decode((string)$db->query("SELECT value FROM settings WHERE key='vapid'")->fetchColumn(), true);
}

/** ECDSA DER signature -> 64-byte r||s as JWS ES256 requires. */
function pushDerToRaw(string $der): string {
    $pos = 2 + (ord($der[1]) & 0x80 ? (ord($der[1]) & 0x7f) : 0);
    $out = '';
    for ($i = 0; $i < 2; $i++) {
        $len = ord($der[$pos + 1]);
        $int = ltrim(substr($der, $pos + 2, $len), "\0");
        $out .= str_pad($int, 32, "\0", STR_PAD_LEFT);
        $pos += 2 + $len;
    }
    return $out;
}

function pushVapidHeader(string $endpoint, array $vapid, string $contact): string {
    $parts = parse_url($endpoint);
    $claims = ['aud' => $parts['scheme'].'://'.$parts['host'].(isset($parts['port']) ? ':'.$parts['port'] : ''), 'exp' => time() + 12 * 3600, 'sub' => $contact];
    $input = b64u('{"typ":"JWT","alg":"ES256"}').'.'.b64u(json_encode($claims, JSON_UNESCAPED_SLASHES));
    openssl_sign($input, $der, $vapid['private'], OPENSSL_ALGO_SHA256);
    return 'vapid t='.$input.'.'.b64u(pushDerToRaw($der)).', k='.$vapid['public'];
}

/** RFC 8291 message encryption for one subscription. */
function pushEncrypt(string $payload, string $userPublicB64, string $authB64): string {
    $uaPublic = unb64u($userPublicB64);
    $auth = unb64u($authB64);
    if (strlen($auth) !== 16) throw new InvalidArgumentException('Bad auth secret');
    $local = pushNewKey();
    $asPublic = pushRawPublic($local);
    $shared = openssl_pkey_derive(pushPublicFromRaw($uaPublic), $local, 32);
    if ($shared === false) throw new RuntimeException('Key agreement failed');
    $ikm = hash_hkdf('sha256', $shared, 32, "WebPush: info\0".$uaPublic.$asPublic, $auth);
    $salt = random_bytes(16);
    $cek = hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\0", $salt);
    $nonce = hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\0", $salt);
    $cipher = openssl_encrypt($payload."\x02", 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag);
    return $salt.pack('N', 4096).chr(65).$asPublic.$cipher.$tag;
}

/** Only real browser push services are contacted, so a subscription can't make the server call arbitrary URLs. */
function pushEndpointAllowed(string $endpoint): bool {
    $parts = parse_url($endpoint);
    if (($parts['scheme'] ?? '') !== 'https' || empty($parts['host']) || isset($parts['user']) || isset($parts['port'])) return false;
    return (bool)preg_match('~(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$~i', $parts['host']);
}

/**
 * Sends one payload to many subscriptions in parallel.
 * @param array<int,array{endpoint:string,p256dh:string,auth:string}> $subs
 * @return string[] endpoints the push service says are gone (delete them)
 */
function pushSend(array $subs, string $payload, array $vapid, string $contact, int $ttl = 3600): array {
    $multi = curl_multi_init();
    $handles = [];
    foreach ($subs as $sub) {
        if (!pushEndpointAllowed($sub['endpoint'])) continue;
        try { $body = pushEncrypt($payload, $sub['p256dh'], $sub['auth']); } catch (Throwable $e) { error_log('push: '.$e->getMessage()); continue; }
        $h = curl_init($sub['endpoint']);
        curl_setopt_array($h, [
            CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 5, CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_HTTPHEADER => ['Content-Type: application/octet-stream', 'Content-Encoding: aes128gcm', 'TTL: '.$ttl, 'Urgency: high', 'Authorization: '.pushVapidHeader($sub['endpoint'], $vapid, $contact)],
        ]);
        curl_multi_add_handle($multi, $h);
        $handles[] = [$h, $sub['endpoint']];
    }
    do { $status = curl_multi_exec($multi, $running); if ($running) curl_multi_select($multi, 1.0); } while ($running && $status === CURLM_OK);
    $gone = [];
    foreach ($handles as [$h, $endpoint]) {
        $code = curl_getinfo($h, CURLINFO_RESPONSE_CODE);
        if (in_array($code, [404, 410], true)) $gone[] = $endpoint;
        elseif ($code >= 400 || $code === 0) error_log('push '.$code.': '.substr((string)curl_multi_getcontent($h), 0, 200).' '.curl_error($h));
        curl_multi_remove_handle($multi, $h);
        curl_close($h);
    }
    curl_multi_close($multi);
    return $gone;
}
