import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import type { TSite } from '#shared';

import { IssueForm } from './IssueForm';
import { jsonResponse, renderWithProviders, stubFetch } from '../testUtils';

const SITES: TSite[] = [
  { id: 7, name: 'Site-101', location: 'US' },
  { id: 8, name: 'Site-202', location: 'EU' },
];

const CREATED_ISSUE = {
  id: 1,
  title: 'Late visit',
  description: 'Week 6 instead of 4',
  siteId: 8,
  site: 'Site-202',
  severity: 'minor',
  status: 'open',
  createdAt: '2025-05-03T12:30:00Z',
  updatedAt: '2025-05-03T12:30:00Z',
};

const stubApi = (postResponse: () => Response): Mock<typeof fetch> =>
  stubFetch((url, init) => {
    const isSitesRequest = url === '/api/sites' && (init?.method ?? 'GET') === 'GET';
    return isSitesRequest ? jsonResponse({ body: SITES }) : postResponse();
  });

const postCalls = (fetchMock: Mock<typeof fetch>): Array<Parameters<typeof fetch>> =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');

const fillForm = async (values: { title: string; description: string; site: string }) => {
  const user = userEvent.setup();
  if (values.title) await user.type(screen.getByTestId('create-title'), values.title);
  if (values.description) {
    await user.type(screen.getByTestId('create-description'), values.description);
  }
  if (values.site) {
    await user.click(screen.getByTestId('create-site'));
    await user.click(await screen.findByRole('option', { name: values.site }));
  }
  return user;
};

describe('IssueForm', () => {
  it.each([
    ['title', { title: '', description: 'd', site: 'Site-101' }],
    ['description', { title: 't', description: '', site: 'Site-101' }],
    ['site', { title: 't', description: 'd', site: '' }],
  ])('blocks submit and shows an error when %s is empty', async (field, values) => {
    const fetchMock = stubApi(() => jsonResponse({ status: 201, body: CREATED_ISSUE }));
    renderWithProviders(<IssueForm onClose={vi.fn()} />);

    const user = await fillForm(values);
    await user.click(screen.getByTestId('create-submit'));

    expect(await screen.findByTestId(`create-${field}`)).toHaveAttribute('aria-invalid', 'true');
    expect(postCalls(fetchMock)).toHaveLength(0);
  });

  it('posts the right body, shows a notification and closes', async () => {
    const fetchMock = stubApi(() => jsonResponse({ status: 201, body: CREATED_ISSUE }));
    const onClose = vi.fn();
    renderWithProviders(<IssueForm onClose={onClose} />);

    const user = await fillForm({
      title: '  Late visit ',
      description: 'Week 6 instead of 4',
      site: 'Site-202',
    });
    await user.click(screen.getByTestId('create-submit'));

    await waitFor(() => expect(postCalls(fetchMock)).toHaveLength(1));
    const [url, init] = postCalls(fetchMock)[0] ?? [];
    expect(url).toBe('/api/issues');
    expect(JSON.parse(String(init?.body))).toEqual({
      title: 'Late visit',
      description: 'Week 6 instead of 4',
      siteId: 8,
      severity: 'minor',
      status: 'open',
    });
    expect(await screen.findByText('Issue created')).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows API field errors from details on 400', async () => {
    stubApi(() =>
      jsonResponse({
        status: 400,
        body: {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Validation failed',
          details: [{ path: 'siteId', message: 'Unknown site' }],
        },
      }),
    );
    renderWithProviders(<IssueForm onClose={vi.fn()} />);

    const user = await fillForm({ title: 't', description: 'd', site: 'Site-101' });
    await user.click(screen.getByTestId('create-submit'));

    expect(await screen.findByText('Unknown site')).toBeInTheDocument();
    expect(screen.getByTestId('create-title')).toHaveValue('t');
  });
});
