import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearAccessToken } from '../auth/access-token';
import { i18n } from '../i18n';
import {
  CITY_A_ID,
  DAY_ID,
  coordinatorDeliveryNotDelivered,
  coordinatorDeliveryRivkah,
  coordinatorDeliveryUnassigned,
  coordinatorUser,
  createDayFetchMock,
  holonDayDashboard,
  openDay,
  volunteerUser,
} from '../test/distribution-day-fixtures';
import { renderApp } from '../test/render';

const HOLON_RESPONSES = [
  {
    volunteerId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    firstName: 'Yonatan',
    lastName: 'Bar',
    responseStatus: 'confirmed' as const,
    cancelReason: null,
    respondedAt: '2026-10-29T10:00:00.000Z',
  },
  {
    volunteerId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    firstName: 'Maya',
    lastName: 'Cohen',
    responseStatus: 'declined' as const,
    cancelReason: 'Family event in Holon',
    respondedAt: '2026-10-29T11:00:00.000Z',
  },
  {
    volunteerId: '99999999-9999-4999-8999-999999999999',
    firstName: 'Dana',
    lastName: 'Levi',
    responseStatus: 'no_response' as const,
    cancelReason: null,
    respondedAt: null,
  },
];

describe('CoordinatorDayDashboardPage', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createDayFetchMock({
          refresh: 'ok',
          user: coordinatorUser(),
          dashboard: {
            ...holonDayDashboard,
            deliveries: {
              ...holonDayDashboard.deliveries,
              picked: 1,
              delivered: 2,
              notDelivered: 1,
            },
          },
          responses: HOLON_RESPONSES,
          coordinatorDeliveries: [
            coordinatorDeliveryUnassigned,
            coordinatorDeliveryNotDelivered,
          ],
        })
      )
    );
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    clearAccessToken();
    await i18n.changeLanguage('he');
  });

  it('shows overview counts, decline reasons, and links into existing lists', async () => {
    const user = userEvent.setup();
    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    expect(
      await screen.findByTestId('dashboard-stat-volunteers')
    ).toHaveTextContent('3');
    expect(screen.getByTestId('dashboard-stat-confirmed')).toHaveTextContent(
      '1'
    );
    expect(screen.getByTestId('dashboard-stat-pending')).toHaveTextContent('1');
    expect(screen.getByTestId('dashboard-stat-declined')).toHaveTextContent(
      '1'
    );
    expect(screen.getByTestId('dashboard-stat-unassigned')).toHaveTextContent(
      '1'
    );
    expect(screen.getByTestId('dashboard-stat-picked')).toHaveTextContent('1');
    expect(screen.getByTestId('dashboard-stat-delivered')).toHaveTextContent(
      '2'
    );
    expect(
      screen.getByTestId('dashboard-stat-not-delivered')
    ).toHaveTextContent('1');
    expect(
      screen.getByTestId('dashboard-delivery-progress')
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('dashboard-progress-picked-count')
    ).toHaveTextContent('4 מתוך 6');
    expect(
      screen.getByTestId('dashboard-progress-finalized-count')
    ).toHaveTextContent('3 מתוך 6');
    expect(
      screen.getByRole('progressbar', {
        name: 'התקדמות איסוף: 4 מתוך 6 חבילות נאספו',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', {
        name: 'התקדמות מסירה: 3 מתוך 6 חבילות קיבלו סטטוס סופי',
      })
    ).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-progress-picked')).toBeInTheDocument();
    expect(
      screen.getByTestId('dashboard-progress-finalized')
    ).toBeInTheDocument();
    expect(
      screen.getByTestId(
        `not-delivered-row-${coordinatorDeliveryNotDelivered.id}`
      )
    ).toBeInTheDocument();
    expect(
      screen.getByTestId(
        `not-delivered-reason-${coordinatorDeliveryNotDelivered.id}`
      )
    ).toHaveTextContent('לא בבית');
    expect(
      screen.getByTestId(
        `not-delivered-note-${coordinatorDeliveryNotDelivered.id}`
      )
    ).toHaveTextContent('Elder was not home in Holon');
    expect(screen.getAllByText('Yonatan Bar').length).toBeGreaterThan(0);
    expect(screen.getByText('Dana Levi')).toBeInTheDocument();
    expect(screen.getByText('Maya Cohen')).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-cancel-reason')).toHaveTextContent(
      'Family event in Holon'
    );
    expect(screen.getByText('Yosef Abraham')).toBeInTheDocument();
    expect(
      screen.getByTestId(
        `not-delivered-elder-${coordinatorDeliveryNotDelivered.elder.id}`
      )
    ).toHaveTextContent('Rivkah Levi');
    expect(
      await screen.findByTestId('dashboard-live-status')
    ).toBeInTheDocument();
    expect(await screen.findByTestId('day-details-form')).toBeInTheDocument();
    expect(screen.getByTestId('day-details-internal-notes')).toHaveValue(
      'Need extra rice bags'
    );
    expect(screen.getByTestId('day-details-add-ons')).toHaveValue(
      'holiday honey'
    );
    expect(
      screen.queryByTestId('coordinator-day-meta')
    ).not.toBeInTheDocument();

    await user.click(screen.getByTestId('dashboard-needs-volunteer-link'));
    expect(
      await screen.findByTestId('coordinator-deliveries-page')
    ).toBeInTheDocument();
  });

  it('prefills empty internal notes and add-ons on the edit form', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createDayFetchMock({
          refresh: 'ok',
          user: coordinatorUser(),
          dashboard: holonDayDashboard,
          responses: HOLON_RESPONSES,
          day: {
            ...openDay,
            internalNotes: null,
            addOns: [],
          },
        })
      )
    );

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    expect(
      await screen.findByTestId('coordinator-dashboard-page')
    ).toBeInTheDocument();
    expect(await screen.findByTestId('day-details-form')).toBeInTheDocument();
    expect(screen.getByTestId('day-details-internal-notes')).toHaveValue('');
    expect(screen.getByTestId('day-details-add-ons')).toHaveValue('');
    expect(
      screen.queryByTestId('coordinator-day-meta')
    ).not.toBeInTheDocument();
  });

  it('shows an empty state for not-delivered notes when none exist', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createDayFetchMock({
          refresh: 'ok',
          user: coordinatorUser(),
          dashboard: holonDayDashboard,
          responses: HOLON_RESPONSES,
          coordinatorDeliveries: [
            coordinatorDeliveryUnassigned,
            coordinatorDeliveryRivkah,
          ],
        })
      )
    );

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    expect(
      await screen.findByTestId('dashboard-not-delivered-empty')
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('dashboard-not-delivered-open-deliveries')
    ).toHaveAttribute('href', `/cities/${CITY_A_ID}/days/${DAY_ID}/deliveries`);
  });

  it('links from the day dashboard to one-time matches', async () => {
    const user = userEvent.setup();
    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    await user.click(
      await screen.findByTestId('dashboard-view-one-time-matches')
    );
    expect(
      await screen.findByTestId('coordinator-one-time-matches-page')
    ).toBeInTheDocument();
  });

  it('links from the day dashboard to day detail and elder coverage', async () => {
    const user = userEvent.setup();
    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    await user.click(await screen.findByTestId('dashboard-view-day-detail'));
    expect(
      await screen.findByTestId('day-detail-participants-table')
    ).toBeInTheDocument();
    expect(
      await screen.findByTestId('day-detail-coverage-table')
    ).toBeInTheDocument();
  });

  it('opens volunteer and elder details from the dashboard lists', async () => {
    const user = userEvent.setup();
    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    await user.click(
      await screen.findByTestId(
        'volunteer-link-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
      )
    );
    expect(
      await screen.findByTestId('coordinator-responses-page')
    ).toBeInTheDocument();
  });

  it('hides the dashboard from a volunteer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createDayFetchMock({
          refresh: 'ok',
          user: volunteerUser(),
        })
      )
    );

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    expect(
      await screen.findByTestId('dashboard-no-access')
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId('dashboard-stat-volunteers')
    ).not.toBeInTheDocument();
  });

  it('lets a coordinator update Holon day hours, notes, and add-ons', async () => {
    const fetchMock = vi.fn(
      createDayFetchMock({
        refresh: 'ok',
        user: coordinatorUser(),
        dashboard: {
          ...holonDayDashboard,
          deliveries: {
            ...holonDayDashboard.deliveries,
            picked: 1,
            delivered: 2,
            notDelivered: 1,
          },
        },
        responses: HOLON_RESPONSES,
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    expect(await screen.findByTestId('day-details-form')).toBeInTheDocument();
    expect(screen.getByTestId('day-details-start-time')).toHaveValue('09:00');
    expect(screen.getByTestId('day-details-notes')).toHaveValue(
      'Bring a folding cart'
    );
    expect(screen.getByTestId('day-details-internal-notes')).toHaveValue(
      'Need extra rice bags'
    );
    expect(screen.getByTestId('day-details-add-ons')).toHaveValue(
      'holiday honey'
    );

    fireEvent.change(screen.getByTestId('day-details-start-time'), {
      target: { value: '08:00' },
    });
    fireEvent.change(screen.getByTestId('day-details-end-time'), {
      target: { value: '13:00' },
    });
    fireEvent.change(screen.getByTestId('day-details-notes'), {
      target: { value: 'Pick up an additional blanket/package' },
    });
    fireEvent.change(screen.getByTestId('day-details-internal-notes'), {
      target: { value: 'Order more water bottles' },
    });
    fireEvent.change(screen.getByTestId('day-details-add-ons'), {
      target: { value: 'holiday honey, extra oil' },
    });
    await user.click(screen.getByTestId('save-day-details'));

    await waitFor(() => {
      expect(screen.getByTestId('day-details-success')).toBeInTheDocument();
    });

    const updateCall = fetchMock.mock.calls.find(
      (call) =>
        String(call[0]).includes(
          `/api/cities/${CITY_A_ID}/distribution-days/${DAY_ID}`
        ) &&
        call[1]?.method === 'PATCH' &&
        !String(call[0]).includes('/deliveries')
    );
    expect(updateCall).toBeDefined();
    expect(JSON.parse(String(updateCall?.[1]?.body))).toEqual({
      startTime: '08:00',
      endTime: '13:00',
      notesForVolunteers: 'Pick up an additional blanket/package',
      internalNotes: 'Order more water bottles',
      addOns: ['holiday honey', 'extra oil'],
    });
    expect(screen.getByText('08:00 – 13:00')).toBeInTheDocument();
  });

  it('shows a save error when updating day details fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createDayFetchMock({
          refresh: 'ok',
          user: coordinatorUser(),
          updateDay: 'error',
        })
      )
    );
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);
    await screen.findByTestId('day-details-form');
    await user.click(screen.getByTestId('save-day-details'));

    expect(
      await screen.findByTestId('day-details-save-error')
    ).toBeInTheDocument();
    expect(screen.queryByTestId('day-details-success')).not.toBeInTheDocument();
  });

  it('switches dashboard copy between Hebrew RTL and English LTR', async () => {
    const user = userEvent.setup();
    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    expect(
      await screen.findByTestId('dashboard-stat-volunteers')
    ).toBeInTheDocument();
    expect(screen.getByText('לוח בקרה ליום החלוקה')).toBeInTheDocument();
    expect(screen.getByText('התקדמות איסוף ומסירה')).toBeInTheDocument();
    expect(screen.getByText('הערות אי-מסירה')).toBeInTheDocument();
    expect(screen.getByLabelText('הערות פנימיות')).toBeInTheDocument();
    expect(screen.getByLabelText('תוספות')).toBeInTheDocument();
    expect(
      screen.getByTestId(
        `not-delivered-reason-${coordinatorDeliveryNotDelivered.id}`
      )
    ).toHaveTextContent('לא בבית');
    expect(document.documentElement.dir).toBe('rtl');

    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(
      await screen.findByText('Distribution day dashboard')
    ).toBeInTheDocument();
    expect(screen.getByText('Day hours and notes')).toBeInTheDocument();
    expect(
      screen.getByText('Pickup and delivery progress')
    ).toBeInTheDocument();
    expect(screen.getByText('Not-delivered notes')).toBeInTheDocument();
    expect(screen.getByLabelText('Internal notes')).toBeInTheDocument();
    expect(screen.getByLabelText('Add-ons')).toBeInTheDocument();
    expect(
      screen.getByTestId('dashboard-progress-picked-count')
    ).toHaveTextContent('4 of 6');
    expect(
      screen.getByTestId('dashboard-progress-finalized-count')
    ).toHaveTextContent('3 of 6');
    expect(
      screen.getByTestId(
        `not-delivered-reason-${coordinatorDeliveryNotDelivered.id}`
      )
    ).toHaveTextContent('Not home');
    expect(
      screen.getByTestId(
        `not-delivered-note-${coordinatorDeliveryNotDelivered.id}`
      )
    ).toHaveTextContent('Elder was not home in Holon');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
  });

  it('lets a coordinator close a published Holon day after confirmation', async () => {
    const fetchMock = vi.fn(
      createDayFetchMock({
        refresh: 'ok',
        user: coordinatorUser(),
        dashboard: holonDayDashboard,
        responses: HOLON_RESPONSES,
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    expect(await screen.findByTestId('close-day-button')).toBeInTheDocument();
    expect(screen.queryByTestId('day-closed-badge')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('close-day-button'));
    expect(
      await screen.findByTestId('close-day-confirm-modal')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'סגירת היום מסיימת אותו ומונעת עריכות נוספות של שעות, הערות, שיבוצים ועדכוני משלוחים.'
      )
    ).toBeInTheDocument();

    await user.click(screen.getByTestId('close-day-confirm'));

    expect(await screen.findByTestId('day-closed-badge')).toBeInTheDocument();
    expect(screen.getByTestId('day-closed-at')).toBeInTheDocument();
    expect(screen.queryByTestId('close-day-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('day-details-closed')).toBeInTheDocument();

    const closeCall = fetchMock.mock.calls.find(
      (call) =>
        String(call[0]).includes(
          `/api/cities/${CITY_A_ID}/distribution-days/${DAY_ID}/close`
        ) && call[1]?.method === 'POST'
    );
    expect(closeCall).toBeDefined();
  });

  it('shows closed badge and hides the close button for a closed day', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createDayFetchMock({
          refresh: 'ok',
          user: coordinatorUser(),
          day: {
            ...openDay,
            status: 'closed',
            closedAt: '2026-11-15T14:05:00.000Z',
          },
          dashboard: {
            ...holonDayDashboard,
            status: 'closed',
          },
          responses: HOLON_RESPONSES,
        })
      )
    );

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);

    expect(await screen.findByTestId('day-closed-badge')).toBeInTheDocument();
    expect(screen.getByTestId('day-closed-at')).toBeInTheDocument();
    expect(screen.queryByTestId('close-day-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('day-details-closed')).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-internal-notes')).toHaveTextContent(
      'Need extra rice bags'
    );
    expect(screen.getByTestId('dashboard-add-ons')).toHaveTextContent(
      'holiday honey'
    );
  });

  it('shows already_closed feedback when closing fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createDayFetchMock({
          refresh: 'ok',
          user: coordinatorUser(),
          closeDay: 'already_closed',
        })
      )
    );
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);
    await user.click(await screen.findByTestId('close-day-button'));
    await user.click(await screen.findByTestId('close-day-confirm'));

    expect(
      await screen.findByTestId('close-day-confirm-error')
    ).toHaveTextContent('יום החלוקה הזה כבר סגור.');
  });

  it('shows cannot_close feedback when closing fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createDayFetchMock({
          refresh: 'ok',
          user: coordinatorUser(),
          closeDay: 'cannot_close',
        })
      )
    );
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);
    await user.click(await screen.findByTestId('close-day-button'));
    await user.click(await screen.findByTestId('close-day-confirm'));

    expect(
      await screen.findByTestId('close-day-confirm-error')
    ).toHaveTextContent('אי אפשר לסגור את יום החלוקה במצב הנוכחי שלו.');
  });

  it('cancels the close confirmation without calling the API', async () => {
    const fetchMock = vi.fn(
      createDayFetchMock({
        refresh: 'ok',
        user: coordinatorUser(),
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/dashboard`);
    await user.click(await screen.findByTestId('close-day-button'));
    expect(
      await screen.findByRole('dialog', { name: 'לסגור את יום החלוקה?' })
    ).toBeInTheDocument();
    await user.click(screen.getByTestId('close-day-cancel'));

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'לסגור את יום החלוקה?' })
      ).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('close-day-button')).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        (call) =>
          String(call[0]).includes('/close') && call[1]?.method === 'POST'
      )
    ).toBe(false);
  });
});
