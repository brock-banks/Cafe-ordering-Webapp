<?php
declare(strict_types=1);
require __DIR__.'/push.php';
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
session_set_cookie_params(['httponly'=>true,'samesite'=>'Strict','secure'=>!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS']!=='off']);
session_start();
function reply($data, int $status=200): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
function fail(string $message, int $status=400): never { reply(['error'=>$message],$status); }
function field($data,string $key,int $max,bool $required=true): string {
    $value=$data[$key]??''; if(!is_string($value)) fail('Invalid '.$key); $value=trim($value);
    if(($required && $value==='') || mb_strlen($value)>$max) fail('Please check '.$key.'.'); return $value;
}
function plateKey(string $plate): string { return preg_replace('/[^A-Z0-9]/','',strtoupper($plate)); }
function nowIso(): string { return gmdate('Y-m-d\TH:i:s\Z'); }
function imageUrl(array $data,string $key): string {
 $value=field($data,$key,1500,false);
 if($value!=='' && !preg_match('~^api\.php\?action=image&id=[a-f0-9]{32}$~',$value) && !(filter_var($value,FILTER_VALIDATE_URL) && parse_url($value,PHP_URL_SCHEME)==='https'))fail('Use an uploaded image or an HTTPS image URL.');
 return $value;
}
try {
 $dir=getenv('CAFE_DATA_DIR') ?: __DIR__.'/data';
 if(!is_dir($dir)) mkdir($dir,0700,true);
 $db=new PDO('sqlite:'.$dir.'/cafe.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
 $db->exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS menu (id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,description TEXT NOT NULL,category TEXT NOT NULL,price INTEGER NOT NULL,available INTEGER NOT NULL DEFAULT 1); CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT,token TEXT UNIQUE NOT NULL,request_key TEXT UNIQUE NOT NULL,car TEXT NOT NULL,plate TEXT NOT NULL,notes TEXT NOT NULL,items TEXT NOT NULL,total INTEGER NOT NULL,status TEXT NOT NULL DEFAULT \'New\',created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY,count INTEGER NOT NULL,started INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS push_subs (order_id INTEGER NOT NULL,endpoint TEXT NOT NULL,p256dh TEXT NOT NULL,auth TEXT NOT NULL,lang TEXT NOT NULL,PRIMARY KEY(order_id,endpoint));');
 $db->exec("INSERT OR IGNORE INTO settings VALUES ('open','1'),('seeded','0')");
 $columns=array_column($db->query('PRAGMA table_info(menu)')->fetchAll(),'name');
 foreach(['name_ar','description_ar','category_ar','image'] as $column) if(!in_array($column,$columns,true))$db->exec("ALTER TABLE menu ADD COLUMN $column TEXT NOT NULL DEFAULT ''");

 if(!in_array('options',$columns,true))$db->exec("ALTER TABLE menu ADD COLUMN options TEXT NOT NULL DEFAULT '[]'");
 $orderColumns=array_column($db->query('PRAGMA table_info(orders)')->fetchAll(),'name');$backfill=false;
 foreach(['accepted_at'=>"TEXT NOT NULL DEFAULT ''",'ready_at'=>"TEXT NOT NULL DEFAULT ''",'done_at'=>"TEXT NOT NULL DEFAULT ''",'cancelled_by'=>"TEXT NOT NULL DEFAULT ''",'plate_key'=>"TEXT NOT NULL DEFAULT ''",'item_count'=>'INTEGER NOT NULL DEFAULT 0','reward'=>'INTEGER NOT NULL DEFAULT 0','discount'=>'INTEGER NOT NULL DEFAULT 0'] as $column=>$definition)
  if(!in_array($column,$orderColumns,true)){$db->exec("ALTER TABLE orders ADD COLUMN $column $definition");$backfill=true;}
 if($backfill){
  $update=$db->prepare('UPDATE orders SET plate_key=?,item_count=? WHERE id=?');
  foreach($db->query('SELECT id,plate,items FROM orders')->fetchAll() as $row)$update->execute([plateKey($row['plate']),array_sum(array_column(json_decode($row['items'],true)?:[],'quantity')),$row['id']]);
 }
 $db->exec('CREATE INDEX IF NOT EXISTS orders_plate ON orders(plate_key)');
 $getSetting=function($key)use($db){$q=$db->prepare('SELECT value FROM settings WHERE key=?');$q->execute([$key]);return $q->fetchColumn();};
 if($getSetting('seeded')==='0') {
  $db->exec('BEGIN IMMEDIATE');
  if($getSetting('seeded')==='0') {
   $q=$db->prepare('INSERT INTO menu(name,description,category,price) VALUES(?,?,?,?)');
   foreach([['Flat white','Double espresso with silky steamed milk.','Coffee',1800],['Spanish latte','Espresso, milk and a touch of sweetness.','Coffee',2200],['Iced americano','Espresso over ice, topped with chilled water.','Coffee',1600],['Cappuccino','Rich espresso under a soft layer of milk foam.','Coffee',1800],['Matcha latte','Smooth green tea with your choice of hot or iced.','Tea & more',2400],['Karak tea','Black tea, milk and warming spices.','Tea & more',700],['Butter croissant','Golden, flaky pastry, baked until crisp.','Bakery',1200],['Chocolate cookie','A soft centre with generous chocolate chunks.','Bakery',900]] as $row) $q->execute($row);
   $db->exec("UPDATE settings SET value='1' WHERE key='seeded'");
  } $db->exec('COMMIT');
 }
 if(!$getSetting('sample_display_v1')) {
  $sample=[
   ['Flat white','فلات وايت','إسبريسو مزدوج مع حليب مبخر ناعم.','قهوة','photo-1509042239860-f550ce710b93'],
   ['Spanish latte','سبانيش لاتيه','إسبريسو وحليب مع لمسة من الحلاوة.','قهوة','photo-1461023058943-07fcbe16d735'],
   ['Iced americano','أمريكانو مثلج','إسبريسو مع الثلج والماء البارد.','قهوة','photo-1517701604599-bb29b565090c'],
   ['Cappuccino','كابتشينو','إسبريسو غني مع رغوة الحليب.','قهوة','photo-1572442388796-11668a67e53d'],
   ['Matcha latte','ماتشا لاتيه','شاي أخضر ناعم مع الحليب، ساخن أو مثلج.','شاي ومشروبات','photo-1515823064-d6e0c04616a7'],
   ['Karak tea','شاي كرك','شاي أسود مع الحليب والتوابل.','شاي ومشروبات','photo-1544787219-7f47ccb76574'],
   ['Butter croissant','كرواسون بالزبدة','كرواسون ذهبي هش بالزبدة.','مخبوزات','photo-1555507036-ab1f4038808a'],
   ['Chocolate cookie','كوكيز بالشوكولاتة','كوكيز طرية بقطع الشوكولاتة.','مخبوزات','photo-1499636136210-6f4ee915583e']
  ];
  $q=$db->prepare("UPDATE menu SET name_ar=?,description_ar=?,category_ar=?,image=? WHERE name=? AND name_ar='' AND image=''");
  foreach($sample as [$en,$ar,$description,$category,$photo])$q->execute([$ar,$description,$category,'https://images.unsplash.com/'.$photo.'?auto=format&fit=crop&w=1200&q=80',$en]);
  $db->exec("INSERT OR IGNORE INTO settings(key,value) VALUES('sample_display_v1','1')");
 }

 if($getSetting('options')===false){
  // Starter drink options; staff can edit them in Shop management.
  $groups=[
   ['id'=>'size','name'=>'Size','name_ar'=>'الحجم','choices'=>[['id'=>'regular','name'=>'Regular','name_ar'=>'عادي','price'=>0],['id'=>'large','name'=>'Large','name_ar'=>'كبير','price'=>500]]],
   ['id'=>'milk','name'=>'Milk','name_ar'=>'الحليب','choices'=>[['id'=>'full','name'=>'Full cream','name_ar'=>'كامل الدسم','price'=>0],['id'=>'oat','name'=>'Oat','name_ar'=>'حليب الشوفان','price'=>300],['id'=>'almond','name'=>'Almond','name_ar'=>'حليب اللوز','price'=>300],['id'=>'lactose-free','name'=>'Lactose-free','name_ar'=>'خالٍ من اللاكتوز','price'=>0]]],
   ['id'=>'sugar','name'=>'Sugar','name_ar'=>'السكر','choices'=>[['id'=>'normal','name'=>'Normal sugar','name_ar'=>'سكر عادي','price'=>0],['id'=>'none','name'=>'No sugar','name_ar'=>'بدون سكر','price'=>0],['id'=>'less','name'=>'Less sugar','name_ar'=>'سكر خفيف','price'=>0],['id'=>'extra','name'=>'Extra sugar','name_ar'=>'سكر زيادة','price'=>0]]],
  ];
  $db->prepare("INSERT OR IGNORE INTO settings(key,value) VALUES('options',?)")->execute([json_encode($groups,JSON_UNESCAPED_UNICODE)]);
  $q=$db->prepare("UPDATE menu SET options=? WHERE name=? AND options='[]'");
  foreach(['Flat white'=>['size','milk','sugar'],'Spanish latte'=>['size','milk'],'Iced americano'=>['size','sugar'],'Cappuccino'=>['size','milk','sugar'],'Matcha latte'=>['size','milk','sugar'],'Karak tea'=>['sugar']] as $item=>$ids)$q->execute([json_encode($ids),$item]);
 }
 $optionGroups=fn()=>json_decode($getSetting('options')?:'[]',true)?:[];
 $shopSettings=function()use($getSetting){
  $shop=json_decode($getSetting('shop')?:'{}',true)?:[];
  return $shop+['name'=>'Cafe','name_ar'=>'كافيه','logo'=>'','primary'=>'#0f6cbd','background'=>'#fafafa','loyalty_enabled'=>true,'loyalty_stamps'=>10];
 };
 // Stamp card keyed by plate: 1 stamp per delivered item; each reward used costs a full card.
 $loyalty=function(string $key)use($db,$shopSettings){
  $shop=$shopSettings();$needed=(int)$shop['loyalty_stamps'];
  if(!$shop['loyalty_enabled']||$key==='')return ['enabled'=>(bool)$shop['loyalty_enabled'],'stamps'=>0,'needed'=>$needed,'reward'=>false];
  $q=$db->prepare("SELECT COALESCE(SUM(CASE WHEN status='Delivered' THEN item_count ELSE 0 END),0) AS earned,COALESCE(SUM(CASE WHEN status<>'Cancelled' THEN reward ELSE 0 END),0) AS used FROM orders WHERE plate_key=?");
  $q->execute([$key]);$row=$q->fetch();$stamps=max(0,(int)$row['earned']-(int)$row['used']*$needed);
  return ['enabled'=>true,'stamps'=>$stamps,'needed'=>$needed,'reward'=>$stamps>=$needed];
 };
 $action=$_GET['action']??'menu'; $method=$_SERVER['REQUEST_METHOD'];
 if($action==='image') {
  $id=$_GET['id']??'';if(!preg_match('/^[a-f0-9]{32}$/',$id)||!is_file($dir.'/media/'.$id.'.png'))fail('Image not found.',404);
  header('Content-Type: image/png');header('Cache-Control: public, max-age=31536000, immutable');session_write_close();readfile($dir.'/media/'.$id.'.png');exit;
 }
 if(!in_array($method,['GET','POST'],true)) fail('Method not allowed',405);
 $data=[];
 if($method==='POST') {
  if(stripos($_SERVER['CONTENT_TYPE']??'','application/json')!==0) fail('JSON required',415);
  $maximum=$action==='image_upload'?4200000:32768;
  $raw=file_get_contents('php://input',false,null,0,$maximum+1); if(strlen($raw)>$maximum)fail('Request too large',413);
  $data=json_decode($raw,true);if(!is_array($data))fail('Invalid request');
 }
 $mutations=['setup','login','logout','order','cancel','options_save','status','push_subscribe','push_unsubscribe','menu_save','open','shop_save','image_upload'];
 if(in_array($action,$mutations,true) && $method!=='POST')fail('POST required',405);
 $csrf=$_SESSION['csrf']??=bin2hex(random_bytes(24));
 $staff=isset($_SESSION['staff']) && $_SESSION['staff']===true;
 if(in_array($action,['orders','status','menu_save','options_save','open','logout','shop_save','image_upload'],true)) {
  if(!$staff)fail('Please sign in.',401);
  if($method==='POST' && !hash_equals($csrf,$_SERVER['HTTP_X_CSRF_TOKEN']??''))fail('Session expired. Refresh the page.',403);
 }
 $limit=function($key,$max,$seconds)use($db){
  $key=hash('sha256',$key.'|'.($_SERVER['REMOTE_ADDR']??''));$now=time();
  $q=$db->prepare('INSERT INTO limits(key,count,started) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN started<? THEN 1 ELSE count+1 END,started=CASE WHEN started<? THEN ? ELSE started END');
  $q->execute([$key,$now,$now-$seconds,$now-$seconds,$now]);
  $q=$db->prepare('SELECT count FROM limits WHERE key=?');$q->execute([$key]);if((int)$q->fetchColumn()>$max)fail('Too many attempts. Please try again later.',429);
 };
 if($action==='session')reply(['staff'=>$staff,'setup'=>!$getSetting('password'),'csrf'=>$csrf]);
 if($action==='setup') {
  if(!in_array($_SERVER['REMOTE_ADDR']??'',['127.0.0.1','::1'],true))fail('Set up the cashier from this computer using localhost.',403);
  $password=field($data,'password',200);if(strlen($password)<10)fail('Use at least 10 characters.');
  $q=$db->prepare("INSERT OR IGNORE INTO settings(key,value) VALUES('password',?)");$q->execute([password_hash($password,PASSWORD_DEFAULT)]);
  if(!$q->rowCount())fail('Already configured.',409);
  session_regenerate_id(true);$_SESSION['staff']=true;reply(['ok'=>true,'csrf'=>$csrf]);
 }
 if($action==='login') {
  $limit('login',10,900);$password=field($data,'password',200);
  $hash=$getSetting('password');if(!$hash || !password_verify($password,$hash))fail('Incorrect password.',401);
  session_regenerate_id(true);$_SESSION['staff']=true;reply(['ok'=>true,'csrf'=>$csrf]);
 }
 if($action==='logout'){$_SESSION=[];session_destroy();reply(['ok'=>true]);}
 if($action==='shop')reply($shopSettings());
 if($action==='shop_save') {
  $shop=['name'=>field($data,'name',80),'name_ar'=>field($data,'name_ar',80,false),'logo'=>imageUrl($data,'logo'),'primary'=>field($data,'primary',7),'background'=>field($data,'background',7),'loyalty_enabled'=>!empty($data['loyalty_enabled']),'loyalty_stamps'=>$data['loyalty_stamps']??10];
  if(!is_int($shop['loyalty_stamps'])||$shop['loyalty_stamps']<3||$shop['loyalty_stamps']>50)fail('Stamps for a reward must be between 3 and 50.');
  foreach(['primary','background'] as $key)if(!preg_match('/^#[a-fA-F0-9]{6}$/',$shop[$key]))fail('Use a six-digit hex colour.');
  $q=$db->prepare("INSERT INTO settings(key,value) VALUES('shop',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");$q->execute([json_encode($shop,JSON_UNESCAPED_UNICODE)]);reply($shop);
 }
 if($action==='image_upload') {
  $raw=field($data,'image',4195000);
  if(!preg_match('~^data:image/(?:png|jpeg|webp);base64,(.+)$~s',$raw,$matches))fail('Upload a PNG, JPEG or WebP image.');
  $bytes=base64_decode($matches[1],true);if($bytes===false||strlen($bytes)>3000000)fail('Image must be smaller than 3 MB.');
  $info=@getimagesizefromstring($bytes);if(!$info||$info[0]>4096||$info[1]>4096||$info[0]*$info[1]>12000000)fail('Image dimensions are too large (maximum 4096px and 12 megapixels).');
  $image=@imagecreatefromstring($bytes);if(!$image)fail('Unable to read this image.');
  if(!is_dir($dir.'/media'))mkdir($dir.'/media',0700,true);$id=bin2hex(random_bytes(16));
  imagesavealpha($image,true);$saved=imagepng($image,$dir.'/media/'.$id.'.png');imagedestroy($image);
  if(!$saved)fail('Unable to save image.',500);reply(['url'=>'api.php?action=image&id='.$id]);
 }
 if($action==='menu'){
  $items=$db->query('SELECT * FROM menu ORDER BY id')->fetchAll();
  foreach($items as &$item)$item['options']=json_decode($item['options']?:'[]',true)?:[];
  unset($item);
  reply(['items'=>$items,'options'=>$optionGroups(),'open'=>$getSetting('open')==='1']);
 }
 if($action==='loyalty'){
  $limit('loyalty',120,600);
  reply($loyalty(plateKey(is_string($_GET['plate']??null)?mb_substr($_GET['plate'],0,30):'')));
 }
 if($action==='order') {
  $key=field($data,'key',80);if(!preg_match('/^[a-zA-Z0-9-]{16,80}$/',$key))fail('Invalid request key');
  $q=$db->prepare('SELECT id,token FROM orders WHERE request_key=?');$q->execute([$key]);if($old=$q->fetch())reply($old);
  $limit('orders',20,600);
  $car=''; // Legacy column retained so existing databases and orders remain compatible.
  $plate=field($data,'plate',30);$notes=field($data,'notes',500,false);
  $rows=$data['items']??null;if(!is_array($rows)||count($rows)<1||count($rows)>30)fail('Choose between 1 and 30 items.');
  $db->exec('BEGIN IMMEDIATE');
  $q=$db->prepare('SELECT id,token FROM orders WHERE request_key=?');$q->execute([$key]);if($old=$q->fetch()){$db->exec('COMMIT');reply($old);}
  if($getSetting('open')!=='1'){$db->exec('ROLLBACK');fail('Ordering is paused. Please speak to the café team.',409);}
  $items=[];$total=0;$quantity=0;$groups=array_column($optionGroups(),null,'id');
  foreach($rows as $row){
   if(!is_array($row)||!is_int($row['quantity']??null)||$row['quantity']<1||$row['quantity']>20)fail('Invalid quantity.');
   $q=$db->prepare('SELECT * FROM menu WHERE id=? AND available=1');$q->execute([(int)($row['id']??0)]);$item=$q->fetch();
   if(!$item)fail('An item is no longer available. Refresh the menu.',409);
   $quantity+=$row['quantity'];if($quantity>50)fail('Maximum 50 items per order.');
   // Each option group on the item gets one choice (the first when none is sent); prices always come from the server.
   $itemGroups=array_values(array_filter(json_decode($item['options']?:'[]',true)?:[],fn($id)=>isset($groups[$id])));
   $chosen=$row['options']??[];if(!is_array($chosen)||array_diff(array_map('strval',array_keys($chosen)),$itemGroups))fail('Please choose valid options.');
   $price=$item['price'];$labels=[];
   foreach($itemGroups as $groupId){
    $choices=array_column($groups[$groupId]['choices'],null,'id');$choiceId=$chosen[$groupId]??$groups[$groupId]['choices'][0]['id'];
    if(!is_string($choiceId)||!isset($choices[$choiceId]))fail('Please choose valid options.');
    $choice=$choices[$choiceId];$price+=$choice['price'];
    $labels[]=['group'=>$groupId,'choice'=>$choiceId,'name'=>$choice['name'],'name_ar'=>$choice['name_ar']];
   }
   $items[]=['id'=>$item['id'],'name'=>$item['name'],'name_ar'=>$item['name_ar'],'price'=>$price,'quantity'=>$row['quantity'],'options'=>$labels];$total+=$price*$row['quantity'];
  }
  $reward=0;$discount=0;
  if(!empty($data['redeem'])){
   if(!$loyalty(plateKey($plate))['reward'])fail('Not enough stamps for a free item yet.',409);
   $reward=1;$discount=min(array_column($items,'price'));$total-=$discount;
  }
  $token=bin2hex(random_bytes(24));$q=$db->prepare('INSERT INTO orders(token,request_key,car,plate,notes,items,total,created_at,plate_key,item_count,reward,discount) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
  $q->execute([$token,$key,$car,$plate,$notes,json_encode($items,JSON_UNESCAPED_UNICODE),$total,nowIso(),plateKey($plate),$quantity-$reward,$reward,$discount]);$id=(int)$db->lastInsertId();$db->exec('COMMIT');reply(['id'=>$id,'token'=>$token],201);
 }

 if($action==='push_key')reply(['key'=>pushVapidKeys($db)['public']]);
 if($action==='push_subscribe'||$action==='push_unsubscribe'){
  $limit('push',30,600);
  $q=$db->prepare('SELECT id,status FROM orders WHERE token=?');$q->execute([field($data,'token',100)]);$o=$q->fetch();if(!$o)fail('Order not found.',404);
  $endpoint=field($data,'endpoint',1000);
  if($action==='push_unsubscribe'){$db->prepare('DELETE FROM push_subs WHERE order_id=? AND endpoint=?')->execute([$o['id'],$endpoint]);reply(['ok'=>true]);}
  if(in_array($o['status'],['Delivered','Cancelled'],true))fail('Order already finished.',409);
  $p256dh=field($data,'p256dh',100);$auth=field($data,'auth',40);
  if(!pushEndpointAllowed($endpoint)||strlen(unb64u($p256dh))!==65||strlen(unb64u($auth))!==16)fail('Notifications are not supported on this browser.');
  $count=$db->prepare('SELECT COUNT(*) FROM push_subs WHERE order_id=? AND endpoint<>?');$count->execute([$o['id'],$endpoint]);if($count->fetchColumn()>=5)fail('Too many devices for this order.',429);
  $db->prepare('INSERT OR REPLACE INTO push_subs(order_id,endpoint,p256dh,auth,lang) VALUES(?,?,?,?,?)')->execute([$o['id'],$endpoint,$p256dh,$auth,($data['lang']??'')==='ar'?'ar':'en']);
  reply(['ok'=>true]);
 }
 if($action==='cancel'){
  $limit('cancel',20,600);$token=field($data,'token',100);
  $q=$db->prepare("UPDATE orders SET status='Cancelled',cancelled_by='customer',done_at=? WHERE token=? AND status='New'");$q->execute([nowIso(),$token]);
  if(!$q->rowCount())fail('Your order is already being prepared. Please speak to the cafe team.',409);
  $db->prepare('DELETE FROM push_subs WHERE order_id=(SELECT id FROM orders WHERE token=?)')->execute([$token]);
  reply(['ok'=>true]);
 }
 if($action==='track'){
  $q=$db->prepare('SELECT id,status,items,total,created_at,plate_key,item_count,reward,discount,cancelled_by FROM orders WHERE token=?');$q->execute([$_GET['token']??'']);$o=$q->fetch();if(!$o)fail('Order not found.',404);$o['items']=json_decode($o['items'],true);
  if(in_array($o['status'],['New','Accepted','Preparing'],true)){
   // Rough estimate from the last 20 prepared orders; each order ahead adds half a preparation time.
   $q=$db->prepare("SELECT COUNT(*) FROM orders WHERE id<? AND status IN ('New','Accepted','Preparing')");$q->execute([$o['id']]);$ahead=(int)$q->fetchColumn();
   $average=(float)($db->query("SELECT AVG((julianday(ready_at)-julianday(created_at))*1440) FROM (SELECT created_at,ready_at FROM orders WHERE ready_at<>'' ORDER BY id DESC LIMIT 20)")->fetchColumn()?:5);
   $average=min(30,max(2,$average));$elapsed=(time()-strtotime($o['created_at']))/60;
   $o['ahead']=$ahead;$o['eta']=max(1,(int)ceil($average*(1+0.5*$ahead)-$elapsed));
  }
  $o['loyalty']=$loyalty($o['plate_key']);unset($o['plate_key']);
  reply($o);
 }
 if($action==='orders'){
  $orders=$db->query("SELECT id,car,plate,notes,items,total,status,created_at,accepted_at,ready_at,done_at,cancelled_by,reward,discount,EXISTS(SELECT 1 FROM push_subs WHERE push_subs.order_id=orders.id) AS notify FROM orders WHERE status NOT IN ('Delivered','Cancelled') OR julianday(created_at) > julianday('now','-1 day') ORDER BY CASE WHEN status IN ('Delivered','Cancelled') THEN 1 ELSE 0 END, id DESC LIMIT 300")->fetchAll();
  foreach($orders as &$o)$o['items']=json_decode($o['items'],true);reply(['orders'=>$orders,'open'=>$getSetting('open')==='1']);
 }
 if($action==='status'){
  $next=['New'=>['Accepted','Preparing','Cancelled'],'Accepted'=>['Preparing','Ready','Cancelled'],'Preparing'=>['Ready','Cancelled'],'Ready'=>['Delivered','Cancelled']];
  $id=(int)($data['id']??0);$status=field($data,'status',20);$q=$db->prepare('SELECT status FROM orders WHERE id=?');$q->execute([$id]);$current=$q->fetchColumn();
  if(!$current)fail('Order not found.',404);if(!in_array($status,$next[$current]??[],true))fail('Order changed. Refresh the queue.',409);
  $column=['Accepted'=>'accepted_at','Preparing'=>'accepted_at','Ready'=>'ready_at','Delivered'=>'done_at','Cancelled'=>'done_at'][$status];
  $q=$db->prepare("UPDATE orders SET status=?,$column=CASE WHEN $column='' THEN ? ELSE $column END,cancelled_by=CASE WHEN ?='Cancelled' THEN 'staff' ELSE cancelled_by END WHERE id=? AND status=?");$q->execute([$status,nowIso(),$status,$id,$current]);if(!$q->rowCount())fail('Order changed. Refresh the queue.',409);
  try{
   $subs=$db->prepare('SELECT endpoint,p256dh,auth,lang FROM push_subs WHERE order_id=?');$subs->execute([$id]);$subs=$subs->fetchAll();
   if($subs){
    $words=['en'=>['order'=>'Order','Accepted'=>'Your order is being prepared.','Preparing'=>'Your order is being prepared.','Ready'=>'Your order is ready. We are bringing it to your car.','Delivered'=>'Your order was delivered. Enjoy!','Cancelled'=>'Your order was cancelled. Please speak to the cafe team.'],
            'ar'=>['order'=>'طلب','Accepted'=>'طلبك قيد التحضير.','Preparing'=>'طلبك قيد التحضير.','Ready'=>'طلبك جاهز. سنوصله إلى سيارتك.','Delivered'=>'تم تسليم طلبك. بالهناء والعافية!','Cancelled'=>'تم إلغاء طلبك. يرجى التواصل مع فريق المقهى.']];
    $vapid=pushVapidKeys($db);$contact=getenv('CAFE_PUSH_CONTACT')?:'mailto:cafe@example.com';$gone=[];
    foreach(['en','ar'] as $lang){
     $group=array_values(array_filter($subs,fn($s)=>$s['lang']===$lang));if(!$group)continue;
     $payload=json_encode(['title'=>$words[$lang]['order'].' #'.str_pad((string)$id,3,'0',STR_PAD_LEFT),'body'=>$words[$lang][$status]??$status,'tag'=>'cafe-order-'.$id,'status'=>$status],JSON_UNESCAPED_UNICODE);
     $gone=array_merge($gone,pushSend($group,$payload,$vapid,$contact));
    }
    $del=$db->prepare('DELETE FROM push_subs WHERE order_id=? AND endpoint=?');
    foreach($gone as $endpoint)$del->execute([$id,$endpoint]);
    if(in_array($status,['Delivered','Cancelled'],true))$db->prepare('DELETE FROM push_subs WHERE order_id=?')->execute([$id]);
   }
  }catch(Throwable $e){error_log('push: '.$e->getMessage());}
  reply(['ok'=>true]);
 }
 if($action==='open'){$q=$db->prepare("UPDATE settings SET value=? WHERE key='open'");$q->execute([!empty($data['open'])?'1':'0']);reply(['ok'=>true]);}
 if($action==='menu_save'){
  $name=field($data,'name',100);$description=field($data,'description',250,false);$category=field($data,'category',40);$price=$data['price']??null;
  if(!is_int($price)||$price<0||$price>100000)fail('Invalid price.');$available=!empty($data['available'])?1:0;
  $options=$data['options']??[];if(!is_array($options)||count($options)>10)fail('Invalid options.');
  foreach($options as $id)if(!is_string($id)||!preg_match('/^[a-z0-9-]{1,24}$/',$id))fail('Invalid options.');
  $values=[$name,$description,$category,$price,$available,field($data,'name_ar',100,false),field($data,'description_ar',250,false),field($data,'category_ar',40,false),imageUrl($data,'image'),json_encode(array_values(array_unique($options)))];
  if(!empty($data['id'])){$q=$db->prepare('UPDATE menu SET name=?,description=?,category=?,price=?,available=?,name_ar=?,description_ar=?,category_ar=?,image=?,options=? WHERE id=?');$q->execute([...$values,(int)$data['id']]);}
  else {$q=$db->prepare('INSERT INTO menu(name,description,category,price,available,name_ar,description_ar,category_ar,image,options) VALUES(?,?,?,?,?,?,?,?,?,?)');$q->execute($values);}reply(['ok'=>true]);
 }
 if($action==='options_save'){
  $groups=$data['groups']??null;if(!is_array($groups)||count($groups)>10)fail('Use up to 10 option groups.');
  $clean=[];$ids=[];
  foreach($groups as $group){
   if(!is_array($group)||!is_string($group['id']??null)||!preg_match('/^[a-z0-9-]{1,24}$/',$group['id'])||in_array($group['id'],$ids,true))fail('Invalid option group.');
   $choices=$group['choices']??null;if(!is_array($choices)||count($choices)<1||count($choices)>10)fail('Each option group needs 1 to 10 choices.');
   $cleanChoices=[];$choiceIds=[];
   foreach($choices as $choice){
    if(!is_array($choice)||!is_string($choice['id']??null)||!preg_match('/^[a-z0-9-]{1,24}$/',$choice['id'])||in_array($choice['id'],$choiceIds,true))fail('Invalid option choice.');
    $price=$choice['price']??null;if(!is_int($price)||$price<0||$price>20000)fail('Option prices must be between 0 and 20 OMR.');
    $cleanChoices[]=['id'=>$choice['id'],'name'=>field($choice,'name',40),'name_ar'=>field($choice,'name_ar',40,false),'price'=>$price];$choiceIds[]=$choice['id'];
   }
   $clean[]=['id'=>$group['id'],'name'=>field($group,'name',40),'name_ar'=>field($group,'name_ar',40,false),'choices'=>$cleanChoices];$ids[]=$group['id'];
  }
  $db->prepare("INSERT INTO settings(key,value) VALUES('options',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")->execute([json_encode($clean,JSON_UNESCAPED_UNICODE)]);
  reply(['groups'=>$clean]);
 }
 fail('Not found',404);
} catch(Throwable $e){error_log($e->getMessage());reply(['error'=>'Unable to process this request. Please try again.'],500);}
