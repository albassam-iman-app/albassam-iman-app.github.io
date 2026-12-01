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
