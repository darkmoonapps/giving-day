import { z } from 'zod';

export const templateKeySchema = z.enum([
  'day_invite',
  'confirm_reminder',
  'unpicked_warning',
  'final_status_reminder',
  'reassigned',
  'change_request_reviewed',
  'membership_approved',
]);

export const notificationChannelSchema = z.enum(['push']);

export const notificationStatusSchema = z.enum(['sent', 'failed', 'clicked']);

export const upsertPushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  p256dh: z.string().min(1).max(512),
  auth: z.string().min(1).max(512),
  userAgent: z.string().max(512).optional(),
});

export const pushSubscriptionSchema = z.object({
  id: z.string().uuid(),
  endpoint: z.string().url(),
  userAgent: z.string(),
  createdAt: z.string().datetime(),
  lastSuccessAt: z.string().datetime().nullable(),
  failedCount: z.number().int().min(0),
  disabledAt: z.string().datetime().nullable(),
});

export const pushSubscriptionsResponseSchema = z.object({
  subscriptions: z.array(pushSubscriptionSchema),
});

export const vapidPublicKeySchema = z.object({
  publicKey: z.string().nullable(),
  configured: z.boolean(),
});

export const announceDistributionDayResultSchema = z.object({
  attempted: z.number().int().min(0),
  sent: z.number().int().min(0),
  failed: z.number().int().min(0),
  skipped: z.number().int().min(0),
});

export const confirmRemindersJobResultSchema =
  announceDistributionDayResultSchema.extend({
    daysProcessed: z.number().int().min(0),
  });

/** Same counters as confirmation reminders; covers unpicked + final-status. */
export const pickupStatusRemindersJobResultSchema =
  confirmRemindersJobResultSchema;

export const NOTIFICATION_LOG_PAGE_SIZE_DEFAULT = 20;
export const NOTIFICATION_LOG_PAGE_SIZE_MAX = 50;

/** Coordinator-safe recipient summary — id and name only, no phone/email/tokens. */
export const notificationLogRecipientSchema = z.object({
  id: z.string().uuid(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
});

export const notificationLogEntrySchema = z.object({
  id: z.string().uuid(),
  cityId: z.string().uuid(),
  userId: z.string().uuid(),
  recipient: notificationLogRecipientSchema,
  templateKey: templateKeySchema,
  channel: notificationChannelSchema,
  dayId: z.string().uuid().nullable(),
  deliveryId: z.string().uuid().nullable(),
  status: notificationStatusSchema,
  error: z.string().nullable(),
  sentAt: z.string().datetime(),
});

export const listCityNotificationLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(NOTIFICATION_LOG_PAGE_SIZE_MAX)
    .default(NOTIFICATION_LOG_PAGE_SIZE_DEFAULT),
  dayId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  templateKey: templateKeySchema.optional(),
  status: notificationStatusSchema.optional(),
});

export const cityNotificationLogsResponseSchema = z.object({
  entries: z.array(notificationLogEntrySchema),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(NOTIFICATION_LOG_PAGE_SIZE_MAX),
  total: z.number().int().min(0),
});

export type TemplateKey = z.infer<typeof templateKeySchema>;
export type NotificationChannel = z.infer<typeof notificationChannelSchema>;
export type NotificationStatus = z.infer<typeof notificationStatusSchema>;
export type UpsertPushSubscription = z.infer<
  typeof upsertPushSubscriptionSchema
>;
export type PushSubscription = z.infer<typeof pushSubscriptionSchema>;
export type PushSubscriptionsResponse = z.infer<
  typeof pushSubscriptionsResponseSchema
>;
export type VapidPublicKey = z.infer<typeof vapidPublicKeySchema>;
export type AnnounceDistributionDayResult = z.infer<
  typeof announceDistributionDayResultSchema
>;
export type ConfirmRemindersJobResult = z.infer<
  typeof confirmRemindersJobResultSchema
>;
export type PickupStatusRemindersJobResult = z.infer<
  typeof pickupStatusRemindersJobResultSchema
>;
export type NotificationLogRecipient = z.infer<
  typeof notificationLogRecipientSchema
>;
export type NotificationLogEntry = z.infer<typeof notificationLogEntrySchema>;
export type ListCityNotificationLogsQuery = z.infer<
  typeof listCityNotificationLogsQuerySchema
>;
export type CityNotificationLogsResponse = z.infer<
  typeof cityNotificationLogsResponseSchema
>;
