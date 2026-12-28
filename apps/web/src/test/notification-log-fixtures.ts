import type { CityNotificationLogsResponse } from '@giving-day/shared';
import {
  createAuthFetchMock,
  mockEmptyResponse,
  mockJsonResponse,
  type AuthFetchStub,
} from './auth-fixtures';
import {
  CITY_A_ID,
  DAY_ID,
  coordinatorUser,
} from './distribution-day-fixtures';

export const NOTIFICATION_LOG_NEWER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
export const NOTIFICATION_LOG_OLDER_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
export const NOTIFICATION_USER_YONATAN_ID =
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const NOTIFICATION_USER_TAMAR_ID =
  '12121212-1212-4121-8121-121212121212';

export const holonNotificationLogsPage1: CityNotificationLogsResponse = {
  entries: [
    {
      id: NOTIFICATION_LOG_NEWER_ID,
      cityId: CITY_A_ID,
      userId: NOTIFICATION_USER_YONATAN_ID,
      recipient: {
        id: NOTIFICATION_USER_YONATAN_ID,
        firstName: 'Yonatan',
        lastName: 'Bar',
      },
      templateKey: 'confirm_reminder',
      channel: 'push',
      dayId: DAY_ID,
      deliveryId: null,
      status: 'sent',
      error: null,
      sentAt: '2026-11-13T10:00:00.000Z',
    },
    {
      id: NOTIFICATION_LOG_OLDER_ID,
      cityId: CITY_A_ID,
      userId: NOTIFICATION_USER_TAMAR_ID,
      recipient: {
        id: NOTIFICATION_USER_TAMAR_ID,
        firstName: 'Tamar',
        lastName: 'Shalev',
      },
      templateKey: 'day_invite',
      channel: 'push',
      dayId: null,
      deliveryId: null,
      status: 'failed',
      error: 'push endpoint gone',
      sentAt: '2026-11-13T09:00:00.000Z',
    },
  ],
  page: 1,
  pageSize: 20,
  total: 2,
};

export interface NotificationLogFetchStub extends AuthFetchStub {
  notificationLogs?: CityNotificationLogsResponse | 'error';
  onListNotificationLogs?: (url: string) => void;
}

function isNotificationLogsUrl(url: string): boolean {
  return /\/api\/cities\/[^/]+\/notification-logs\/?(\?.*)?$/.test(url);
}

export function createNotificationLogFetchMock(
  options: NotificationLogFetchStub = {}
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  const authMock = createAuthFetchMock({
    refresh: options.refresh ?? 'ok',
    user: options.user ?? coordinatorUser(),
    ...options,
  });

  return async (
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (method === 'GET' && isNotificationLogsUrl(url)) {
      options.onListNotificationLogs?.(url);
      if (options.notificationLogs === 'error') {
        return mockEmptyResponse(500);
      }
      return mockJsonResponse(
        options.notificationLogs ?? holonNotificationLogsPage1
      );
    }

    return authMock(input, init);
  };
}
