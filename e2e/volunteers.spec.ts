import { expect, test } from '@playwright/test';
import { stubAuthenticatedSession } from './auth-stubs';

const CITY_A_ID = '11111111-1111-4111-8111-111111111111';
const DAY_ID = '33333333-3333-4333-8333-333333333333';
const MEMBERSHIP_YONATAN_ID = '66666666-6666-4666-8666-666666666666';
const MEMBERSHIP_DANA_ID = '77777777-7777-4777-8777-777777777777';
const MEMBERSHIP_TAMAR_ID = '88888888-8888-4888-8888-888888888888';

interface VolunteerRow {
  membershipId: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  role: 'volunteer';
  status: 'pending' | 'active' | 'paused' | 'removed';
  createdAt: string;
  approvedAt: string | null;
  homeArea: string | null;
  coordinatorNotes: string | null;
  dayResponseStatus: 'confirmed' | 'declined' | 'no_response' | null;
  cancelReason: string | null;
}

test.describe('Coordinator volunteers', () => {
  test('coordinator searches, filters, and edits a Holon volunteer profile', async ({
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
        body: JSON.stringify({
          days: [
            {
              id: DAY_ID,
              cityId: CITY_A_ID,
              date: '2026-11-15',
              startTime: '09:00:00',
              endTime: '14:00:00',
              notesForVolunteers: 'Bring a folding cart',
              addOns: [],
              status: 'published',
              publishedAt: '2026-10-28T09:00:00.000Z',
              closedAt: null,
              myParticipation: null,
            },
          ],
        }),
      });
    });

    const volunteers: VolunteerRow[] = [
      {
        membershipId: MEMBERSHIP_YONATAN_ID,
        userId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        firstName: 'Yonatan',
        lastName: 'Bar',
        email: 'yonatan.bar@example.com',
        phone: '+972502222222',
        role: 'volunteer',
        status: 'active',
        createdAt: '2026-10-01T09:00:00.000Z',
        approvedAt: '2026-10-01T09:00:00.000Z',
        homeArea: 'North',
        coordinatorNotes: 'Prefers morning pickups',
        dayResponseStatus: null,
        cancelReason: null,
      },
      {
        membershipId: MEMBERSHIP_DANA_ID,
        userId: '99999999-9999-4999-8999-999999999999',
        firstName: 'Dana',
        lastName: 'Levi',
        email: 'dana.levi@example.com',
        phone: '+972505555555',
        role: 'volunteer',
        status: 'active',
        createdAt: '2026-10-02T09:00:00.000Z',
        approvedAt: '2026-10-02T09:00:00.000Z',
        homeArea: 'South',
        coordinatorNotes: null,
        dayResponseStatus: null,
        cancelReason: null,
      },
      {
        membershipId: MEMBERSHIP_TAMAR_ID,
        userId: '12121212-1212-4121-8121-121212121212',
        firstName: 'Tamar',
        lastName: 'Shalev',
        email: 'tamar.shalev@example.com',
        phone: '+972506666666',
        role: 'volunteer',
        status: 'pending',
        createdAt: '2026-10-28T09:00:00.000Z',
        approvedAt: null,
        homeArea: null,
        coordinatorNotes: null,
        dayResponseStatus: null,
        cancelReason: null,
      },
    ];

    await page.route(
      (url) => /\/api\/cities\/[^/]+\/volunteers(?:\/|$|\?)/.test(url.pathname),
      async (route) => {
        const request = route.request();
        const method = request.method();
        const requestUrl = new URL(request.url());
        const path = requestUrl.pathname;

        const membershipMatch = path.match(
          /\/volunteers\/([^/]+)(?:\/(pause|reactivate|remove))?$/
        );
        if (membershipMatch !== null) {
          const membershipId = membershipMatch[1] ?? '';
          const action = membershipMatch[2];
          const index = volunteers.findIndex(
            (row) => row.membershipId === membershipId
          );
          if (index < 0) {
            await route.fulfill({ status: 404 });
            return;
          }
          const current = volunteers[index];
          if (current === undefined) {
            await route.fulfill({ status: 404 });
            return;
          }

          if (method === 'PATCH') {
            const body = request.postDataJSON() as {
              homeArea?: string | null;
              coordinatorNotes?: string | null;
            };
            const updated: VolunteerRow = {
              ...current,
              homeArea:
                body.homeArea === undefined ? current.homeArea : body.homeArea,
              coordinatorNotes:
                body.coordinatorNotes === undefined
                  ? current.coordinatorNotes
                  : body.coordinatorNotes,
            };
            volunteers[index] = updated;
            await route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify(updated),
            });
            return;
          }

          if (method === 'POST' && action === 'pause') {
            const updated: VolunteerRow = { ...current, status: 'paused' };
            volunteers[index] = updated;
            await route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify(updated),
            });
            return;
          }

          await route.fulfill({ status: 405 });
          return;
        }

        if (method !== 'GET') {
          await route.fallback();
          return;
        }

        const status = requestUrl.searchParams.get('status');
        const search = requestUrl.searchParams.get('search') ?? '';
        const dayId = requestUrl.searchParams.get('dayId');
        const dayResponse = requestUrl.searchParams.get('dayResponse');

        const rows = volunteers
          .map((row) => {
            if (dayId !== DAY_ID) {
              return {
                ...row,
                dayResponseStatus: null,
                cancelReason: null,
              };
            }
            if (row.membershipId === MEMBERSHIP_YONATAN_ID) {
              return {
                ...row,
                dayResponseStatus: 'confirmed' as const,
                cancelReason: null,
              };
            }
            if (row.membershipId === MEMBERSHIP_DANA_ID) {
              return {
                ...row,
                dayResponseStatus: 'declined' as const,
                cancelReason: 'Out of town',
              };
            }
            return {
              ...row,
              dayResponseStatus: 'no_response' as const,
              cancelReason: null,
            };
          })
          .filter((row) => {
            if (status !== null && row.status !== status) {
              return false;
            }
            if (
              search.length > 0 &&
              !`${row.firstName} ${row.lastName}`.includes(search)
            ) {
              return false;
            }
            if (dayResponse !== null && row.dayResponseStatus !== dayResponse) {
              return false;
            }
            return true;
          });

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ volunteers: rows }),
        });
      }
    );

    await page.goto(`/cities/${CITY_A_ID}/volunteers`);

    await expect(page.getByTestId('coordinator-volunteers-page')).toBeVisible();
    await expect(
      page.getByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
    ).toBeVisible();
    await expect(
      page.getByTestId(`volunteer-row-${MEMBERSHIP_DANA_ID}`)
    ).toBeVisible();

    await page.getByTestId('volunteer-search').fill('Yonatan');
    await expect(
      page.getByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
    ).toBeVisible();
    await expect(
      page.getByTestId(`volunteer-row-${MEMBERSHIP_DANA_ID}`)
    ).toHaveCount(0);

    await page.getByTestId('volunteer-search').fill('');
    await page.getByTestId('volunteer-status-filter').selectOption('pending');
    await expect(
      page.getByTestId(`volunteer-row-${MEMBERSHIP_TAMAR_ID}`)
    ).toBeVisible();
    await expect(
      page.getByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
    ).toHaveCount(0);

    await page.getByTestId('volunteer-filters-clear').click();
    await page.getByTestId('volunteer-day-filter').selectOption(DAY_ID);
    await page
      .getByTestId('volunteer-day-response-filter')
      .selectOption('declined');
    await expect(
      page.getByTestId(`volunteer-row-${MEMBERSHIP_DANA_ID}`)
    ).toBeVisible();
    await expect(
      page.getByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
    ).toHaveCount(0);

    await page.getByTestId('volunteer-filters-clear').click();
    await page.getByTestId(`manage-volunteer-${MEMBERSHIP_YONATAN_ID}`).click();
    await expect(page.getByTestId('volunteer-profile-drawer')).toBeVisible();
    await expect(page.getByTestId('volunteer-home-area')).toHaveValue('North');
    await page.getByTestId('volunteer-home-area').fill('Neve Erez');
    await page.getByTestId('save-volunteer-profile').click();
    await expect(
      page.getByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
    ).toContainText('Neve Erez');
  });
});
