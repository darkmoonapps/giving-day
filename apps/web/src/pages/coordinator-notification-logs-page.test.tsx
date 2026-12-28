import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearAccessToken } from '../auth/access-token';
import { i18n } from '../i18n';
import {
  CITY_A_ID,
  DAY_ID,
  volunteerUser,
} from '../test/distribution-day-fixtures';
import {
  NOTIFICATION_LOG_NEWER_ID,
  NOTIFICATION_LOG_OLDER_ID,
  createNotificationLogFetchMock,
  holonNotificationLogsPage1,
} from '../test/notification-log-fixtures';
import { renderApp } from '../test/render';

describe('CoordinatorNotificationLogsPage', () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    clearAccessToken();
    await i18n.changeLanguage('he');
  });

  it('shows Holon notification entries newest first', async () => {
    vi.stubGlobal('fetch', vi.fn(createNotificationLogFetchMock()));

    renderApp(`/cities/${CITY_A_ID}/notification-logs`);

    expect(
      await screen.findByTestId('coordinator-notification-logs-page')
    ).toBeInTheDocument();
    expect(
      await screen.findByTestId('notification-log-table')
    ).toBeInTheDocument();
    expect(
      screen.getByTestId(`notification-log-row-${NOTIFICATION_LOG_NEWER_ID}`)
    ).toBeInTheDocument();
    expect(
      screen.getByTestId(
        `notification-log-recipient-${NOTIFICATION_LOG_NEWER_ID}`
      )
    ).toHaveTextContent('Yonatan Bar');
    expect(
      screen.getByTestId(
        `notification-log-template-${NOTIFICATION_LOG_NEWER_ID}`
      )
    ).toHaveTextContent('תזכורת לאישור');
    expect(
      screen.getByTestId(`notification-log-status-${NOTIFICATION_LOG_NEWER_ID}`)
    ).toHaveTextContent('נשלח');
    expect(
      screen.getByTestId(`notification-log-day-${NOTIFICATION_LOG_NEWER_ID}`)
    ).toHaveTextContent(DAY_ID);
    expect(
      screen.getByTestId(`notification-log-day-${NOTIFICATION_LOG_OLDER_ID}`)
    ).toHaveTextContent('—');
    expect(
      screen.getByTestId('notification-log-page-label')
    ).toBeInTheDocument();
  });

  it('applies server-side template and status filters', async () => {
    const requestedUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createNotificationLogFetchMock({
          onListNotificationLogs: (url) => {
            requestedUrls.push(url);
          },
        })
      )
    );
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/notification-logs`);

    expect(
      await screen.findByTestId('notification-log-table')
    ).toBeInTheDocument();

    await user.selectOptions(
      screen.getByTestId('filter-notification-template'),
      'confirm_reminder'
    );
    await waitFor(() => {
      expect(
        requestedUrls.some((url) =>
          url.includes('templateKey=confirm_reminder')
        )
      ).toBe(true);
    });

    await user.selectOptions(
      screen.getByTestId('filter-notification-status'),
      'sent'
    );
    await waitFor(() => {
      expect(
        requestedUrls.some(
          (url) =>
            url.includes('templateKey=confirm_reminder') &&
            url.includes('status=sent')
        )
      ).toBe(true);
    });

    await user.click(screen.getByTestId('clear-notification-log-filters'));
    await waitFor(() => {
      const latest = requestedUrls.at(-1) ?? '';
      expect(latest.includes('templateKey=')).toBe(false);
      expect(latest.includes('status=')).toBe(false);
    });
  });

  it('shows an empty state when there are no entries', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createNotificationLogFetchMock({
          notificationLogs: {
            entries: [],
            page: 1,
            pageSize: 20,
            total: 0,
          },
        })
      )
    );

    renderApp(`/cities/${CITY_A_ID}/notification-logs`);

    expect(
      await screen.findByTestId('notification-log-empty')
    ).toBeInTheDocument();
  });

  it('shows a load error when the API fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createNotificationLogFetchMock({
          notificationLogs: 'error',
        })
      )
    );

    renderApp(`/cities/${CITY_A_ID}/notification-logs`);

    expect(
      await screen.findByText(
        'לא הצלחנו לטעון את יומן ההתראות. נסו שוב מאוחר יותר.'
      )
    ).toBeInTheDocument();
  });

  it('blocks volunteers from the notification log', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createNotificationLogFetchMock({
          user: volunteerUser(),
          notificationLogs: holonNotificationLogsPage1,
        })
      )
    );

    renderApp(`/cities/${CITY_A_ID}/notification-logs`);

    expect(
      await screen.findByTestId('notification-log-no-access')
    ).toBeInTheDocument();
  });
});
