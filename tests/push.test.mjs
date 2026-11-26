// Cross-checks push.php against an independent Node implementation of RFC 8291 / 8292.
import {createECDH,randomBytes,hkdfSync,createDecipheriv,createPublicKey,verify} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const php=process.env.PHP||'php';
const b64u=b=>Buffer.from(b).toString('base64url');
const ua=createECDH('prime256v1');ua.generateKeys();
const auth=randomBytes(16),payload=JSON.stringify({title:'Order #008',body:'جاهز — Ready'});
const script=`require 'push.php';$db=new PDO('sqlite::memory:');$db->exec('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT)');$v=pushVapidKeys($db);
echo json_encode(['body'=>b64u(pushEncrypt($argv[1],$argv[2],$argv[3])),'auth'=>pushVapidHeader('https://fcm.googleapis.com/fcm/send/abc',$v,'mailto:test@example.com'),
'allowed'=>[pushEndpointAllowed('https://fcm.googleapis.com/x'),pushEndpointAllowed('https://web.push.apple.com/x'),pushEndpointAllowed('http://fcm.googleapis.com/x'),pushEndpointAllowed('https://evil.com/fcm.googleapis.com'),pushEndpointAllowed('https://127.0.0.1/x')]]);`;
const out=JSON.parse(execFileSync(php,['-r',script,'--',payload,b64u(ua.getPublicKey()),b64u(auth)]).toString());
// Decrypt
const body=Buffer.from(out.body,'base64url');
const salt=body.subarray(0,16),rs=body.readUInt32BE(16),idlen=body[20],asPub=body.subarray(21,21+idlen),ct=body.subarray(21+idlen);
assert.equal(rs,4096);assert.equal(idlen,65);
const shared=ua.computeSecret(asPub);
const ikm=Buffer.from(hkdfSync('sha256',shared,auth,Buffer.concat([Buffer.from('WebPush: info\0'),ua.getPublicKey(),asPub]),32));
const cek=Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16));
const nonce=Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12));
const d=createDecipheriv('aes-128-gcm',cek,nonce);d.setAuthTag(ct.subarray(-16));
const plain=Buffer.concat([d.update(ct.subarray(0,-16)),d.final()]);
assert.equal(plain.at(-1),2);assert.equal(plain.subarray(0,-1).toString(),payload);
// VAPID JWT
const m=out.auth.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/);assert.ok(m,out.auth);
const claims=JSON.parse(Buffer.from(m[2],'base64url'));assert.equal(claims.aud,'https://fcm.googleapis.com');
const pub=Buffer.from(m[4],'base64url');assert.equal(pub.length,65);
const key=createPublicKey({key:{kty:'EC',crv:'P-256',x:b64u(pub.subarray(1,33)),y:b64u(pub.subarray(33))},format:'jwk'});
assert.ok(verify('sha256',Buffer.from(m[1]+'.'+m[2]),{key,dsaEncoding:'ieee-p1363'},Buffer.from(m[3],'base64url')),'JWT signature');
assert.deepEqual(out.allowed,[true,true,false,false,false]);
console.log('push.php: encryption, VAPID signature and endpoint allowlist OK');
