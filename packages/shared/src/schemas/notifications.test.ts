import { describe, expect, it } from 'vitest';
import {
  announceDistributionDayResultSchema,
  cityNotificationLogsResponseSchema,
  confirmRemindersJobResultSchema,
  listCityNotificationLogsQuerySchema,
  NOTIFICATION_LOG_PAGE_SIZE_DEFAULT,
  NOTIFICATION_LOG_PAGE_SIZE_MAX,
  notificationLogEntrySchema,
  pickupStatusRemindersJobResultSchema,
  pushSubscriptionSchema,
  upsertPushSubscriptionSchema,
  vapidPublicKeySchema,
} from './notifications';

const HOLON_CITY_ID = '11111111-1111-4111-8111-111111111111';
const VOLUNTEER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LOG_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const DAY_ID = '33333333-3333-4333-8333-333333333333';

describe('notification schemas', () => {
  it('accepts a Web Push subscription upsert with fake endpoint keys', () => {
    const upsert = {
      endpoint: 'https://push.example.com/fake-subscription',
      p256dh: 'fake-p256dh-key',
      auth: 'fake-auth-secret',
      userAgent: 'Mozilla/5.0 GivingDayTest',
    };

    expect(upsertPushSubscriptionSchema.parse(upsert)).toEqual(upsert);
  });

  it('does not include p256dh or auth on the public subscription payload', () => {
    const subscription = {
      id: '44444444-4444-4444-8444-444444444444',
      endpoint: 'https://push.example.com/fake-subscription',
      userAgent: 'Mozilla/5.0 GivingDayTest',
      createdAt: '2026-10-28T09:00:00.000Z',
      lastSuccessAt: null,
      failedCount: 0,
      disabledAt: null,
    };

    expect(pushSubscriptionSchema.parse(subscription)).toEqual(subscription);
    expect(
      pushSubscriptionSchema.parse({
        ...subscription,
        p256dh: 'secret',
        auth: 'secret',
      })
    ).toEqual(subscription);
  });

  it('treats missing VAPID keys as unconfigured', () => {
    expect(
      vapidPublicKeySchema.parse({ publicKey: null, configured: false })
    ).toEqual({ publicKey: null, configured: false });
    expect(
      announceDistributionDayResultSchema.parse({
        attempted: 2,
        sent: 1,
        failed: 0,
        skipped: 1,
      })
    ).toEqual({ attempted: 2, sent: 1, failed: 0, skipped: 1 });
  });

  it('accepts a confirm-reminders job result with daysProcessed', () => {
    expect(
      confirmRemindersJobResultSchema.parse({
        attempted: 3,
        sent: 1,
        failed: 1,
        skipped: 1,
        daysProcessed: 2,
      })
    ).toEqual({
      attempted: 3,
      sent: 1,
      failed: 1,
      skipped: 1,
      daysProcessed: 2,
    });
  });

  it('accepts a pickup-status-reminders job result with daysProcessed', () => {
    expect(
      pickupStatusRemindersJobResultSchema.parse({
        attempted: 4,
        sent: 2,
        failed: 0,
        skipped: 2,
        daysProcessed: 1,
      })
    ).toEqual({
      attempted: 4,
      sent: 2,
      failed: 0,
      skipped: 2,
      daysProcessed: 1,
    });
  });
});

describe('listCityNotificationLogsQuerySchema', () => {
  it('applies default page and pageSize', () => {
    expect(listCityNotificationLogsQuerySchema.parse({})).toEqual({
      page: 1,
      pageSize: NOTIFICATION_LOG_PAGE_SIZE_DEFAULT,
    });
  });

  it('coerces string query params and optional filters', () => {
    expect(
      listCityNotificationLogsQuerySchema.parse({
        page: '2',
        pageSize: '10',
        dayId: DAY_ID,
        userId: VOLUNTEER_ID,
        templateKey: 'confirm_reminder',
        status: 'sent',
      })
    ).toEqual({
      page: 2,
      pageSize: 10,
      dayId: DAY_ID,
      userId: VOLUNTEER_ID,
      templateKey: 'confirm_reminder',
      status: 'sent',
    });
  });

  it('rejects pageSize above the free-tier max', () => {
    expect(
      listCityNotificationLogsQuerySchema.safeParse({
        pageSize: NOTIFICATION_LOG_PAGE_SIZE_MAX + 1,
      }).success
    ).toBe(false);
  });

  it('rejects invalid templateKey and status filters', () => {
    expect(
      listCityNotificationLogsQuerySchema.safeParse({
        templateKey: 'not_a_template',
      }).success
    ).toBe(false);
    expect(
      listCityNotificationLogsQuerySchema.safeParse({ status: 'queued' })
        .success
    ).toBe(false);
  });
});

describe('cityNotificationLogsResponseSchema', () => {
  it('accepts a Holon coordinator notification page with safe recipient summary', () => {
    const entry = notificationLogEntrySchema.parse({
      id: LOG_ID,
      cityId: HOLON_CITY_ID,
      userId: VOLUNTEER_ID,
      recipient: {
        id: VOLUNTEER_ID,
        firstName: 'Yonatan',
        lastName: 'Bar',
      },
      templateKey: 'confirm_reminder',
      channel: 'push',
      dayId: DAY_ID,
      deliveryId: null,
      status: 'sent',
      error: null,
      sentAt: '2026-11-13T09:00:00.000Z',
    });

    expect(
      cityNotificationLogsResponseSchema.parse({
        entries: [entry],
        page: 1,
        pageSize: 20,
        total: 1,
      }).total
    ).toBe(1);

    expect(entry).not.toHaveProperty('dedupeKey');
    expect(entry.recipient).not.toHaveProperty('email');
    expect(entry.recipient).not.toHaveProperty('phone');
  });
});
