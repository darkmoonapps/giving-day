import type { NotificationStatus, TemplateKey } from '@giving-day/shared';
import type { TFunction } from 'i18next';
import { templateLabelKey } from '../cities/message-templates-form';

export const NOTIFICATION_STATUS_LABEL_KEYS = {
  sent: 'notification_status_sent',
  failed: 'notification_status_failed',
  clicked: 'notification_status_clicked',
} as const satisfies Record<NotificationStatus, string>;

export function notificationRecipientName(
  firstName: string | null,
  lastName: string | null,
  fallback: string
): string {
  const name = [firstName, lastName]
    .filter(
      (part): part is string =>
        typeof part === 'string' && part.trim().length > 0
    )
    .join(' ')
    .trim();
  return name.length > 0 ? name : fallback;
}

export function notificationTemplateLabel(
  templateKey: TemplateKey,
  t: TFunction<'admin'>
): string {
  return t(templateLabelKey(templateKey));
}

export function notificationStatusLabel(
  status: NotificationStatus,
  t: TFunction<'admin'>
): string {
  return t(NOTIFICATION_STATUS_LABEL_KEYS[status]);
}

export function formatNotificationSentAt(
  iso: string,
  language: string
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(language === 'he' ? 'he-IL' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
