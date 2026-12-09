self.addEventListener('push', event => {
  let payload = { title: 'SILVIA AI', body: 'Você tem um lembrete.', url: '/?view=reminders' };
  try { if (event.data) payload = { ...payload, ...event.data.json() }; } catch {}
  event.waitUntil(self.registration.showNotification(payload.title || 'SILVIA AI', {
    body: payload.body || 'Você tem um lembrete.',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    data: { url: payload.url || '/?view=reminders' },
    tag: payload.tag || 'silvia-reminder',
    renotify: false
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/?view=reminders', self.location.origin).href;
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const existing = list.find(client => client.url.startsWith(self.location.origin));
    return existing ? existing.focus().then(client => client.navigate(target)) : clients.openWindow(target);
  }));
});
self.addEventListener('install', event => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
