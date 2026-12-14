import {
  pushSubscriptionSchema,
  upsertPushSubscriptionSchema,
  vapidPublicKeySchema,
  type PushSubscription,
  type UpsertPushSubscription,
} from '@giving-day/shared';
import {
  getGetVapidPublicKeyUrl,
  getUpsertPushSubscriptionUrl,
} from '../api/generated/api';
import { apiFetch } from '../api/mutator';
import { requestNotificationPermission } from './pwa-install';

export type WebPushSubscribeResult =
  | { status: 'subscribed'; subscription: PushSubscription }
  | { status: 'permission_denied' }
  | { status: 'unsupported' }
  | { status: 'not_configured' }
  | { status: 'error' };

export function isWebPushSupported(
  globalObject: Pick<
    typeof globalThis,
    'Notification' | 'navigator'
  > = globalThis
): boolean {
  if (
    typeof globalObject.Notification === 'undefined' ||
    typeof globalObject.Notification.requestPermission !== 'function'
  ) {
    return false;
  }

  const { serviceWorker } = globalObject.navigator;
  if (serviceWorker === undefined) {
    return false;
  }

  return (
    'PushManager' in globalObject &&
    typeof serviceWorker.getRegistration === 'function'
  );
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = globalThis.atob(base64);
  const output = new Uint8Array(raw.length);

  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }

  return output;
}

function readSubscriptionKeys(
  subscription: globalThis.PushSubscription
): { p256dh: string; auth: string } | null {
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;

  if (
    typeof p256dh !== 'string' ||
    p256dh.length === 0 ||
    typeof auth !== 'string' ||
    auth.length === 0 ||
    typeof json.endpoint !== 'string'
  ) {
    return null;
  }

  return { p256dh, auth };
}

export async function fetchVapidPublicKey(): Promise<{
  publicKey: string | null;
  configured: boolean;
}> {
  const payload = await apiFetch<unknown>(getGetVapidPublicKeyUrl(), {
    method: 'GET',
  });
  return vapidPublicKeySchema.parse(payload);
}

export async function savePushSubscription(
  input: UpsertPushSubscription
): Promise<PushSubscription> {
  const body = upsertPushSubscriptionSchema.parse(input);
  const payload = await apiFetch<unknown>(getUpsertPushSubscriptionUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  return pushSubscriptionSchema.parse(payload);
}

async function getPushManager(): Promise<PushManager | null> {
  if (!isWebPushSupported()) {
    return null;
  }

  const registration = await navigator.serviceWorker.ready;
  if (registration.pushManager === undefined) {
    return null;
  }

  return registration.pushManager;
}

export async function subscribeAndSavePushSubscription(): Promise<WebPushSubscribeResult> {
  if (!isWebPushSupported()) {
    return { status: 'unsupported' };
  }

  try {
    const vapid = await fetchVapidPublicKey();
    if (
      !vapid.configured ||
      vapid.publicKey === null ||
      vapid.publicKey === ''
    ) {
      return { status: 'not_configured' };
    }

    const permission = await requestNotificationPermission();
    if (permission === 'unsupported') {
      return { status: 'unsupported' };
    }
    if (permission !== 'granted') {
      return { status: 'permission_denied' };
    }

    const pushManager = await getPushManager();
    if (pushManager === null) {
      return { status: 'unsupported' };
    }

    const browserSubscription = await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(
        vapid.publicKey
      ) as BufferSource,
    });

    const keys = readSubscriptionKeys(browserSubscription);
    if (keys === null) {
      return { status: 'error' };
    }

    const saved = await savePushSubscription({
      endpoint: browserSubscription.endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: navigator.userAgent,
    });

    return { status: 'subscribed', subscription: saved };
  } catch {
    return { status: 'error' };
  }
}
