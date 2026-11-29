import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { TImportResult, TIssue, TIssueListResponse } from '#shared';

import { IssuesPage } from './IssuesPage';
import { jsonResponse, renderWithProviders, stubFetch } from '../testUtils';

const makeIssue = (overrides: Partial<TIssue>): TIssue => ({
  id: 1,
  title: 'Missing consent form',
  description: 'Consent form not in file',
  site: 'Site-101',
  severity: 'major',
  status: 'open',
  createdAt: '2025-05-01T09:00:00Z',
  updatedAt: '2025-05-01T09:00:00Z',
  ...overrides,
});

const OPEN_ISSUE = makeIssue({ id: 1 });
const RESOLVED_ISSUE = makeIssue({ id: 2, title: 'Late visit', status: 'resolved' });

const listResponse = (
  items: TIssue[],
  overrides: Partial<TIssueListResponse> = {},
): TIssueListResponse => ({ items, total: items.length, page: 1, pageSize: 20, ...overrides });

type TCall = { url: string; method: string; body: unknown };

const stubIssuesApi = (
  list: TIssueListResponse,
  extra: (url: string, method: string) => Response | undefined = () => undefined,
): TCall[] => {
  const calls: TCall[] = [];
  stubFetch((url, init) => {
    const method = init?.method ?? 'GET';
    calls.push({ url, method, body: init?.body });
    return (
      extra(url, method) ??
      (method === 'GET' ? jsonResponse({ body: list }) : jsonResponse({ body: makeIssue({}) }))
    );
  });
  return calls;
};

const listUrls = (calls: TCall[]): string[] =>
  calls.filter((call) => call.method === 'GET').map((call) => call.url);

const selectOption = async (user: UserEvent, testId: string, optionName: string) => {
  await user.click(screen.getByTestId(testId));
  await user.click(await screen.findByRole('option', { name: optionName }));
};

describe('IssuesPage list and filters', () => {
  it('loads the first page and renders a row per issue', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE, RESOLVED_ISSUE]));

    renderWithProviders(<IssuesPage />);

    expect(await screen.findAllByTestId('issue-row')).toHaveLength(2);
    expect(listUrls(calls)[0]).toBe('/api/issues?page=1&pageSize=20');
    expect(screen.getByText('Missing consent form')).toBeInTheDocument();
  });

  it('shows an empty state when there are no issues', async () => {
    stubIssuesApi(listResponse([]));
    renderWithProviders(<IssuesPage />);
    expect(await screen.findByText('No issues found')).toBeInTheDocument();
  });

  it('shows an error when the list fails to load', async () => {
    stubIssuesApi(listResponse([]), () =>
      jsonResponse({
        status: 500,
        body: { statusCode: 500, error: 'Internal Server Error', message: 'Boom' },
      }),
    );
    renderWithProviders(<IssuesPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Boom');
  });

  it('sends the search text as q after the debounce', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    await user.type(screen.getByTestId('filter-search'), 'consent');

    await waitFor(() =>
      expect(listUrls(calls).at(-1)).toBe('/api/issues?q=consent&page=1&pageSize=20'),
    );
    expect(listUrls(calls).filter((url) => url.includes('q='))).toHaveLength(1);
  });

  it.each([
    ['filter-status', 'In Progress', 'status=in_progress'],
    ['filter-severity', 'Critical', 'severity=critical'],
  ])('%s=%s sends %s', async (testId, optionName, expectedParam) => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    await selectOption(user, testId, optionName);

    await waitFor(() => expect(listUrls(calls).at(-1)).toContain(expectedParam));
  });

  it('selecting All removes the filter from the query', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    await selectOption(user, 'filter-status', 'Open');
    await waitFor(() => expect(listUrls(calls).at(-1)).toContain('status=open'));
    await selectOption(user, 'filter-status', 'All');

    await waitFor(() => expect(listUrls(calls).at(-1)).toBe('/api/issues?page=1&pageSize=20'));
  });

  it('changes page, and a filter change resets the page to 1', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE], { total: 45 }));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    await user.click(await screen.findByRole('button', { name: '2' }));
    await waitFor(() => expect(listUrls(calls).at(-1)).toContain('page=2'));

    await selectOption(user, 'filter-severity', 'Minor');
    await waitFor(() => expect(listUrls(calls).at(-1)).toContain('severity=minor&page=1'));
  });
});

