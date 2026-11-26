<?php
$dir=getenv('CAFE_DATA_DIR');if(!$dir)exit(1);if(!is_dir($dir))mkdir($dir,0700,true);
$db=new PDO('sqlite:'.$dir.'/cafe.sqlite');
$db->exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY,value TEXT NOT NULL)');
$q=$db->prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)');
$q->execute(['password',password_hash('Preview-only-83920',PASSWORD_DEFAULT)]);
