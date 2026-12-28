import type {
  ListCityNotificationLogsQuery,
  NotificationStatus,
  TemplateKey,
} from '@giving-day/shared';
import { isUuid } from '../distribution-days/format-day';

export interface NotificationLogListFilters {
  dayId: string;
  userId: string;
  templateKey: '' | TemplateKey;
  status: '' | NotificationStatus;
}

export const EMPTY_NOTIFICATION_LOG_FILTERS: NotificationLogListFilters = {
  dayId: '',
  userId: '',
  templateKey: '',
  status: '',
};

export const NOTIFICATION_TEMPLATE_FILTER_OPTIONS: readonly TemplateKey[] = [
  'day_invite',
  'confirm_reminder',
  'unpicked_warning',
  'final_status_reminder',
  'reassigned',
  'change_request_reviewed',
  'membership_approved',
];

export const NOTIFICATION_STATUS_FILTER_OPTIONS: readonly NotificationStatus[] =
  ['sent', 'failed', 'clicked'];

export function isNotificationTemplateFilter(
  value: string
): value is '' | TemplateKey {
  return (
    value === '' ||
    (NOTIFICATION_TEMPLATE_FILTER_OPTIONS as readonly string[]).includes(value)
  );
}

export function isNotificationStatusFilter(
  value: string
): value is '' | NotificationStatus {
  return (
    value === '' ||
    (NOTIFICATION_STATUS_FILTER_OPTIONS as readonly string[]).includes(value)
  );
}

export function hasActiveNotificationLogFilters(
  filters: NotificationLogListFilters
): boolean {
  return (
    isUuid(filters.dayId.trim()) ||
    isUuid(filters.userId.trim()) ||
    filters.templateKey.length > 0 ||
    filters.status.length > 0
  );
}

export function notificationLogListParams(
  filters: NotificationLogListFilters,
  page: number,
  pageSize: number
): ListCityNotificationLogsQuery {
  const params: ListCityNotificationLogsQuery = {
    page,
    pageSize,
  };

  const dayId = filters.dayId.trim();
  if (isUuid(dayId)) {
    params.dayId = dayId;
  }

  const userId = filters.userId.trim();
  if (isUuid(userId)) {
    params.userId = userId;
  }

  if (filters.templateKey !== '') {
    params.templateKey = filters.templateKey;
  }

  if (filters.status !== '') {
    params.status = filters.status;
  }

  return params;
}
