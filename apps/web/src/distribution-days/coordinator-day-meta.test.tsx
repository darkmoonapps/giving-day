import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { I18nextProvider } from 'react-i18next';
import { i18n } from '../i18n';
import { CoordinatorDayMeta } from './coordinator-day-meta';

function renderMeta(props: {
  internalNotes?: string | null;
  addOns: string[];
}): void {
  render(
    <I18nextProvider i18n={i18n}>
      <MantineProvider>
        <CoordinatorDayMeta {...props} />
      </MantineProvider>
    </I18nextProvider>
  );
}

describe('CoordinatorDayMeta', () => {
  afterEach(async () => {
    await i18n.changeLanguage('he');
  });

  it('shows Holon internal notes and add-ons when both are present', async () => {
    await i18n.changeLanguage('en');
    renderMeta({
      internalNotes: 'Need extra rice bags',
      addOns: ['holiday honey'],
    });

    expect(screen.getByTestId('coordinator-day-meta')).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-internal-notes')).toHaveTextContent(
      'Need extra rice bags'
    );
    expect(screen.getByTestId('dashboard-internal-notes')).toHaveTextContent(
      'Internal notes'
    );
    expect(screen.getByTestId('dashboard-add-ons')).toHaveTextContent(
      'holiday honey'
    );
    expect(screen.getByTestId('dashboard-add-ons')).toHaveTextContent(
      'Add-ons'
    );
  });

  it('hides each empty block and renders nothing when both are empty', () => {
    const { rerender } = render(
      <I18nextProvider i18n={i18n}>
        <MantineProvider>
          <CoordinatorDayMeta internalNotes={null} addOns={[]} />
        </MantineProvider>
      </I18nextProvider>
    );

    expect(
      screen.queryByTestId('coordinator-day-meta')
    ).not.toBeInTheDocument();

    rerender(
      <I18nextProvider i18n={i18n}>
        <MantineProvider>
          <CoordinatorDayMeta internalNotes="   " addOns={[]} />
        </MantineProvider>
      </I18nextProvider>
    );
    expect(
      screen.queryByTestId('coordinator-day-meta')
    ).not.toBeInTheDocument();

    rerender(
      <I18nextProvider i18n={i18n}>
        <MantineProvider>
          <CoordinatorDayMeta
            internalNotes={undefined}
            addOns={['holiday honey']}
          />
        </MantineProvider>
      </I18nextProvider>
    );
    expect(screen.getByTestId('dashboard-add-ons')).toBeInTheDocument();
    expect(
      screen.queryByTestId('dashboard-internal-notes')
    ).not.toBeInTheDocument();

    rerender(
      <I18nextProvider i18n={i18n}>
        <MantineProvider>
          <CoordinatorDayMeta
            internalNotes="Need extra rice bags"
            addOns={[]}
          />
        </MantineProvider>
      </I18nextProvider>
    );
    expect(screen.getByTestId('dashboard-internal-notes')).toBeInTheDocument();
    expect(screen.queryByTestId('dashboard-add-ons')).not.toBeInTheDocument();
  });

  it('uses Hebrew labels in RTL', async () => {
    await i18n.changeLanguage('he');
    renderMeta({
      internalNotes: 'Need extra rice bags',
      addOns: ['holiday honey'],
    });

    expect(screen.getByTestId('dashboard-internal-notes')).toHaveTextContent(
      'הערות פנימיות'
    );
    expect(screen.getByTestId('dashboard-add-ons')).toHaveTextContent('תוספות');
  });
});
