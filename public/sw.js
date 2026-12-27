/*
 * Rounds service worker. Shows push notifications and opens the page a notification is about.
 * Kept free of caching on purpose: routes and visit outcomes must always come from the server, and
 * a stale copy of a rep's day would send them to the wrong shop.
 */

self.addEventListener("install", () => {
  // A new version takes over at once, so a fix to notification handling reaches phones quickly.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

/** Only app paths may be opened from a notification, never another site. */
function safeUrl(url) {
  try {
    const target = new URL(url || "/", self.location.origin);
    return target.origin === self.location.origin ? target.href : self.location.origin + "/";
  } catch {
    return self.location.origin + "/";
  }
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Rounds", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Rounds";
  const options = {
    body: data.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    data: { url: safeUrl(data.url) },
  };
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      // Open pages refresh their unread count and lists.
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
        for (const client of windows) client.postMessage({ type: "rounds:push" });
      }),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || self.location.origin + "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      // Reuse an open Rounds window rather than stacking new ones.
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          return client.focus().then((focused) => (focused && "navigate" in focused ? focused.navigate(url) : undefined));
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
