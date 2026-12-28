import { describe, expect, it } from 'vitest';
import { DAY_ID } from '../test/distribution-day-fixtures';
import { NOTIFICATION_USER_YONATAN_ID } from '../test/notification-log-fixtures';
import {
  EMPTY_NOTIFICATION_LOG_FILTERS,
  hasActiveNotificationLogFilters,
  isNotificationStatusFilter,
  isNotificationTemplateFilter,
  notificationLogListParams,
} from './notification-log-list-query';

describe('hasActiveNotificationLogFilters', () => {
  it('is false for empty filters and whitespace-only ids', () => {
    expect(
      hasActiveNotificationLogFilters(EMPTY_NOTIFICATION_LOG_FILTERS)
    ).toBe(false);
    expect(
      hasActiveNotificationLogFilters({
        ...EMPTY_NOTIFICATION_LOG_FILTERS,
        dayId: '  ',
      })
    ).toBe(false);
  });

  it('ignores partial or invalid UUID ids as active filters', () => {
    expect(
      hasActiveNotificationLogFilters({
        ...EMPTY_NOTIFICATION_LOG_FILTERS,
        dayId: 'partial',
      })
    ).toBe(false);
    expect(
      hasActiveNotificationLogFilters({
        ...EMPTY_NOTIFICATION_LOG_FILTERS,
        userId: 'not-a-uuid',
      })
    ).toBe(false);
  });

  it('is true when a valid UUID id or another filter is set', () => {
    expect(
      hasActiveNotificationLogFilters({
        ...EMPTY_NOTIFICATION_LOG_FILTERS,
        dayId: DAY_ID,
      })
    ).toBe(true);
    expect(
      hasActiveNotificationLogFilters({
        ...EMPTY_NOTIFICATION_LOG_FILTERS,
        userId: NOTIFICATION_USER_YONATAN_ID,
      })
    ).toBe(true);
    expect(
      hasActiveNotificationLogFilters({
        ...EMPTY_NOTIFICATION_LOG_FILTERS,
        status: 'sent',
      })
    ).toBe(true);
    expect(
      hasActiveNotificationLogFilters({
        ...EMPTY_NOTIFICATION_LOG_FILTERS,
        templateKey: 'day_invite',
      })
    ).toBe(true);
  });
});

describe('notification filter type guards', () => {
  it('accepts empty and known template keys', () => {
    expect(isNotificationTemplateFilter('')).toBe(true);
    expect(isNotificationTemplateFilter('day_invite')).toBe(true);
    expect(isNotificationTemplateFilter('not-a-template')).toBe(false);
  });

  it('accepts empty and known statuses', () => {
    expect(isNotificationStatusFilter('')).toBe(true);
    expect(isNotificationStatusFilter('failed')).toBe(true);
    expect(isNotificationStatusFilter('queued')).toBe(false);
  });
});

describe('notificationLogListParams', () => {
  it('includes page and pageSize by default', () => {
    expect(
      notificationLogListParams(EMPTY_NOTIFICATION_LOG_FILTERS, 2, 20)
    ).toEqual({
      page: 2,
      pageSize: 20,
    });
  });

  it('includes only valid UUID day and user filters', () => {
    expect(
      notificationLogListParams(
        {
          dayId: DAY_ID,
          userId: 'partial',
          templateKey: 'confirm_reminder',
          status: 'failed',
        },
        1,
        20
      )
    ).toEqual({
      page: 1,
      pageSize: 20,
      dayId: DAY_ID,
      templateKey: 'confirm_reminder',
      status: 'failed',
    });

    expect(
      notificationLogListParams(
        {
          ...EMPTY_NOTIFICATION_LOG_FILTERS,
          userId: NOTIFICATION_USER_YONATAN_ID,
        },
        1,
        10
      )
    ).toEqual({
      page: 1,
      pageSize: 10,
      userId: NOTIFICATION_USER_YONATAN_ID,
    });
  });
});
