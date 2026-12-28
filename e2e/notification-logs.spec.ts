import { expect, test } from '@playwright/test';
import { stubAuthenticatedSession } from './auth-stubs';

const CITY_A_ID = '11111111-1111-4111-8111-111111111111';
const DAY_ID = '33333333-3333-4333-8333-333333333333';
const LOG_NEWER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const LOG_OLDER_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const USER_YONATAN_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER_TAMAR_ID = '12121212-1212-4121-8121-121212121212';

test.describe('Coordinator notification logs', () => {
  test('opens Holon notification log from home and toggles English', async ({
    page,
  }) => {
    await stubAuthenticatedSession(page, {
      onboarded: true,
      firstName: 'Noa',
      lastName: 'Levi',
      memberships: [
        {
          cityId: CITY_A_ID,
          role: 'coordinator',
          status: 'active',
        },
      ],
    });

    await page.route(
      (url) => /\/api\/cities\/[^/]+\/notification-logs\/?$/.test(url.pathname),
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            entries: [
              {
                id: LOG_NEWER_ID,
                cityId: CITY_A_ID,
                userId: USER_YONATAN_ID,
                recipient: {
                  id: USER_YONATAN_ID,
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
                id: LOG_OLDER_ID,
                cityId: CITY_A_ID,
                userId: USER_TAMAR_ID,
                recipient: {
                  id: USER_TAMAR_ID,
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
          }),
        });
      }
    );

    await page.route('**/api/cities/*/distribution-days', async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ days: [] }),
      });
    });

    await page.goto('/');
    await page.getByTestId('view-notification-logs').click();
    await expect(
      page.getByTestId('coordinator-notification-logs-page')
    ).toBeVisible();
    await expect(page.getByTestId('notification-log-table')).toBeVisible();
    await expect(
      page.getByTestId(`notification-log-row-${LOG_NEWER_ID}`)
    ).toBeVisible();
    await expect(
      page.getByTestId(`notification-log-recipient-${LOG_NEWER_ID}`)
    ).toHaveText('Yonatan Bar');
    await expect(
      page.getByTestId(`notification-log-template-${LOG_NEWER_ID}`)
    ).toHaveText('תזכורת לאישור');
    await expect(
      page.getByTestId(`notification-log-status-${LOG_NEWER_ID}`)
    ).toHaveText('נשלח');
    await expect(
      page.getByTestId('filter-notification-template')
    ).toBeVisible();
    await expect(page.getByTestId('filter-notification-status')).toBeVisible();

    await page
      .getByTestId('filter-notification-template')
      .selectOption('confirm_reminder');
    await expect(page.getByTestId('filter-notification-template')).toHaveValue(
      'confirm_reminder'
    );

    await page.getByRole('button', { name: 'English' }).click();
    await expect(
      page.getByTestId(`notification-log-template-${LOG_NEWER_ID}`)
    ).toHaveText('Confirmation reminder');
    await expect(
      page.getByTestId(`notification-log-status-${LOG_OLDER_ID}`)
    ).toContainText('Failed');
    await expect(
      page.getByTestId(`notification-log-error-${LOG_OLDER_ID}`)
    ).toHaveText('push endpoint gone');
  });
});
