import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearAccessToken } from '../auth/access-token';
import { i18n } from '../i18n';
import { FAKE_USER_ID } from '../test/auth-fixtures';
import {
  createCitySettingsFetchMock,
  HOLON_COORDINATOR_DANA_USER_ID,
  holonCoordinatorDana,
  holonCoordinatorNoa,
} from '../test/city-settings-fixtures';
import { CITY_A_ID } from '../test/distribution-day-fixtures';
import { renderApp } from '../test/render';

describe('CityCoordinatorsSection', () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    clearAccessToken();
    await i18n.changeLanguage('he');
  });

  it('lists Holon coordinators on city settings', async () => {
    vi.stubGlobal('fetch', vi.fn(createCitySettingsFetchMock()));

    renderApp(`/cities/${CITY_A_ID}/settings`);

    expect(await screen.findByTestId('city-coordinators')).toBeInTheDocument();
    expect(
      await screen.findByTestId(`city-coordinator-row-${FAKE_USER_ID}`)
    ).toHaveTextContent('Noa Levi');
    expect(
      screen.getByTestId(
        `city-coordinator-row-${HOLON_COORDINATOR_DANA_USER_ID}`
      )
    ).toHaveTextContent('dana.mizrahi@example.test');
  });

  it('adds a Holon coordinator by email', async () => {
    const fetchMock = vi.fn(
      createCitySettingsFetchMock({
        coordinators: { coordinators: [holonCoordinatorNoa] },
        addedCoordinator: holonCoordinatorDana,
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup({ delay: null });

    renderApp(`/cities/${CITY_A_ID}/settings`);
    await screen.findByTestId('add-coordinator-form');

    await user.type(
      screen.getByTestId('add-coordinator-email'),
      'dana.mizrahi@example.test'
    );
    await user.click(screen.getByTestId('add-coordinator-submit'));

    await waitFor(() => {
      expect(
        screen.getByTestId('city-coordinators-add-success')
      ).toBeInTheDocument();
    });

    const addCall = fetchMock.mock.calls.find(
      (call) =>
        String(call[0]).includes(`/api/cities/${CITY_A_ID}/coordinators`) &&
        call[1]?.method === 'POST'
    );
    expect(addCall).toBeDefined();
    expect(JSON.parse(String(addCall?.[1]?.body))).toEqual({
      email: 'dana.mizrahi@example.test',
    });
    expect(
      await screen.findByTestId(
        `city-coordinator-row-${HOLON_COORDINATOR_DANA_USER_ID}`
      )
    ).toBeInTheDocument();
  });

  it('shows validation without calling the API for an empty email', async () => {
    const fetchMock = vi.fn(createCitySettingsFetchMock());
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup({ delay: null });

    renderApp(`/cities/${CITY_A_ID}/settings`);
    await screen.findByTestId('add-coordinator-form');
    await user.click(screen.getByTestId('add-coordinator-submit'));

    expect(await screen.findByText('שדה חובה')).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        (call) =>
          String(call[0]).includes(`/api/cities/${CITY_A_ID}/coordinators`) &&
          call[1]?.method === 'POST'
      )
    ).toBe(false);
  });

  it('removes a Holon coordinator after confirmation', async () => {
    const fetchMock = vi.fn(createCitySettingsFetchMock());
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup({ delay: null });

    renderApp(`/cities/${CITY_A_ID}/settings`);
    await screen.findByTestId(
      `city-coordinator-row-${HOLON_COORDINATOR_DANA_USER_ID}`
    );

    await user.click(
      screen.getByTestId(`remove-coordinator-${HOLON_COORDINATOR_DANA_USER_ID}`)
    );
    await user.click(
      screen.getByTestId(
        `confirm-remove-coordinator-${HOLON_COORDINATOR_DANA_USER_ID}`
      )
    );

    await waitFor(() => {
      expect(
        screen.queryByTestId(
          `city-coordinator-row-${HOLON_COORDINATOR_DANA_USER_ID}`
        )
      ).not.toBeInTheDocument();
    });

    expect(
      fetchMock.mock.calls.some(
        (call) =>
          String(call[0]).includes(
            `/api/cities/${CITY_A_ID}/coordinators/${HOLON_COORDINATOR_DANA_USER_ID}`
          ) && call[1]?.method === 'DELETE'
      )
    ).toBe(true);
  });

  it('shows the last-active-coordinator error instead of a generic failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createCitySettingsFetchMock({
          coordinators: { coordinators: [holonCoordinatorNoa] },
          removeCoordinatorStatus: 400,
          removeCoordinatorCode: 'cities.last_coordinator',
        })
      )
    );
    const user = userEvent.setup({ delay: null });

    renderApp(`/cities/${CITY_A_ID}/settings`);
    const row = await screen.findByTestId(
      `city-coordinator-row-${FAKE_USER_ID}`
    );
    await user.click(
      within(row).getByTestId(`remove-coordinator-${FAKE_USER_ID}`)
    );
    await user.click(
      screen.getByTestId(`confirm-remove-coordinator-${FAKE_USER_ID}`)
    );

    expect(
      await screen.findByTestId('city-coordinators-remove-error')
    ).toHaveTextContent('לא ניתן להסיר את הרכז/ת הפעיל/ה האחרון/ה בעיר.');
  });

  it('shows English last-coordinator copy in LTR', async () => {
    await i18n.changeLanguage('en');
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createCitySettingsFetchMock({
          coordinators: { coordinators: [holonCoordinatorNoa] },
          removeCoordinatorStatus: 400,
          removeCoordinatorCode: 'cities.last_coordinator',
        })
      )
    );
    const user = userEvent.setup({ delay: null });

    renderApp(`/cities/${CITY_A_ID}/settings`);
    await screen.findByTestId(`city-coordinator-row-${FAKE_USER_ID}`);
    await user.click(screen.getByTestId(`remove-coordinator-${FAKE_USER_ID}`));
    await user.click(
      screen.getByTestId(`confirm-remove-coordinator-${FAKE_USER_ID}`)
    );

    expect(
      await screen.findByTestId('city-coordinators-remove-error')
    ).toHaveTextContent(
      "You cannot remove the city's last active coordinator."
    );
  });
});
