// Service worker: shows order-status notifications sent by api.php via Web Push,
// including when the customer's phone is locked or the browser is closed.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {body: event.data?.text()}; }
  const title = data.title || 'Cafe';
  event.waitUntil((async () => {
    // Let an open tracking page update itself (bell, chime) straight away.
    const pages = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    pages.forEach(page => page.postMessage({type: 'order-push', status: data.status}));
    await self.registration.showNotification(title, {
      body: data.body || '',
      tag: data.tag || 'cafe-order',
      renotify: true,
      requireInteraction: data.status === 'Ready',
      vibrate: [200, 100, 200],
      data: {url: self.registration.scope},
    });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = event.notification.data?.url || self.registration.scope;
    const pages = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    const page = pages.find(p => p.url.startsWith(self.registration.scope) && !p.url.includes('cashier'));
    if (page) return page.focus();
    return self.clients.openWindow(url);
  })());
});
