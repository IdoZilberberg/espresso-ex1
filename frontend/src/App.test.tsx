import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { App } from './App';
import { jsonResponse, renderWithProviders, stubFetch } from './testUtils';

describe('App navigation', () => {
  it('shows header links and navigates between pages', async () => {
    stubFetch((url) => {
      if (url === '/api/sites') return jsonResponse({ body: [] });
      return url.endsWith('/stats')
        ? jsonResponse({
            body: {
              byStatus: { open: 1, in_progress: 0, resolved: 0 },
              bySeverity: { minor: 1, major: 0, critical: 0 },
              byMonth: [{ month: '2025-05', count: 1 }],
            },
          })
        : jsonResponse({ body: { items: [], total: 0, page: 1, pageSize: 20 } });
    });
    renderWithProviders(<App />);
    const user = userEvent.setup();

    expect(screen.getByText('Trial Issue Log')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Trial Issue Log logo' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Feedback' })).toBeInTheDocument();
    expect(await screen.findByTestId('create-open')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Dashboard' }));
    expect(await screen.findByTestId('count-status-open')).toHaveTextContent('Open: 1');

    await user.click(screen.getByRole('link', { name: 'Admin' }));
    expect(await screen.findByRole('heading', { name: 'Site management' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Issues' }));
    expect(await screen.findByTestId('create-open')).toBeInTheDocument();
  });
});
