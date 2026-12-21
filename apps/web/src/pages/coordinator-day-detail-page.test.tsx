import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearAccessToken } from '../auth/access-token';
import { i18n } from '../i18n';
import {
  CITY_A_ID,
  DAY_ID,
  coordinatorDeliveryNotDelivered,
  coordinatorDeliveryUnassigned,
  coordinatorUser,
  createDayFetchMock,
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

describe('CoordinatorDayDetailPage', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createDayFetchMock({
          refresh: 'ok',
          user: coordinatorUser(),
          responses: HOLON_RESPONSES,
          coordinatorDeliveries: [
            coordinatorDeliveryNotDelivered,
            coordinatorDeliveryUnassigned,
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

  it('shows every Holon participant and elder coverage row', async () => {
    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/detail`);

    const participants = await screen.findByTestId(
      'day-detail-participants-table'
    );
    expect(
      within(participants).getByTestId(
        'day-detail-participant-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
      )
    ).toHaveTextContent('Yonatan Bar');
    expect(
      within(participants).getByTestId(
        'day-detail-participant-ffffffff-ffff-4fff-8fff-ffffffffffff'
      )
    ).toHaveTextContent('Maya Cohen');
    expect(
      within(participants).getByTestId(
        'day-detail-participant-99999999-9999-4999-8999-999999999999'
      )
    ).toHaveTextContent('Dana Levi');
    expect(
      screen.getByTestId(
        'day-detail-cancel-reason-ffffffff-ffff-4fff-8fff-ffffffffffff'
      )
    ).toHaveTextContent('Family event in Holon');

    const rivkah = await screen.findByTestId(
      'day-detail-coverage-12121212-1212-4121-8121-121212121212'
    );
    expect(rivkah).toHaveAttribute('data-delivery-status', 'not_delivered');
    expect(rivkah).toHaveAttribute('data-confirmation', 'confirmed');
    expect(rivkah).toHaveTextContent('Rivkah Levi');
    expect(rivkah).toHaveTextContent('Yonatan Bar');

    const yosef = screen.getByTestId(
      'day-detail-coverage-13131313-1313-4131-8131-131313131313'
    );
    expect(yosef).toHaveAttribute('data-delivery-status', 'unassigned');
    expect(yosef).toHaveAttribute('data-confirmation', 'none');
    expect(yosef).toHaveTextContent('Yosef Abraham');
  });

  it('hides day detail from a volunteer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createDayFetchMock({
          refresh: 'ok',
          user: volunteerUser(),
        })
      )
    );

    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/detail`);

    expect(
      await screen.findByTestId('day-detail-no-access')
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId('day-detail-participants-table')
    ).not.toBeInTheDocument();
  });

  it('switches day detail copy between Hebrew RTL and English LTR', async () => {
    const user = userEvent.setup();
    renderApp(`/cities/${CITY_A_ID}/days/${DAY_ID}/detail`);

    expect(await screen.findByText('פירוט יום החלוקה')).toBeInTheDocument();
    expect(
      await screen.findByTestId('day-detail-coverage-table')
    ).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('rtl');

    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(
      await screen.findByText('Distribution day detail')
    ).toBeInTheDocument();
    expect(screen.getByText('Elder coverage')).toBeInTheDocument();
    expect(
      screen.getByTestId(
        'day-detail-coverage-13131313-1313-4131-8131-131313131313'
      )
    ).toHaveTextContent('Needs a volunteer');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
  });
});
