import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DashboardPage } from './DashboardPage';
import { jsonResponse, renderWithProviders, stubFetch } from '../testUtils';

const STATS = {
  byStatus: { open: 3, in_progress: 2, resolved: 5 },
  bySeverity: { minor: 4, major: 4, critical: 2 },
  byMonth: [
    { month: '2025-12', count: 4 },
    { month: '2026-01', count: 6 },
  ],
};

describe('DashboardPage', () => {
  it.each([
    ['count-status-open', 'Open', '3'],
    ['count-status-in_progress', 'In Progress', '2'],
    ['count-status-resolved', 'Resolved', '5'],
    ['count-severity-minor', 'Minor', '4'],
    ['count-severity-major', 'Major', '4'],
    ['count-severity-critical', 'Critical', '2'],
  ])('shows %s with label and count', async (testId, label, count) => {
    stubFetch(() => jsonResponse({ body: STATS }));

    renderWithProviders(<DashboardPage />);

    const chip = await screen.findByTestId(testId);
    expect(chip).toHaveTextContent(`${label}: ${count}`);
  });

  it('shows the issues per month chart', async () => {
    stubFetch(() => jsonResponse({ body: STATS }));

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByRole('heading', { name: 'Issues per month' })).toBeInTheDocument();
    expect(screen.getByTestId('issues-per-month-chart')).toBeInTheDocument();
    expect(screen.queryByText('No issues yet')).not.toBeInTheDocument();
  });

  it('shows an empty state instead of the chart when there are no issues', async () => {
    stubFetch(() => jsonResponse({ body: { ...STATS, byMonth: [] } }));

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText('No issues yet')).toBeInTheDocument();
    expect(screen.queryByTestId('issues-per-month-chart')).not.toBeInTheDocument();
  });

  it('shows an error when stats cannot be loaded', async () => {
    stubFetch(() =>
      jsonResponse({
        status: 500,
        body: { statusCode: 500, error: 'Internal Server Error', message: 'Boom' },
      }),
    );

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Boom');
  });
});
