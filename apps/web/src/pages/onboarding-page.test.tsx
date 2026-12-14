import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearAccessToken } from '../auth/access-token';
import * as webPush from '../auth/web-push';
import { i18n } from '../i18n';
import { createAuthFetchMock, fakeUser } from '../test/auth-fixtures';
import { renderApp } from '../test/render';

async function fillRequiredFields(
  user: ReturnType<typeof userEvent.setup>
): Promise<void> {
  await user.clear(screen.getByRole('textbox', { name: 'שם פרטי' }));
  await user.type(screen.getByRole('textbox', { name: 'שם פרטי' }), 'Noa');
  await user.clear(screen.getByRole('textbox', { name: 'שם משפחה' }));
  await user.type(screen.getByRole('textbox', { name: 'שם משפחה' }), 'Cohen');
  await user.clear(screen.getByRole('textbox', { name: 'מספר טלפון' }));
  await user.type(
    screen.getByRole('textbox', { name: 'מספר טלפון' }),
    '050-1234567'
  );
}

function stubPushAvailable(): void {
  vi.spyOn(webPush, 'isWebPushSupported').mockReturnValue(true);
  vi.spyOn(webPush, 'fetchVapidPublicKey').mockResolvedValue({
    publicKey: 'AQID',
    configured: true,
  });
}

describe('OnboardingPage notification prompt', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        createAuthFetchMock({
          refresh: 'ok',
          user: fakeUser({ onboardedAt: null }),
        })
      )
    );
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    clearAccessToken();
    await i18n.changeLanguage('he');
  });

  it('shows the notification prompt after saving the profile', async () => {
    stubPushAvailable();
    const user = userEvent.setup();
    renderApp('/onboarding');

    await screen.findByTestId('onboarding-page');
    await fillRequiredFields(user);
    await user.click(screen.getByRole('button', { name: /שמירה והמשך|Save/i }));

    expect(
      await screen.findByTestId('notification-prompt')
    ).toBeInTheDocument();
    expect(screen.getByTestId('notification-enable')).toBeInTheDocument();
    expect(screen.getByTestId('notification-skip')).toBeInTheDocument();
  });

  it('skips the notification step when web push is unsupported', async () => {
    vi.spyOn(webPush, 'isWebPushSupported').mockReturnValue(false);
    const subscribe = vi.spyOn(webPush, 'subscribeAndSavePushSubscription');
    const user = userEvent.setup();
    renderApp('/onboarding');

    await screen.findByTestId('onboarding-page');
    await fillRequiredFields(user);
    await user.click(screen.getByRole('button', { name: /שמירה והמשך|Save/i }));

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('notification-prompt')).not.toBeInTheDocument();
    expect(subscribe).not.toHaveBeenCalled();
  });

  it('skips the notification step when VAPID is not configured', async () => {
    vi.spyOn(webPush, 'isWebPushSupported').mockReturnValue(true);
    vi.spyOn(webPush, 'fetchVapidPublicKey').mockResolvedValue({
      publicKey: null,
      configured: false,
    });
    const subscribe = vi.spyOn(webPush, 'subscribeAndSavePushSubscription');
    const user = userEvent.setup();
    renderApp('/onboarding');

    await screen.findByTestId('onboarding-page');
    await fillRequiredFields(user);
    await user.click(screen.getByRole('button', { name: /שמירה והמשך|Save/i }));

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('notification-prompt')).not.toBeInTheDocument();
    expect(subscribe).not.toHaveBeenCalled();
  });

  it('skips push subscribe and lands on home', async () => {
    stubPushAvailable();
    const subscribe = vi
      .spyOn(webPush, 'subscribeAndSavePushSubscription')
      .mockResolvedValue({ status: 'unsupported' });
    const user = userEvent.setup();
    renderApp('/onboarding');

    await screen.findByTestId('onboarding-page');
    await fillRequiredFields(user);
    await user.click(screen.getByRole('button', { name: /שמירה והמשך|Save/i }));
    await screen.findByTestId('notification-prompt');
    await user.click(screen.getByTestId('notification-skip'));

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument();
    });
    expect(subscribe).not.toHaveBeenCalled();
  });

  it('enables notifications then continues to home', async () => {
    stubPushAvailable();
    vi.spyOn(webPush, 'subscribeAndSavePushSubscription').mockResolvedValue({
      status: 'subscribed',
      subscription: {
        id: '44444444-4444-4444-8444-444444444444',
        endpoint: 'https://push.example.com/fake-subscription',
        userAgent: 'GivingDayTest',
        createdAt: '2026-10-28T09:00:00.000Z',
        lastSuccessAt: null,
        failedCount: 0,
        disabledAt: null,
      },
    });
    const user = userEvent.setup();
    renderApp('/onboarding');

    await screen.findByTestId('onboarding-page');
    await fillRequiredFields(user);
    await user.click(screen.getByRole('button', { name: /שמירה והמשך|Save/i }));
    await screen.findByTestId('notification-prompt');
    await user.click(screen.getByTestId('notification-enable'));

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument();
    });
  });

  it('handles denied permission without blocking continue', async () => {
    stubPushAvailable();
    vi.spyOn(webPush, 'subscribeAndSavePushSubscription').mockResolvedValue({
      status: 'permission_denied',
    });
    const user = userEvent.setup();
    renderApp('/onboarding');

    await screen.findByTestId('onboarding-page');
    await fillRequiredFields(user);
    await user.click(screen.getByRole('button', { name: /שמירה והמשך|Save/i }));
    await screen.findByTestId('notification-prompt');
    await user.click(screen.getByTestId('notification-enable'));

    expect(
      await screen.findByTestId('notification-denied')
    ).toBeInTheDocument();
    await user.click(screen.getByTestId('notification-skip'));

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument();
    });
  });
});
