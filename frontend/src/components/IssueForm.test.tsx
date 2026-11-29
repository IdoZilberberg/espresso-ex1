import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { IssueForm } from './IssueForm';
import { jsonResponse, renderWithProviders, stubFetch } from '../testUtils';

const CREATED_ISSUE = {
  id: 1,
  title: 'Late visit',
  description: 'Week 6 instead of 4',
  site: 'Site-202',
  severity: 'minor',
  status: 'open',
  createdAt: '2025-05-03T12:30:00Z',
  updatedAt: '2025-05-03T12:30:00Z',
};

const fillForm = async (values: { title: string; description: string; site: string }) => {
  const user = userEvent.setup();
  if (values.title) await user.type(screen.getByTestId('create-title'), values.title);
  if (values.description) {
    await user.type(screen.getByTestId('create-description'), values.description);
  }
  if (values.site) await user.type(screen.getByTestId('create-site'), values.site);
  return user;
};

describe('IssueForm', () => {
  it.each([
    ['title', { title: '', description: 'd', site: 's' }],
    ['description', { title: 't', description: '', site: 's' }],
    ['site', { title: 't', description: 'd', site: '' }],
  ])('blocks submit and shows an error when %s is empty', async (field, values) => {
    const fetchMock = stubFetch(() => jsonResponse({ status: 201, body: CREATED_ISSUE }));
    renderWithProviders(<IssueForm />);

    const user = await fillForm(values);
    await user.click(screen.getByTestId('create-submit'));

    expect(await screen.findByTestId(`create-${field}`)).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts the right body, clears the form and shows a notification', async () => {
    const fetchMock = stubFetch(() => jsonResponse({ status: 201, body: CREATED_ISSUE }));
    renderWithProviders(<IssueForm />);

    const user = await fillForm({
      title: '  Late visit ',
      description: 'Week 6 instead of 4',
      site: 'Site-202',
    });
    await user.click(screen.getByTestId('create-submit'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/issues');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      title: 'Late visit',
      description: 'Week 6 instead of 4',
      site: 'Site-202',
      severity: 'minor',
      status: 'open',
    });
    expect(await screen.findByText('Issue created')).toBeInTheDocument();
    expect(screen.getByTestId('create-title')).toHaveValue('');
  });

  it('shows API field errors from details on 400', async () => {
    stubFetch(() =>
      jsonResponse({
        status: 400,
        body: {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Validation failed',
          details: [{ path: 'site', message: 'Unknown site' }],
        },
      }),
    );
    renderWithProviders(<IssueForm />);

    const user = await fillForm({ title: 't', description: 'd', site: 'x' });
    await user.click(screen.getByTestId('create-submit'));

    expect(await screen.findByText('Unknown site')).toBeInTheDocument();
    expect(screen.getByTestId('create-title')).toHaveValue('t');
  });
});
