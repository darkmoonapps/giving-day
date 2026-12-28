import { expect, test } from '@playwright/test';
import { stubAuthenticatedSession } from './auth-stubs';

const CITY_A_ID = '11111111-1111-4111-8111-111111111111';
const NOA_USER_ID = '11111111-1111-4111-8111-111111111111';
const DANA_USER_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const holonSettings = {
  cityId: CITY_A_ID,
  centerAddress: '10 Warehouse Rd, Holon',
  centerLat: 32.0114,
  centerLng: 34.7748,
  defaultStartTime: '09:00:00',
  defaultEndTime: '14:00:00',
  confirmReminderAfterHours: 24,
  unpickedPushMinutesBeforeEnd: 60,
  missingFinalStatusWaitHours: 72,
  defaultLocale: 'he',
  defaultTheme: 'wisteria-mint',
  orgName: 'Latet Holon',
  logoUrl: null,
  extra: { mapZoom: 14 },
};

const noaCoordinator = {
  membershipId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  userId: NOA_USER_ID,
  firstName: 'Noa',
  lastName: 'Levi',
  email: 'noa.levi@example.test',
  phone: '+972502222222',
  status: 'active',
  createdAt: '2026-10-01T09:00:00.000Z',
  approvedAt: '2026-10-01T09:05:00.000Z',
};

const danaCoordinator = {
  membershipId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  userId: DANA_USER_ID,
  firstName: 'Dana',
  lastName: 'Mizrahi',
  email: 'dana.mizrahi@example.test',
  phone: '+972503333333',
  status: 'active',
  createdAt: '2026-10-02T09:00:00.000Z',
  approvedAt: '2026-10-02T09:05:00.000Z',
};

test.describe('Coordinator city coordinators', () => {
  test('coordinator lists Holon coordinators and adds one by email', async ({
    page,
  }) => {
    let coordinators = [noaCoordinator];
    const addedBodies: unknown[] = [];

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

    await page.route('**/api/cities/*/settings', async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(holonSettings),
      });
    });

    await page.route('**/api/cities/*/join-links', async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          links: [
            {
              role: 'coordinator',
              active: false,
              createdAt: null,
              usedCount: 0,
            },
            {
              role: 'volunteer',
              active: false,
              createdAt: null,
              usedCount: 0,
            },
          ],
        }),
      });
    });

    await page.route('**/api/cities/*/message-templates', async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ templates: [] }),
      });
    });

    await page.route('**/api/cities/*/coordinators**', async (route) => {
      const request = route.request();
      const method = request.method();
      if (method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ coordinators }),
        });
        return;
      }
      if (method === 'POST') {
        const raw = request.postData();
        const body =
          raw === null || raw.length === 0
            ? {}
            : (JSON.parse(raw) as Record<string, unknown>);
        addedBodies.push(body);
        coordinators = [...coordinators, danaCoordinator];
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify(danaCoordinator),
        });
        return;
      }
      await route.fallback();
    });

    await page.goto(`/cities/${CITY_A_ID}/settings`);
    await expect(page.getByTestId('city-coordinators')).toBeVisible();
    await expect(
      page.getByTestId(`city-coordinator-row-${NOA_USER_ID}`)
    ).toContainText('Noa Levi');

    await page
      .getByTestId('add-coordinator-email')
      .fill('dana.mizrahi@example.test');
    await page.getByTestId('add-coordinator-submit').click();

    await expect(
      page.getByTestId('city-coordinators-add-success')
    ).toBeVisible();
    await expect(
      page.getByTestId(`city-coordinator-row-${DANA_USER_ID}`)
    ).toBeVisible();
    expect(addedBodies).toEqual([{ email: 'dana.mizrahi@example.test' }]);
  });

  test('shows last-active-coordinator error when removing the only Holon coordinator', async ({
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

    await page.route('**/api/cities/*/settings', async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(holonSettings),
      });
    });

    await page.route('**/api/cities/*/join-links', async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ links: [] }),
      });
    });

    await page.route('**/api/cities/*/message-templates', async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ templates: [] }),
      });
    });

    await page.route('**/api/cities/*/coordinators**', async (route) => {
      const request = route.request();
      if (request.method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ coordinators: [noaCoordinator] }),
        });
        return;
      }
      if (request.method() === 'DELETE') {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            statusCode: 400,
            message: 'cities.last_coordinator',
          }),
        });
        return;
      }
      await route.fallback();
    });

    await page.goto(`/cities/${CITY_A_ID}/settings`);
    await page.getByTestId(`remove-coordinator-${NOA_USER_ID}`).click();
    await page.getByTestId(`confirm-remove-coordinator-${NOA_USER_ID}`).click();

    await expect(
      page.getByTestId('city-coordinators-remove-error')
    ).toContainText('לא ניתן להסיר את הרכז/ת הפעיל/ה האחרון/ה בעיר.');
  });
});
