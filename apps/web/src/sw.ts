/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import {
  parseWebPushPayload,
  resolveNotificationClickPath,
  resolveNotificationDisplay,
} from './pwa/web-push-notification';

declare let self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
void self.skipWaiting();
clientsClaim();

function readPushEventData(data: PushMessageData | null): unknown {
  if (data === null) {
    return null;
  }

  try {
    return data.json();
  } catch {
    try {
      return JSON.parse(data.text()) as unknown;
    } catch {
      return null;
    }
  }
}

async function showPushNotification(
  registration: ServiceWorkerRegistration,
  raw: unknown
): Promise<void> {
  const display = resolveNotificationDisplay(parseWebPushPayload(raw));
  await registration.showNotification(display.title, display.options);
}

async function focusOrOpenApp(path: string): Promise<void> {
  const targetUrl = new URL(path, self.location.origin).href;
  const windowClients = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  });

  for (const client of windowClients) {
    if (!client.url.startsWith(self.location.origin)) {
      continue;
    }

    await client.focus();
    if ('navigate' in client) {
      await client.navigate(targetUrl);
    }
    return;
  }

  await self.clients.openWindow(targetUrl);
}

self.addEventListener('push', (event: PushEvent) => {
  event.waitUntil(
    showPushNotification(self.registration, readPushEventData(event.data))
  );
});

self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();
  const path = resolveNotificationClickPath(event.notification.data);
  event.waitUntil(focusOrOpenApp(path));
});
