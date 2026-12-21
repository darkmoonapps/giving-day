import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { lazy, Suspense, type ComponentType, type JSX } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { clearAccessToken } from '../auth/access-token';
import { i18n } from '../i18n';
import { createAuthFetchMock, fakeUser } from '../test/auth-fixtures';
import { renderApp, renderWithProviders } from '../test/render';
import { RouteLoading } from './route-loading';

describe('AppRoutes lazy pages', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(createAuthFetchMock({ refresh: 'unauthorized' }))
    );
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    clearAccessToken();
    await i18n.changeLanguage('he');
  });

  it('loads the lazy login page for guests', async () => {
    renderApp('/login');

    expect(await screen.findByTestId('login-page')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'התחברות' })
    ).toBeInTheDocument();
  });

  it('loads the lazy home page for onboarded users', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createAuthFetchMock({
          refresh: 'ok',
          user: fakeUser({ onboardedAt: '2026-10-28T08:00:00.000Z' }),
        })
      )
    );

    renderApp('/');

    expect(await screen.findByTestId('home-page')).toBeInTheDocument();
  });

  it('keeps English LTR when a lazy login route resolves', async () => {
    await i18n.changeLanguage('en');
    renderApp('/login');

    expect(await screen.findByTestId('login-page')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Sign in' })
    ).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('lang', 'en');
    expect(document.documentElement).toHaveAttribute('dir', 'ltr');
  });
});

describe('lazy route Suspense fallback', () => {
  afterEach(async () => {
    await i18n.changeLanguage('he');
  });

  it('shows RouteLoading while a delayed lazy page is pending', async () => {
    let resolvePage: ((value: { default: ComponentType }) => void) | undefined;
    const DelayedPage = lazy(
      () =>
        new Promise<{ default: ComponentType }>((resolve) => {
          resolvePage = resolve;
        })
    );

    function FakePage(): JSX.Element {
      return <div data-testid="delayed-page">ready</div>;
    }

    renderWithProviders(
      <MemoryRouter initialEntries={['/delayed']}>
        <Suspense fallback={<RouteLoading />}>
          <Routes>
            <Route path="/delayed" element={<DelayedPage />} />
          </Routes>
        </Suspense>
      </MemoryRouter>
    );

    expect(screen.getByTestId('loading-indicator')).toHaveTextContent(
      'טוען...'
    );
    expect(screen.queryByTestId('delayed-page')).not.toBeInTheDocument();

    expect(resolvePage).toBeDefined();
    resolvePage?.({ default: FakePage });

    await waitFor(() => {
      expect(screen.getByTestId('delayed-page')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('loading-indicator')).not.toBeInTheDocument();
  });
});
