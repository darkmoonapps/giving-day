import { expect, test } from '@playwright/test';
import { stubAuthenticatedSession, stubDistributionDayApi } from './auth-stubs';

const CITY_A_ID = '11111111-1111-4111-8111-111111111111';
const DAY_ID = '33333333-3333-4333-8333-333333333333';

test.describe('Coordinator distribution-day dashboard', () => {
  test('opens the day dashboard from home and links to needs a volunteer', async ({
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
    await stubDistributionDayApi(page, {
      responses: [
        {
          volunteerId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          firstName: 'Yonatan',
          lastName: 'Bar',
          responseStatus: 'confirmed',
          cancelReason: null,
          respondedAt: '2026-10-29T10:00:00.000Z',
        },
        {
          volunteerId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
          firstName: 'Maya',
          lastName: 'Cohen',
          responseStatus: 'declined',
          cancelReason: 'Family event in Holon',
          respondedAt: '2026-10-29T11:00:00.000Z',
        },
        {
          volunteerId: '99999999-9999-4999-8999-999999999999',
          firstName: 'Dana',
          lastName: 'Levi',
          responseStatus: 'no_response',
          cancelReason: null,
          respondedAt: null,
        },
      ],
      coordinatorDeliveries: [
        {
          id: '16161616-1616-4161-8161-161616161616',
          cityId: CITY_A_ID,
          dayId: DAY_ID,
          status: 'not_delivered',
          note: 'Elder was not home in Holon',
          notDeliveredReason: 'not_home',
          volunteerId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          matchId: '14141414-1414-4141-8141-141414141414',
          assignedAt: '2026-10-28T09:00:00.000Z',
          volunteer: {
            id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
            firstName: 'Yonatan',
            lastName: 'Bar',
          },
          elder: {
            id: '12121212-1212-4121-8121-121212121212',
            fullName: 'Rivkah Levi',
            street: '12 Example St',
            houseNumber: '12',
            entrance: 'B',
            floor: '3',
            apartment: '7',
            addressNotes: 'Knock loudly',
            notes: 'Entrance is around the back',
            contacts: [],
          },
        },
        {
          id: '17171717-1717-4171-8171-171717171717',
          cityId: CITY_A_ID,
          dayId: DAY_ID,
          status: 'unassigned',
          volunteerId: null,
          matchId: null,
          assignedAt: null,
          volunteer: null,
          elder: {
            id: '13131313-1313-4131-8131-131313131313',
            fullName: 'Yosef Abraham',
            street: '4 Park Ave',
            houseNumber: '4',
            entrance: null,
            floor: null,
            apartment: null,
            addressNotes: null,
            notes: null,
            contacts: [],
          },
        },
      ],
    });

    await page.goto('/');
    await expect(page.getByTestId('home-page')).toBeVisible();
    await expect(page.getByTestId('coordinator-days')).toBeVisible();
    await page.getByTestId('view-dashboard').click();

    await expect(page.getByTestId('coordinator-dashboard-page')).toBeVisible();
    await expect(page.getByTestId('dashboard-live-status')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByTestId('day-details-form')).toBeVisible();
    await expect(page.getByTestId('day-details-internal-notes')).toHaveValue(
      'Need extra rice bags'
    );
    await expect(page.getByTestId('day-details-add-ons')).toHaveValue(
      'holiday honey'
    );
    await expect(page.getByTestId('dashboard-stat-volunteers')).toContainText(
      '3'
    );
    await expect(page.getByTestId('dashboard-stat-confirmed')).toContainText(
      '1'
    );
    await expect(page.getByTestId('dashboard-stat-pending')).toContainText('1');
    await expect(page.getByTestId('dashboard-stat-declined')).toContainText(
      '1'
    );
    await expect(page.getByTestId('dashboard-delivery-progress')).toBeVisible();
    await expect(
      page.getByTestId('dashboard-progress-picked-count')
    ).toHaveText('3 מתוך 5');
    await expect(
      page.getByTestId('dashboard-progress-finalized-count')
    ).toHaveText('2 מתוך 5');
    await expect(
      page.getByTestId(
        'not-delivered-reason-16161616-1616-4161-8161-161616161616'
      )
    ).toHaveText('לא בבית');
    await expect(
      page.getByTestId(
        'not-delivered-note-16161616-1616-4161-8161-161616161616'
      )
    ).toHaveText('Elder was not home in Holon');
    await expect(
      page.getByTestId(
        'not-delivered-volunteer-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
      )
    ).toHaveText('Yonatan Bar');
    await expect(
      page.getByTestId('volunteer-link-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
    ).toHaveText('Yonatan Bar');
    await expect(page.getByText('Dana Levi')).toBeVisible();
    await expect(page.getByText('Maya Cohen')).toBeVisible();
    await expect(page.getByTestId('dashboard-cancel-reason')).toHaveText(
      'Family event in Holon'
    );
    await expect(page.getByText('Yosef Abraham')).toBeVisible();

    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByTestId('coordinator-dashboard-page')).toContainText(
      'Distribution day dashboard'
    );
    await expect(page.getByLabel('Internal notes')).toBeVisible();
    await expect(page.getByLabel('Add-ons')).toBeVisible();
    await expect(page.getByText('Pickup and delivery progress')).toBeVisible();
    await expect(page.getByText('Not-delivered notes')).toBeVisible();
    await expect(
      page.getByTestId('dashboard-progress-picked-count')
    ).toHaveText('3 of 5');
    await expect(
      page.getByTestId('dashboard-progress-finalized-count')
    ).toHaveText('2 of 5');
    await expect(
      page.getByTestId(
        'not-delivered-reason-16161616-1616-4161-8161-161616161616'
      )
    ).toHaveText('Not home');
    await expect(
      page.getByTestId(
        'not-delivered-note-16161616-1616-4161-8161-161616161616'
      )
    ).toHaveText('Elder was not home in Holon');

    await page.getByTestId('dashboard-needs-volunteer-link').click();
    await expect(page.getByTestId('coordinator-deliveries-page')).toBeVisible();
    await expect(page.getByTestId('filter-status')).toHaveValue('unassigned');
    await expect(page.getByText('Yosef Abraham')).toBeVisible();
  });

  test('coordinator updates Holon day hours, notes, and add-ons', async ({
    page,
  }) => {
    const patches: Record<string, unknown>[] = [];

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
      onUpdateDay: (body) => {
        patches.push(body);
      },
    });

    await page.goto('/');
    await page.getByTestId('view-dashboard').click();
    await expect(page.getByTestId('day-details-form')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByTestId('day-details-start-time')).toHaveValue(
      '09:00'
    );
    await expect(page.getByTestId('day-details-notes')).toHaveValue(
      'Bring a folding cart'
    );
    await expect(page.getByTestId('day-details-internal-notes')).toHaveValue(
      'Need extra rice bags'
    );
    await expect(page.getByTestId('day-details-add-ons')).toHaveValue(
      'holiday honey'
    );

    await page.getByTestId('day-details-start-time').fill('08:00');
    await page.getByTestId('day-details-end-time').fill('13:00');
    await page
      .getByTestId('day-details-notes')
      .fill('Pick up an additional blanket/package');
    await page
      .getByTestId('day-details-internal-notes')
      .fill('Order more water bottles');
    await page
      .getByTestId('day-details-add-ons')
      .fill('holiday honey, extra oil');
    await page.getByTestId('save-day-details').click();

    await expect(page.getByTestId('day-details-success')).toBeVisible();
    expect(patches).toEqual([
      {
        startTime: '08:00',
        endTime: '13:00',
        notesForVolunteers: 'Pick up an additional blanket/package',
        internalNotes: 'Order more water bottles',
        addOns: ['holiday honey', 'extra oil'],
      },
    ]);
    await expect(page.getByText('08:00 – 13:00')).toBeVisible();
    await expect(page.getByTestId('day-details-internal-notes')).toHaveValue(
      'Order more water bottles'
    );
    await expect(page.getByTestId('day-details-add-ons')).toHaveValue(
      'holiday honey, extra oil'
    );

    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByText('Day hours and notes')).toBeVisible();
    await expect(page.getByLabel('Internal notes')).toBeVisible();
  });
});