describe('IssuesPage row actions', () => {
  it('Resolve sends PATCH status=resolved', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();

    await user.click(await screen.findByTestId('resolve-1'));

    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH')!;
    expect(patch.url).toBe('/api/issues/1');
    expect(JSON.parse(String(patch.body))).toEqual({ status: 'resolved' });
  });

  it('does not offer Resolve for a resolved issue', async () => {
    stubIssuesApi(listResponse([OPEN_ISSUE, RESOLVED_ISSUE]));
    renderWithProviders(<IssuesPage />);

    await screen.findAllByTestId('issue-row');

    expect(screen.getByTestId('resolve-1')).toBeInTheDocument();
    expect(screen.queryByTestId('resolve-2')).not.toBeInTheDocument();
  });

  it('Delete asks for confirmation and sends nothing on cancel', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();

    await user.click(await screen.findByTestId('delete-1'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Missing consent form');
    await user.click(within(dialog).getByTestId('delete-cancel'));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false);
  });

  it('Delete sends DELETE after confirmation', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]), (_url, method) =>
      method === 'DELETE' ? new Response(null, { status: 204 }) : undefined,
    );
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();

    await user.click(await screen.findByTestId('delete-1'));
    await user.click(await screen.findByTestId('delete-confirm'));

    await waitFor(() => expect(calls.some((call) => call.method === 'DELETE')).toBe(true));
    expect(calls.find((call) => call.method === 'DELETE')!.url).toBe('/api/issues/1');
  });

  it('Edit opens a prefilled modal and PATCHes the changes', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();

    await user.click(await screen.findByTestId('edit-1'));
    const dialog = await screen.findByRole('dialog');
    const title = within(dialog).getByTestId('edit-title');
    expect(title).toHaveValue('Missing consent form');
    await user.clear(title);
    await user.type(title, 'Consent form missing');
    await user.click(within(dialog).getByTestId('edit-submit'));

    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH')!;
    expect(JSON.parse(String(patch.body))).toMatchObject({
      title: 'Consent form missing',
      status: 'open',
    });
  });

  it('Edit blocks submit when a field is empty', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();

    await user.click(await screen.findByTestId('edit-1'));
    const dialog = await screen.findByRole('dialog');
    await user.clear(within(dialog).getByTestId('edit-title'));
    await user.click(within(dialog).getByTestId('edit-submit'));

    expect(await within(dialog).findByText('Required')).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
  });
});

describe('IssuesPage CSV import', () => {
  const csvFile = new File(['title\n'], 'issues.csv', { type: 'text/csv' });

  it('uploads the file as multipart field "file" and reports the imported count', async () => {
    const result: TImportResult = { imported: 3, rejected: [] };
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]), (url, method) =>
      url.endsWith('/import') && method === 'POST' ? jsonResponse({ body: result }) : undefined,
    );
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    await user.upload(screen.getByLabelText('Import CSV file'), csvFile);

    expect(await screen.findByText('Imported 3 issues')).toBeInTheDocument();
    const upload = calls.find((call) => call.url === '/api/issues/import')!;
    expect(upload.body).toBeInstanceOf(FormData);
    expect((upload.body as FormData).get('file')).toBeInstanceOf(File);
    expect(screen.queryByTestId('import-rejected')).not.toBeInTheDocument();
  });

  it('shows rejected rows with their row number and errors', async () => {
    const result: TImportResult = {
      imported: 1,
      rejected: [
        { row: 3, errors: ['title: Required'] },
        { row: 5, errors: ['severity: Invalid option', 'site: Required'] },
      ],
    };
    stubIssuesApi(listResponse([OPEN_ISSUE]), (url, method) =>
      url.endsWith('/import') && method === 'POST' ? jsonResponse({ body: result }) : undefined,
    );
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    await user.upload(screen.getByLabelText('Import CSV file'), csvFile);

    const rejected = await screen.findByTestId('import-rejected');
    expect(within(rejected).getAllByTestId('import-rejected-row')).toHaveLength(2);
    expect(rejected).toHaveTextContent('Row 3: title: Required');
    expect(rejected).toHaveTextContent('Row 5: severity: Invalid option; site: Required');
  });

  it('shows the API error when the upload fails', async () => {
    stubIssuesApi(listResponse([OPEN_ISSUE]), (url, method) =>
      url.endsWith('/import') && method === 'POST'
        ? jsonResponse({
            status: 400,
            body: { statusCode: 400, error: 'Bad Request', message: 'File too large' },
          })
        : undefined,
    );
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    await user.upload(screen.getByLabelText('Import CSV file'), csvFile);

    expect(await screen.findByText('File too large')).toBeInTheDocument();
  });
});
