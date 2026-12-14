import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isWebPushSupported,
  subscribeAndSavePushSubscription,
  urlBase64ToUint8Array,
} from './web-push';

const FAKE_SUBSCRIPTION_ID = '44444444-4444-4444-8444-444444444444';

function mockJsonResponse(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as Response;
}

describe('web push helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('converts a VAPID public key to bytes', () => {
    const bytes = urlBase64ToUint8Array('AQID');
    expect(Array.from(bytes)).toEqual([1, 2, 3]);
  });

  it('detects missing push support', () => {
    vi.stubGlobal('Notification', undefined);
    expect(isWebPushSupported()).toBe(false);
  });

  it('returns unsupported when Notification is missing', async () => {
    vi.stubGlobal('Notification', undefined);
    await expect(subscribeAndSavePushSubscription()).resolves.toEqual({
      status: 'unsupported',
    });
  });

  it('returns not_configured when VAPID keys are absent', async () => {
    vi.stubGlobal('Notification', {
      requestPermission: vi.fn(),
    });
    vi.stubGlobal('PushManager', function PushManager(): void {
      return undefined;
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistration: vi.fn(),
        ready: Promise.resolve({
          pushManager: {
            subscribe: vi.fn(),
          },
        }),
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        mockJsonResponse({ publicKey: null, configured: false })
      )
    );

    await expect(subscribeAndSavePushSubscription()).resolves.toEqual({
      status: 'not_configured',
    });
  });

  it('returns permission_denied when the user blocks notifications', async () => {
    vi.stubGlobal('Notification', {
      requestPermission: vi.fn().mockResolvedValue('denied'),
    });
    vi.stubGlobal('PushManager', function PushManager(): void {
      return undefined;
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistration: vi.fn(),
        ready: Promise.resolve({
          pushManager: {
            subscribe: vi.fn(),
          },
        }),
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        mockJsonResponse({
          publicKey: 'BFakeVapidPublicKey',
          configured: true,
        })
      )
    );

    await expect(subscribeAndSavePushSubscription()).resolves.toEqual({
      status: 'permission_denied',
    });
  });

  it('subscribes via pushManager and POSTs the subscription', async () => {
    const subscribe = vi.fn().mockResolvedValue({
      endpoint: 'https://push.example.com/fake-subscription',
      toJSON: () => ({
        endpoint: 'https://push.example.com/fake-subscription',
        keys: {
          p256dh: 'fake-p256dh-key',
          auth: 'fake-auth-secret',
        },
      }),
    });
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/push-subscriptions/vapid-public-key')) {
        return mockJsonResponse({
          publicKey: 'AQID',
          configured: true,
        });
      }
      if (
        url.includes('/api/push-subscriptions') &&
        !url.includes('vapid-public-key')
      ) {
        return mockJsonResponse(
          {
            id: FAKE_SUBSCRIPTION_ID,
            endpoint: 'https://push.example.com/fake-subscription',
            userAgent: 'GivingDayTest',
            createdAt: '2026-10-28T09:00:00.000Z',
            lastSuccessAt: null,
            failedCount: 0,
            disabledAt: null,
          },
          201
        );
      }
      return mockJsonResponse({}, 404);
    });

    vi.stubGlobal('Notification', {
      requestPermission: vi.fn().mockResolvedValue('granted'),
    });
    vi.stubGlobal('PushManager', function PushManager(): void {
      return undefined;
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistration: vi.fn(),
        ready: Promise.resolve({
          pushManager: { subscribe },
        }),
      },
    });
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      get: () => 'GivingDayTest',
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await subscribeAndSavePushSubscription();

    expect(result).toEqual({
      status: 'subscribed',
      subscription: {
        id: FAKE_SUBSCRIPTION_ID,
        endpoint: 'https://push.example.com/fake-subscription',
        userAgent: 'GivingDayTest',
        createdAt: '2026-10-28T09:00:00.000Z',
        lastSuccessAt: null,
        failedCount: 0,
        disabledAt: null,
      },
    });
    expect(subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: expect.any(Uint8Array),
    });

    const postCall = fetchMock.mock.calls.find(([input, init]) => {
      const url = String(input);
      return (
        url.includes('/api/push-subscriptions') &&
        !url.includes('vapid-public-key') &&
        init?.method === 'POST'
      );
    });
    expect(postCall).toBeDefined();
    expect(JSON.parse(String(postCall?.[1]?.body))).toEqual({
      endpoint: 'https://push.example.com/fake-subscription',
      p256dh: 'fake-p256dh-key',
      auth: 'fake-auth-secret',
      userAgent: 'GivingDayTest',
    });
  });
});
