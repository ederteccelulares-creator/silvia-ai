self.addEventListener('push', event => {
  let payload = { title: 'SILVIA AI', body: 'Você tem um lembrete.', url: '?view=reminders' };
  try { if (event.data) payload = { ...payload, ...event.data.json() }; } catch {}
  event.waitUntil(self.registration.showNotification(payload.title || 'SILVIA AI', {
    body: payload.body || 'Você tem um lembrete.',
    data: { url: payload.url || '?view=reminders' },
    tag: payload.tag || 'silvia-reminder',
    renotify: false
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '?view=reminders', self.registration.scope).href;
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const existing = list.find(client => client.url.startsWith(self.registration.scope));
    return existing ? existing.focus().then(client => client.navigate(target)) : clients.openWindow(target);
  }));
});

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
