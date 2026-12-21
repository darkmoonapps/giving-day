import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearAccessToken } from '../auth/access-token';
import { i18n } from '../i18n';
import { mockEmptyResponse } from '../test/auth-fixtures';
import { CITY_A_ID, volunteerUser } from '../test/distribution-day-fixtures';
import { renderApp } from '../test/render';
import {
  MEMBERSHIP_DANA_ID,
  MEMBERSHIP_TAMAR_ID,
  MEMBERSHIP_YONATAN_ID,
  createVolunteerListFetchMock,
  volunteerDana,
  volunteerYonatan,
} from '../test/volunteer-list-fixtures';

describe('CoordinatorVolunteersPage', () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    clearAccessToken();
    await i18n.changeLanguage('he');
  });

  it('lists Holon volunteers and filters by search and membership status', async () => {
    const fetchMock = vi.fn(createVolunteerListFetchMock());
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup({ delay: null });

    renderApp(`/cities/${CITY_A_ID}/volunteers`);

    expect(
      await screen.findByTestId('coordinator-volunteers-page')
    ).toBeInTheDocument();
    expect(
      await screen.findByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
    ).toBeInTheDocument();
    expect(
      screen.getByTestId(`volunteer-row-${MEMBERSHIP_DANA_ID}`)
    ).toBeInTheDocument();
    expect(
      screen.getByTestId(`volunteer-row-${MEMBERSHIP_TAMAR_ID}`)
    ).toBeInTheDocument();

    await user.clear(screen.getByTestId('volunteer-search'));
    await user.type(screen.getByTestId('volunteer-search'), 'Yonatan');

    await waitFor(() => {
      expect(
        screen.getByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId(`volunteer-row-${MEMBERSHIP_DANA_ID}`)
      ).not.toBeInTheDocument();
      expect(
        fetchMock.mock.calls.some((call) =>
          String(call[0]).includes('search=Yonatan')
        )
      ).toBe(true);
    });

    const volunteerSearchUrls = fetchMock.mock.calls
      .map((call) => String(call[0]))
      .filter((url) => url.includes('/volunteers') && url.includes('search='));
    const searchValues = volunteerSearchUrls.map((url) => {
      const query = url.includes('?') ? url.slice(url.indexOf('?') + 1) : '';
      return new URLSearchParams(query).get('search');
    });
    expect(searchValues).toEqual(['Yonatan']);
    expect(searchValues).not.toContain('Y');
    expect(searchValues).not.toContain('Yo');

    await user.clear(screen.getByTestId('volunteer-search'));
    await user.selectOptions(
      screen.getByTestId('volunteer-status-filter'),
      'pending'
    );

    await waitFor(() => {
      expect(
        screen.getByTestId(`volunteer-row-${MEMBERSHIP_TAMAR_ID}`)
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
      ).not.toBeInTheDocument();
    });
  }, 15_000);

  it('filters by confirmed or declined day response', async () => {
    const fetchMock = vi.fn(createVolunteerListFetchMock());
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/volunteers`);
    await screen.findByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`);

    await user.selectOptions(
      screen.getByTestId('volunteer-day-filter'),
      '33333333-3333-4333-8333-333333333333'
    );

    await waitFor(() => {
      const yonatan = screen.getByTestId(
        `volunteer-row-${MEMBERSHIP_YONATAN_ID}`
      );
      expect(within(yonatan).getByText('אישר')).toBeInTheDocument();
      const dana = screen.getByTestId(`volunteer-row-${MEMBERSHIP_DANA_ID}`);
      expect(within(dana).getByText('סירוב')).toBeInTheDocument();
      expect(within(dana).getByText('Out of town')).toBeInTheDocument();
    });

    await user.selectOptions(
      screen.getByTestId('volunteer-day-response-filter'),
      'declined'
    );

    await waitFor(() => {
      expect(
        screen.getByTestId(`volunteer-row-${MEMBERSHIP_DANA_ID}`)
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
      ).not.toBeInTheDocument();
    });
  }, 15_000);

  it('blocks volunteers from opening the page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createVolunteerListFetchMock({
          user: volunteerUser(),
          volunteers: [volunteerYonatan, volunteerDana],
        })
      )
    );

    renderApp(`/cities/${CITY_A_ID}/volunteers`);

    expect(
      await screen.findByTestId('coordinator-volunteers-page')
    ).toBeInTheDocument();
    expect(await screen.findByText(/לא הצלחנו לטעון/)).toBeInTheDocument();
    expect(
      screen.queryByTestId('coordinator-volunteers-table')
    ).not.toBeInTheDocument();
  });

  it('returns to home from the back action', async () => {
    vi.stubGlobal('fetch', vi.fn(createVolunteerListFetchMock()));
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/volunteers`);
    await screen.findByTestId('coordinator-volunteers-page');
    await user.click(screen.getByRole('button', { name: /חזרה|back/i }));

    expect(await screen.findByTestId('home-page')).toBeInTheDocument();
  });

  it('edits home area and pauses a volunteer from the profile drawer', async () => {
    const fetchMock = vi.fn(createVolunteerListFetchMock());
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/volunteers`);
    await screen.findByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`);

    await user.click(
      screen.getByTestId(`manage-volunteer-${MEMBERSHIP_YONATAN_ID}`)
    );

    expect(
      await screen.findByTestId('volunteer-profile-drawer')
    ).toBeInTheDocument();
    expect(screen.getByTestId('volunteer-home-area')).toHaveValue('North');
    expect(screen.getByTestId('volunteer-coordinator-notes')).toHaveValue(
      'Prefers morning pickups'
    );

    await user.clear(screen.getByTestId('volunteer-home-area'));
    await user.type(screen.getByTestId('volunteer-home-area'), 'Neve Erez');
    await user.click(screen.getByTestId('save-volunteer-profile'));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          (call) =>
            String(call[0]).includes(`/volunteers/${MEMBERSHIP_YONATAN_ID}`) &&
            (call[1]?.method ?? 'GET').toUpperCase() === 'PATCH'
        )
      ).toBe(true);
    });

    await waitFor(() => {
      const yonatan = screen.getByTestId(
        `volunteer-row-${MEMBERSHIP_YONATAN_ID}`
      );
      expect(within(yonatan).getByText('Neve Erez')).toBeInTheDocument();
    });

    await user.click(
      screen.getByTestId(`pause-volunteer-${MEMBERSHIP_YONATAN_ID}`)
    );
    await user.click(
      screen.getByTestId(`confirm-pause-volunteer-${MEMBERSHIP_YONATAN_ID}`)
    );

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some((call) =>
          String(call[0]).includes(`/volunteers/${MEMBERSHIP_YONATAN_ID}/pause`)
        )
      ).toBe(true);
    });

    await waitFor(() => {
      const yonatan = screen.getByTestId(
        `volunteer-row-${MEMBERSHIP_YONATAN_ID}`
      );
      expect(within(yonatan).getByText('מושהה')).toBeInTheDocument();
    });
  }, 15_000);

  it('saves the volunteer profile when the form is submitted with Enter', async () => {
    const fetchMock = vi.fn(createVolunteerListFetchMock());
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/volunteers`);
    await screen.findByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`);

    await user.click(
      screen.getByTestId(`manage-volunteer-${MEMBERSHIP_YONATAN_ID}`)
    );
    expect(
      await screen.findByTestId('volunteer-profile-drawer')
    ).toBeInTheDocument();

    const homeArea = screen.getByTestId('volunteer-home-area');
    await user.clear(homeArea);
    await user.type(homeArea, 'Ramat Efal{Enter}');

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          (call) =>
            String(call[0]).includes(`/volunteers/${MEMBERSHIP_YONATAN_ID}`) &&
            (call[1]?.method ?? 'GET').toUpperCase() === 'PATCH'
        )
      ).toBe(true);
    });

    expect(screen.getByTestId('volunteer-profile-drawer')).toBeInTheDocument();
    expect(
      screen.getByTestId('coordinator-volunteers-page')
    ).toBeInTheDocument();

    await waitFor(() => {
      const yonatan = screen.getByTestId(
        `volunteer-row-${MEMBERSHIP_YONATAN_ID}`
      );
      expect(within(yonatan).getByText('Ramat Efal')).toBeInTheDocument();
    });
  }, 15_000);

  it('keeps the drawer in sync after pausing a volunteer filtered as active', async () => {
    const fetchMock = vi.fn(createVolunteerListFetchMock());
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/volunteers`);
    await screen.findByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`);

    await user.selectOptions(
      screen.getByTestId('volunteer-status-filter'),
      'active'
    );

    await waitFor(() => {
      expect(
        screen.getByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId(`volunteer-row-${MEMBERSHIP_TAMAR_ID}`)
      ).not.toBeInTheDocument();
    });

    await user.click(
      screen.getByTestId(`manage-volunteer-${MEMBERSHIP_YONATAN_ID}`)
    );
    const drawer = await screen.findByTestId('volunteer-profile-drawer');
    expect(within(drawer).getByText('פעיל')).toBeInTheDocument();

    await user.click(
      screen.getByTestId(`pause-volunteer-${MEMBERSHIP_YONATAN_ID}`)
    );
    await user.click(
      screen.getByTestId(`confirm-pause-volunteer-${MEMBERSHIP_YONATAN_ID}`)
    );

    await waitFor(() => {
      expect(
        screen.queryByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`)
      ).not.toBeInTheDocument();
    });

    expect(screen.getByTestId('volunteer-profile-drawer')).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(screen.getByTestId('volunteer-profile-drawer')).getByText(
          'מושהה'
        )
      ).toBeInTheDocument();
      expect(
        screen.getByTestId(`reactivate-volunteer-${MEMBERSHIP_YONATAN_ID}`)
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId(`pause-volunteer-${MEMBERSHIP_YONATAN_ID}`)
      ).not.toBeInTheDocument();
    });
  }, 15_000);

  it('clears mutation errors when switching to another volunteer', async () => {
    const baseFetch = createVolunteerListFetchMock();
    const fetchMock = vi.fn(
      async (
        input: RequestInfo | URL,
        init?: RequestInit
      ): Promise<Response> => {
        const url = String(input);
        if (url.includes(`/volunteers/${MEMBERSHIP_YONATAN_ID}/pause`)) {
          return mockEmptyResponse(500);
        }
        return baseFetch(input, init);
      }
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderApp(`/cities/${CITY_A_ID}/volunteers`);
    await screen.findByTestId(`volunteer-row-${MEMBERSHIP_YONATAN_ID}`);

    await user.click(
      screen.getByTestId(`manage-volunteer-${MEMBERSHIP_YONATAN_ID}`)
    );
    await screen.findByTestId('volunteer-profile-drawer');

    await user.click(
      screen.getByTestId(`pause-volunteer-${MEMBERSHIP_YONATAN_ID}`)
    );
    await user.click(
      screen.getByTestId(`confirm-pause-volunteer-${MEMBERSHIP_YONATAN_ID}`)
    );

    expect(
      await screen.findByTestId('pause-volunteer-error')
    ).toBeInTheDocument();

    await user.click(
      screen.getByTestId(`manage-volunteer-${MEMBERSHIP_DANA_ID}`)
    );

    await waitFor(() => {
      expect(screen.getByTestId('volunteer-profile-name')).toHaveTextContent(
        'Dana Levi'
      );
      expect(
        screen.queryByTestId('pause-volunteer-error')
      ).not.toBeInTheDocument();
    });
  }, 15_000);
});
