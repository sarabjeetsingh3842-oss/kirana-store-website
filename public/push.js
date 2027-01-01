// ऑर्डर की सूचना: दुकान मंज़ूर करे, सामान भेजे या पहुँचाए
addEventListener('install', () => skipWaiting())
addEventListener('activate', e => e.waitUntil(clients.claim()))
addEventListener('push', e => { let d = {}; try { d = e.data.json() } catch {} e.waitUntil(registration.showNotification(d.t || 'ऑर्डर', { body: d.b || '', icon: '/icon.png', badge: '/icon.png', tag: d.u || 'order', renotify: true, data: d.u || '/' })) })
addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.matchAll({ type: 'window' }).then(L => { const u = new URL(e.notification.data, location.origin).href, w = L.find(c => c.url === u); return w ? w.focus() : clients.openWindow(u) })) })
