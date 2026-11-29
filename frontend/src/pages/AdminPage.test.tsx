import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { TSite } from '#shared';

import { AdminPage } from './AdminPage';
import { jsonResponse, renderWithProviders, stubFetch } from '../testUtils';

const SITES: TSite[] = [
  { id: 1, name: 'Site-101', location: 'US' },
  { id: 2, name: 'Site-404', location: 'JP' },
];

type TCall = { url: string; method: string; body: unknown };

const stubSitesApi = (postResponse: () => Response): TCall[] => {
  const calls: TCall[] = [];
  stubFetch((url, init) => {
    const method = init?.method ?? 'GET';
    calls.push({ url, method, body: init?.body });
    return method === 'GET' ? jsonResponse({ body: SITES }) : postResponse();
  });
  return calls;
};

const postCalls = (calls: TCall[]): TCall[] => calls.filter((call) => call.method === 'POST');

const fillSite = async (name: string, location: string) => {
  const user = userEvent.setup();
  if (name) await user.type(screen.getByTestId('site-name'), name);
  if (location) {
    await user.click(screen.getByTestId('site-location'));
    await user.click(await screen.findByRole('option', { name: location }));
  }
  return user;
};

describe('AdminPage site management', () => {
  it('lists the sites with id, name and location', async () => {
    stubSitesApi(() => jsonResponse({ status: 201 }));
    renderWithProviders(<AdminPage />);

    expect(screen.getByRole('heading', { name: 'Site management' })).toBeInTheDocument();
    const rows = await screen.findAllByTestId('site-row');
    expect(rows).toHaveLength(2);
    expect(
      within(rows[1] as HTMLElement)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['2', 'Site-404', 'JP']);
  });

  it('adds a site with a name and a location', async () => {
    const calls = stubSitesApi(() =>
      jsonResponse({ status: 201, body: { id: 3, name: 'Site-505', location: 'EU' } }),
    );
    renderWithProviders(<AdminPage />);
    await screen.findAllByTestId('site-row');

    const user = await fillSite('Site-505', 'EU');
    await user.click(screen.getByTestId('site-add'));

    await waitFor(() => expect(postCalls(calls)).toHaveLength(1));
    const [post] = postCalls(calls);
    expect(post?.url).toBe('/api/sites');
    expect(JSON.parse(String(post?.body))).toEqual({ name: 'Site-505', location: 'EU' });
    expect(await screen.findByText('Site added')).toBeInTheDocument();
    expect(screen.getByTestId('site-name')).toHaveValue('');
  });

  it('offers exactly the locations US, UK, EU and JP', async () => {
    stubSitesApi(() => jsonResponse({ status: 201 }));
    renderWithProviders(<AdminPage />);
    const user = userEvent.setup();

    await user.click(screen.getByTestId('site-location'));

    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['US', 'UK', 'EU', 'JP']);
  });

  it.each([
    ['name', '', 'US'],
    ['location', 'Site-505', ''],
  ])('blocks submit when %s is empty', async (field, name, location) => {
    const calls = stubSitesApi(() => jsonResponse({ status: 201 }));
    renderWithProviders(<AdminPage />);
    await screen.findAllByTestId('site-row');

    const user = await fillSite(name, location);
    await user.click(screen.getByTestId('site-add'));

    expect(await screen.findByTestId(`site-${field}`)).toHaveAttribute('aria-invalid', 'true');
    expect(postCalls(calls)).toHaveLength(0);
  });

  it('shows the API message when the name already exists', async () => {
    stubSitesApi(() =>
      jsonResponse({
        status: 409,
        body: { statusCode: 409, error: 'Conflict', message: 'Site "Site-101" already exists' },
      }),
    );
    renderWithProviders(<AdminPage />);
    await screen.findAllByTestId('site-row');

    const user = await fillSite('Site-101', 'US');
    await user.click(screen.getByTestId('site-add'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Site "Site-101" already exists');
  });
});
