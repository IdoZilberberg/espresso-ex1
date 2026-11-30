import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../testUtils';
import { AppFooter } from './AppFooter';

describe('AppFooter', () => {
  it('shows the author line', () => {
    renderWithProviders(<AppFooter />);
    expect(
      screen.getByText('Built as a home assignment by Ido Zilberberg © 2026'),
    ).toBeInTheDocument();
  });

  it('links Contact us to the author email', () => {
    renderWithProviders(<AppFooter />);
    expect(screen.getByRole('link', { name: 'Contact us' })).toHaveAttribute(
      'href',
      'mailto:izilberberg@gmail.com',
    );
  });

  it('links GitHub to the repo in a new tab', () => {
    renderWithProviders(<AppFooter />);
    const link = screen.getByRole('link', { name: 'GitHub' });
    expect(link).toHaveAttribute('href', 'https://github.com/IdoZilberberg/espresso-ex1');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows Privacy as not available yet', () => {
    renderWithProviders(<AppFooter />);
    expect(screen.getByText('Privacy (coming soon)')).toHaveAttribute('aria-disabled', 'true');
  });

  it('opens the About dialog', async () => {
    renderWithProviders(<AppFooter />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'About' }));
    expect(
      await screen.findByRole('dialog', { name: 'About Trial Issue Log' }),
    ).toBeInTheDocument();
  });

  it('shows the build time in the app date format', () => {
    renderWithProviders(<AppFooter />);
    expect(screen.getByTestId('build-info')).toHaveTextContent(
      /^Built [A-Z][a-z]{2} \d{2} \d{4}, \d{2}:\d{2}$/,
    );
  });
});
