import { describe, expect, it } from 'vitest';
import { DAY_ID } from '../test/distribution-day-fixtures';
import { NOTIFICATION_USER_YONATAN_ID } from '../test/notification-log-fixtures';
import {
  EMPTY_NOTIFICATION_LOG_FILTERS,
  hasActiveNotificationLogFilters,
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

  it('is true when any filter is set', () => {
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
