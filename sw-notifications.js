self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = (event.notification && event.notification.data) || {};
  const section = typeof data.section === 'string' ? data.section : 'sec-home';
  const tab = typeof data.tab === 'string' ? data.tab : undefined;

  let targetUrl = new URL('/', self.location.origin).href;
  try {
    if (typeof data.url === 'string' && data.url) {
      targetUrl = new URL(data.url, self.location.origin).href;
    } else {
      const urlObj = new URL('/', self.location.origin);
      urlObj.searchParams.set('section', section);
      if (tab) {
        urlObj.searchParams.set('tab', tab);
      }
      targetUrl = urlObj.href;
    }
  } catch {
    // Fallback to app root URL
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            try {
              client.postMessage({
                type: 'BASSAM_NOTIFICATION_CLICK',
                section,
                tab,
              });
            } catch {
              // Ignore postMessage errors
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      }),
  );
});

// إشعارات السيرفر (Web Push): بتظهر لما التطبيق مقفول. لو التطبيق مفتوح قدامك التطبيق نفسه بيعرض التنبيه.
self.addEventListener('push', (event) => {
  let p = {};
  try { p = event.data ? event.data.json() : {}; } catch { p = {}; }
  const title = p.title || 'البسّام';
  const icon = new URL('/pwa-192x192.png', self.location.origin).href;
  const url = new URL('/', self.location.origin);
  url.searchParams.set('section', p.section || 'sec-home');
  if (p.tab) url.searchParams.set('tab', p.tab);
  const options = {
    body: p.body || '',
    icon,
    badge: icon,
    tag: p.tag || 'albassam-push',
    renotify: true,
    dir: 'rtl',
    lang: 'ar',
    vibrate: p.sticky ? [350, 150, 350, 150, 350] : [160, 90, 160],
    requireInteraction: !!p.sticky,
    data: { url: url.href, section: p.section || 'sec-home', tab: p.tab },
  };
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const visible = list.some((c) => c.visibilityState === 'visible');
      if (visible && !p.force) return undefined;
      return self.registration.showNotification(title, options);
    }),
  );
});
