import { expect, test } from '@playwright/test';
import { stubAuthenticatedSession, stubDistributionDayApi } from './auth-stubs';

const CITY_A_ID = '11111111-1111-4111-8111-111111111111';

test.describe('Coordinator close distribution day', () => {
  test('closes a published Holon day after confirmation', async ({ page }) => {
    let closeCalls = 0;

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
    await stubDistributionDayApi(page, {
      onCloseDay: () => {
        closeCalls += 1;
      },
    });

    await page.goto('/');
    await page.getByTestId('view-dashboard').click();
    await expect(page.getByTestId('coordinator-dashboard-page')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByTestId('close-day-button')).toBeVisible();
    await expect(page.getByTestId('day-closed-badge')).toHaveCount(0);

    await page.getByTestId('close-day-button').click();
    await expect(
      page.getByRole('dialog', { name: 'לסגור את יום החלוקה?' })
    ).toBeVisible();
    await expect(page.getByTestId('close-day-confirm-body')).toContainText(
      'סגירת היום מסיימת אותו'
    );

    await page.getByTestId('close-day-confirm').click();
    await expect(page.getByTestId('day-closed-badge')).toBeVisible();
    await expect(page.getByTestId('day-closed-at')).toBeVisible();
    await expect(page.getByTestId('close-day-button')).toHaveCount(0);
    await expect(page.getByTestId('day-details-closed')).toBeVisible();
    expect(closeCalls).toBe(1);

    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByTestId('day-closed-badge')).toHaveText('Closed');
    await expect(page.getByTestId('day-closed-at')).toContainText('Closed');
  });

  test('shows a closed Holon day without a close button', async ({ page }) => {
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
    await stubDistributionDayApi(page, {
      dayStatus: 'closed',
      closedAt: '2026-11-15T14:05:00.000Z',
    });

    await page.goto(
      `/cities/${CITY_A_ID}/days/33333333-3333-4333-8333-333333333333/dashboard`
    );
    await expect(page.getByTestId('day-closed-badge')).toBeVisible();
    await expect(page.getByTestId('close-day-button')).toHaveCount(0);
  });
});
