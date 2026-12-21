import { afterEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { i18n } from '../i18n';
import { renderWithProviders } from '../test/render';
import { RouteLoading } from './route-loading';

describe('RouteLoading', () => {
  afterEach(async () => {
    await i18n.changeLanguage('he');
  });

  it('shows the Hebrew loading label by default', () => {
    renderWithProviders(<RouteLoading />);

    expect(screen.getByTestId('loading-indicator')).toHaveTextContent(
      'טוען...'
    );
  });

  it('shows the English loading label after switching language', async () => {
    await i18n.changeLanguage('en');
    renderWithProviders(<RouteLoading />);

    expect(screen.getByTestId('loading-indicator')).toHaveTextContent(
      'Loading...'
    );
  });
});
