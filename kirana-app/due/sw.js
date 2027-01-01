// ग्राहक के फ़ोन पर बाकी की सूचना
addEventListener('install', () => skipWaiting())
addEventListener('push', e => { let m = {}; try { m = e.data.json() } catch { /* खाली */ } e.waitUntil(registration.showNotification(m.t ?? 'आपका हिसाब', { body: m.b ?? '', icon: '/icon-192.png', badge: '/icon-192.png', data: m.u ?? '/' }).then(() => clients.matchAll({ type: 'window', includeUncontrolled: true })).then(l => l.forEach(c => c.postMessage('due')))) })
addEventListener('notificationclick', e => { e.notification.close(); const u = e.notification.data; e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(c => new URL(c.url).pathname === u); return c ? c.focus() : clients.openWindow(u) })) })
