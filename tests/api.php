<?php
// Isolated CLI integration checks. Adapt HTTP input to a fixture file because
// php://input is unavailable in CLI; all routing and database logic is unchanged.
declare(strict_types=1);
$dir=sys_get_temp_dir().'/cafe-check-'.bin2hex(random_bytes(6));
mkdir($dir,0700,true);
putenv('CAFE_DATA_DIR='.$dir);
$source=file_get_contents(dirname(__DIR__).'/api.php');
$source=str_replace("file_get_contents('php://input',false,null,0,\$maximum+1)","file_get_contents(getenv('CAFE_TEST_INPUT'))",$source);
file_put_contents($dir.'/api.php',$source);
copy(dirname(__DIR__).'/push.php',$dir.'/push.php');
$runner= <<<'PHP'
<?php
$request=json_decode(file_get_contents($argv[1]),true);
ini_set('session.save_path',__DIR__);
session_id($request['session']??'customer');
register_shutdown_function(function(){file_put_contents(__DIR__.'/session-id.txt',session_id());});
$_SERVER['REQUEST_METHOD']=isset($request['body'])?'POST':'GET';
$_SERVER['CONTENT_TYPE']='application/json';
$_SERVER['REMOTE_ADDR']='127.0.0.1';
$_SERVER['HTTP_X_CSRF_TOKEN']=$request['csrf']??'';
$_GET=$request['query'];
file_put_contents(__DIR__.'/input.json',json_encode($request['body']??[]));
putenv('CAFE_TEST_INPUT='.__DIR__.'/input.json');
require __DIR__.'/api.php';
PHP;
file_put_contents($dir.'/runner.php',$runner);
function callApi(string $action,?array $body=null,string $session='customer',string $csrf='',array $extra=[]): array {
 static $sessions=[];
 global $dir;
 $request=['query'=>['action'=>$action]+$extra,'session'=>$sessions[$session]??$session,'csrf'=>$csrf];
 if($body!==null)$request['body']=$body;
 file_put_contents($dir.'/request.json',json_encode($request));
 $pipes=[];$p=proc_open([PHP_BINARY,$dir.'/runner.php',$dir.'/request.json'],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes);
 fclose($pipes[0]);$out=stream_get_contents($pipes[1]);$err=stream_get_contents($pipes[2]);fclose($pipes[1]);fclose($pipes[2]);$code=proc_close($p);
 $sessions[$session]=file_get_contents($dir.'/session-id.txt');
 if($code!==0)throw new RuntimeException($err);$result=json_decode($out,true);if(!is_array($result))throw new RuntimeException('Invalid response: '.$out.$err);return $result;
}
function check(bool $condition,string $name): void {if(!$condition)throw new RuntimeException('FAIL '.$name);echo 'PASS '.$name.PHP_EOL;}
try {
 $menu=callApi('menu');check(count($menu['items'])===8,'sample menu loads');
 check(isset(callApi('orders')['error']),'cashier queue requires authentication');
 $body=['key'=>'integration-order-0001','plate'=>'TEST 123','notes'=>'No sugar','items'=>[['id'=>1,'quantity'=>2]],'total'=>1];
 $order=callApi('order',$body);check(isset($order['token']),'plate-only customer order persisted');
 $missingPlate=$body;$missingPlate['key']='integration-missing-plate';unset($missingPlate['plate']);check(isset(callApi('order',$missingPlate)['error']),'plate number remains required');
 $again=callApi('order',$body);check($again['id']===$order['id'],'retry does not duplicate order');
 $track=callApi('track',null,'customer','',['token'=>$order['token']]);check($track['total']===3600,'prices calculated on server');
 check(isset(callApi('track',null,'customer','',['token'=>'invalid'])['error']),'unknown tracking token rejected');
 $auth=callApi('setup',['password'=>'test-password-98324'],'staff');check($auth['ok']??false,'localhost staff setup');
 check(isset(callApi('setup',['password'=>'replacement-password'],'other')['error']),'staff setup cannot overwrite password');
 check(isset(callApi('status',['id'=>$order['id'],'status'=>'Accepted'],'staff')['error']),'CSRF required for staff changes');
 check(isset(callApi('status',['id'=>$order['id'],'status'=>'Delivered'],'staff',$auth['csrf'])['error']),'invalid status transition rejected');
 foreach(['Preparing','Ready','Delivered'] as $status)check(callApi('status',['id'=>$order['id'],'status'=>$status],'staff',$auth['csrf'])['ok']??false,'transition to '.$status);
 check(callApi('track',null,'customer','',['token'=>$order['token']])['status']==='Delivered','customer sees latest status');
 callApi('open',['open'=>false],'staff',$auth['csrf']);$body['key']='integration-order-0002';check(isset(callApi('order',$body)['error']),'paused cafe rejects new orders');
 callApi('open',['open'=>true],'staff',$auth['csrf']);$body['items'][0]['quantity']=-1;check(isset(callApi('order',$body)['error']),'invalid quantity rejected');
 check(isset(callApi('login',['password'=>'wrong-password'],'secondstaff')['error']),'wrong staff password rejected');
 check(callApi('login',['password'=>'test-password-98324'],'secondstaff')['ok']??false,'staff sign-in works');
 check(isset(callApi('shop_save',['name'=>'Unauthorized'])['error']),'shop editing requires staff authentication');
 $shop=['name'=>'Test Cafe','name_ar'=>'مقهى اختبار','logo'=>'','primary'=>'#805400','background'=>'#fffafa'];
 check(callApi('shop_save',$shop,'staff',$auth['csrf'])['name']==='Test Cafe','shop settings saved');
 check(callApi('shop')['name_ar']==='مقهى اختبار','Arabic branding persists');
 $badShop=$shop;$badShop['logo']='javascript:alert(1)';check(isset(callApi('shop_save',$badShop,'staff',$auth['csrf'])['error']),'unsafe image URLs rejected');
 $image=imagecreatetruecolor(2,2);ob_start();imagepng($image);$png=ob_get_clean();imagedestroy($image);
 $upload=callApi('image_upload',['image'=>'data:image/png;base64,'.base64_encode($png)],'staff',$auth['csrf']);check(isset($upload['url']),'staff PNG image uploaded');
 check(isset(callApi('image_upload',['image'=>'data:image/svg+xml;base64,'.base64_encode('<svg/>')],'staff',$auth['csrf'])['error']),'executable image formats rejected');
 $item=$menu['items'][0];$item['image']=$upload['url'];$item['name_ar']='قهوة خاصة';$item['price']=1800;
 check(callApi('menu_save',$item,'staff',$auth['csrf'])['ok']??false,'menu photo and Arabic translation saved');
 check(callApi('menu')['items'][0]['name_ar']==='قهوة خاصة','translated menu persisted');
 check(strlen(base64_decode(strtr(callApi('push_key')['key'],'-_','+/')))===65,'VAPID public key served');
$p256dh=rtrim(strtr(base64_encode("\x04".random_bytes(64)),'+/','-_'),'=');$pushAuth=rtrim(strtr(base64_encode(random_bytes(16)),'+/','-_'),'=');
 $body['key']='integration-order-push';$body['items'][0]['quantity']=1;$pushOrder=callApi('order',$body);
 check(callApi('push_subscribe',['token'=>$order['token'],'endpoint'=>'https://fcm.googleapis.com/fcm/send/test','p256dh'=>$p256dh,'auth'=>$pushAuth])['error']==='Order already finished.','finished orders take no subscriptions');
 $sub=['token'=>$pushOrder['token'],'endpoint'=>'https://fcm.googleapis.com/fcm/send/test','p256dh'=>$p256dh,'auth'=>$pushAuth,'lang'=>'ar'];
 check(isset(callApi('push_subscribe',['endpoint'=>'https://127.0.0.1/hook']+$sub)['error']),'push to non-push-service URLs rejected');
 check(isset(callApi('push_subscribe',['token'=>'nope']+$sub)['error']),'push subscribe needs a real order token');
 check(callApi('push_subscribe',$sub)['ok']??false,'push subscription saved');
 check(callApi('push_unsubscribe',$sub)['ok']??false,'push subscription removed');
 // Drink options: server prices them and rejects unknown choices.
 $menu=callApi('menu');check(count($menu['options'])===3,'starter drink options served');
 $flat=array_values(array_filter($menu['items'],fn($m)=>$m['name']==='Flat white'))[0]??null;
 $croissant=array_values(array_filter($menu['items'],fn($m)=>$m['name']==='Butter croissant'))[0];
 $karak=array_values(array_filter($menu['items'],fn($m)=>$m['name']==='Karak tea'))[0];
 check(in_array('sugar',$karak['options'],true),'starter options assigned to drinks');
 $optOrder=['key'=>'integration-options-0001','plate'=>'55 RT','notes'=>'','items'=>[['id'=>$karak['id'],'quantity'=>1,'options'=>['sugar'=>'none']],['id'=>$croissant['id'],'quantity'=>1]]];
 $placed=callApi('order',$optOrder);$track=callApi('track',null,'customer','',['token'=>$placed['token']]);
 check($track['items'][0]['options'][0]['name']==='No sugar','chosen option stored on the ticket');
 check(isset($track['eta'],$track['ahead']),'tracking shows queue position and estimate');
 $bad=$optOrder;$bad['key']='integration-options-0002';$bad['items'][0]['options']=['sugar'=>'gold'];check(isset(callApi('order',$bad)['error']),'unknown option choice rejected');
 $bad['items'][0]['options']=['milk'=>'oat'];check(isset(callApi('order',$bad)['error']),'option group not on the item rejected');
 $groups=$menu['options'];$groups[0]['choices'][1]['price']=700;
 check(callApi('options_save',['groups'=>$groups],'staff',$auth['csrf'])['groups'][0]['choices'][1]['price']===700,'staff can edit option prices');
 check(isset(callApi('options_save',['groups'=>$groups])['error']),'option editing requires staff');
 $karakItem=$karak;$karakItem['options']=['size','sugar'];check(callApi('menu_save',$karakItem,'staff',$auth['csrf'])['ok']??false,'menu item option groups saved');
 $large=['key'=>'integration-options-0003','plate'=>'55 RT','notes'=>'','items'=>[['id'=>$karak['id'],'quantity'=>1,'options'=>['size'=>'large','sugar'=>'less']]]];
 $placed=callApi('order',$large);check(callApi('track',null,'customer','',['token'=>$placed['token']])['total']===$karak['price']+700,'option price added on the server');
 // Customer cancellation only while New.
 check(callApi('cancel',['token'=>$placed['token']])['ok']??false,'customer can cancel a new order');
 check(callApi('track',null,'customer','',['token'=>$placed['token']])['cancelled_by']==='customer','cancellation recorded as by customer');
 check(isset(callApi('cancel',['token'=>$order['token']])['error']),'customer cannot cancel an order in progress or done');
 // Loyalty stamp card keyed by plate.
 callApi('shop_save',$shop+['loyalty_enabled'=>true,'loyalty_stamps'=>3],'staff',$auth['csrf']);
 $card=callApi('loyalty',null,'customer','',['plate'=>'test 123']);check($card['stamps']===2&&!$card['reward'],'delivered items earn stamps (plate matched without spaces or case)');
 $redeemTooEarly=['key'=>'integration-loyalty-0001','plate'=>'TEST123','notes'=>'','redeem'=>true,'items'=>[['id'=>$croissant['id'],'quantity'=>1]]];
 check(isset(callApi('order',$redeemTooEarly)['error']),'reward needs a full card');
 $more=callApi('order',['key'=>'integration-loyalty-0002','plate'=>'TEST 123','notes'=>'','items'=>[['id'=>$croissant['id'],'quantity'=>1]]]);
 foreach(['Preparing','Ready','Delivered'] as $status)callApi('status',['id'=>$more['id'],'status'=>$status],'staff',$auth['csrf']);
 check(callApi('loyalty',null,'customer','',['plate'=>'TEST 123'])['reward'],'full card unlocks a reward');
 $redeemTooEarly['key']='integration-loyalty-0003';$redeemTooEarly['items'][]=['id'=>$karak['id'],'quantity'=>1];
 $free=callApi('order',$redeemTooEarly);$freeTrack=callApi('track',null,'customer','',['token'=>$free['token']]);
 check($freeTrack['discount']===min($croissant['price'],$karak['price'])&&$freeTrack['total']===$croissant['price']+$karak['price']-$freeTrack['discount'],'reward makes the cheapest item free');
 check(callApi('loyalty',null,'customer','',['plate'=>'TEST 123'])['stamps']===0,'using a reward spends the card');
 $board=callApi('orders',null,'staff');$ticket=array_values(array_filter($board['orders'],fn($o)=>$o['id']===$free['id']))[0];
 check($ticket['reward']===1&&array_key_exists('notify',$ticket)&&$ticket['accepted_at']==='','cashier board gets reward, notify and timing fields');
 $done=array_values(array_filter($board['orders'],fn($o)=>$o['id']===$more['id']))[0];check($done['ready_at']!==''&&$done['done_at']!=='','status changes record timestamps');
 echo 'All API checks passed.'.PHP_EOL;
} finally {
 foreach(glob($dir.'/media/*')?:[] as $file)if(is_file($file))unlink($file);
 if(is_dir($dir.'/media'))rmdir($dir.'/media');
 foreach(glob($dir.'/*') as $file)if(is_file($file))unlink($file);
 rmdir($dir);
}
