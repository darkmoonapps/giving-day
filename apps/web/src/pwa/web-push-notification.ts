/**
 * Pure helpers for Web Push payloads from the API
 * ({ title, body, data }) and notification click routing.
 */

/** Matches `manifest.name` / `short_name` in vite.config.ts (PWA branding). */
export const PWA_APP_NAME = 'יום הנתינה';

/** Matches the primary any-purpose icon under `apps/web/public/`. */
export const PWA_NOTIFICATION_ICON_PATH = '/icon-192.png';

export interface WebPushNotificationPayload {
  title: string;
  body: string;
  data: Record<string, string>;
}

export interface WebPushNotificationDisplay {
  title: string;
  options: {
    body: string;
    data: Record<string, string>;
    icon: string;
    badge: string;
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readStringField(
  record: Record<string, unknown>,
  key: string
): string | undefined {
  const value = record[key];
  return typeof value === 'string' ? value : undefined;
}

/**
 * Normalize an incoming push JSON body into title, body, and string data.
 * Malformed or missing fields become empty strings / empty data.
 */
export function parseWebPushPayload(raw: unknown): WebPushNotificationPayload {
  if (!isPlainObject(raw)) {
    return { title: '', body: '', data: {} };
  }

  const title = readStringField(raw, 'title') ?? '';
  const body = readStringField(raw, 'body') ?? '';
  const dataRaw = raw.data;
  const data: Record<string, string> = {};

  if (isPlainObject(dataRaw)) {
    for (const [key, value] of Object.entries(dataRaw)) {
      if (typeof value === 'string') {
        data[key] = value;
      }
    }
  }

  return { title, body, data };
}

/**
 * Build showNotification args: empty/whitespace titles fall back to the PWA
 * app name; icon/badge use the packaged PWA icon.
 */
export function resolveNotificationDisplay(
  payload: WebPushNotificationPayload
): WebPushNotificationDisplay {
  const trimmedTitle = payload.title.trim();
  const title = trimmedTitle.length > 0 ? trimmedTitle : PWA_APP_NAME;

  return {
    title,
    options: {
      body: payload.body,
      data: payload.data,
      icon: PWA_NOTIFICATION_ICON_PATH,
      badge: PWA_NOTIFICATION_ICON_PATH,
    },
  };
}

/**
 * Path to open when the user clicks a notification.
 * Day-scoped pushes include cityId + dayId → volunteer day page; otherwise home.
 */
export function resolveNotificationClickPath(data: unknown): string {
  if (!isPlainObject(data)) {
    return '/';
  }

  const cityId = readStringField(data, 'cityId');
  const dayId = readStringField(data, 'dayId');

  if (
    cityId !== undefined &&
    cityId.length > 0 &&
    dayId !== undefined &&
    dayId.length > 0
  ) {
    return `/cities/${cityId}/days/${dayId}`;
  }

  return '/';
}
