import { expect, test } from '@playwright/test';
import { stubAuthenticatedSession, stubDistributionDayApi } from './auth-stubs';

const CITY_A_ID = '11111111-1111-4111-8111-111111111111';
const DAY_ID = '33333333-3333-4333-8333-333333333333';

test.describe('Web push notification click path', () => {
  test('opens the volunteer day page for a Holon day deep link', async ({
    page,
  }) => {
    await stubAuthenticatedSession(page, {
      onboarded: true,
      memberships: [
        {
          cityId: CITY_A_ID,
          role: 'volunteer',
          status: 'active',
        },
      ],
    });
    await stubDistributionDayApi(page);

    await page.goto(`/cities/${CITY_A_ID}/days/${DAY_ID}`);

    await expect(page.getByTestId('volunteer-day-page')).toBeVisible();
    await expect(page).toHaveURL(`/cities/${CITY_A_ID}/days/${DAY_ID}`);
  });
});
