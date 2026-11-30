import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { TImportResult, TIssue, TIssueListResponse, TSite } from '#shared';

import { IssuesPage } from './IssuesPage';
import { formatDateTime } from '../dates';
import { jsonResponse, renderWithProviders, stubFetch } from '../testUtils';

const makeIssue = (overrides: Partial<TIssue>): TIssue => ({
  id: 1,
  title: 'Missing consent form',
  description: 'Consent form not in file',
  siteId: 1,
  site: 'Site-101',
  severity: 'major',
  status: 'open',
  createdAt: '2025-05-01T09:00:00Z',
  updatedAt: '2025-05-01T09:00:00Z',
  ...overrides,
});

const SITES: TSite[] = [
  { id: 1, name: 'Site-101', location: 'US' },
  { id: 2, name: 'Site-202', location: 'EU' },
];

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
    const isSitesRequest = method === 'GET' && url === '/api/sites';
    if (isSitesRequest) return jsonResponse({ body: SITES });
    return (
      extra(url, method) ??
      (method === 'GET' ? jsonResponse({ body: list }) : jsonResponse({ body: makeIssue({}) }))
    );
  });
  return calls;
};

const DEFAULT_SORT_PARAMS = 'sortBy=severity&sortDir=desc';

const listUrls = (calls: TCall[]): string[] =>
  calls
    .filter((call) => call.method === 'GET' && call.url.startsWith('/api/issues'))
    .map((call) => call.url);

const selectOption = async (user: UserEvent, testId: string, optionName: string) => {
  await user.click(screen.getByTestId(testId));
  await user.click(await screen.findByRole('option', { name: optionName }));
};

describe('IssuesPage list and filters', () => {
  it('loads the first page and renders a row per issue', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE, RESOLVED_ISSUE]));

    renderWithProviders(<IssuesPage />);

    expect(await screen.findAllByTestId('issue-row')).toHaveLength(2);
    expect(listUrls(calls)[0]).toBe(`/api/issues?page=1&pageSize=20&${DEFAULT_SORT_PARAMS}`);
    expect(screen.getByText('Missing consent form')).toBeInTheDocument();
    const firstRowCells = within(screen.getAllByTestId('issue-row')[0]!).getAllByRole('cell');
    expect(firstRowCells[0]).toHaveTextContent('1');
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
      expect(listUrls(calls).at(-1)).toBe(
        `/api/issues?q=consent&page=1&pageSize=20&${DEFAULT_SORT_PARAMS}`,
      ),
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

    await waitFor(() =>
      expect(listUrls(calls).at(-1)).toBe(`/api/issues?page=1&pageSize=20&${DEFAULT_SORT_PARAMS}`),
    );
  });

  it('Clear resets search, status and severity', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');
    expect(screen.getByTestId('filter-clear')).toBeDisabled();

    await user.type(screen.getByTestId('filter-search'), 'consent');
    await selectOption(user, 'filter-status', 'Open');
    await selectOption(user, 'filter-severity', 'Major');
    await waitFor(() =>
      expect(listUrls(calls).at(-1)).toBe(
        `/api/issues?q=consent&status=open&severity=major&page=1&pageSize=20&${DEFAULT_SORT_PARAMS}`,
      ),
    );
    await user.click(screen.getByTestId('filter-clear'));

    await waitFor(() =>
      expect(listUrls(calls).at(-1)).toBe(`/api/issues?page=1&pageSize=20&${DEFAULT_SORT_PARAMS}`),
    );
    expect(screen.getByTestId('filter-search')).toHaveValue('');
    expect(screen.getByTestId('filter-clear')).toBeDisabled();
  });

  it.each([
    ['a new column sorts ascending', ['sort-title'], 'sortBy=title&sortDir=asc'],
    ['ID sorts ascending', ['sort-id'], 'sortBy=id&sortDir=asc'],
    ['a second click sorts descending', ['sort-title', 'sort-title'], 'sortBy=title&sortDir=desc'],
    ['Created starts newest first', ['sort-createdAt'], 'sortBy=createdAt&sortDir=desc'],
    [
      'a second click on Created sorts oldest first',
      ['sort-createdAt', 'sort-createdAt'],
      'sortBy=createdAt&sortDir=asc',
    ],
    [
      'Severity starts descending, so a click sorts ascending',
      ['sort-severity'],
      'sortBy=severity&sortDir=asc',
    ],
    [
      'switching column restarts ascending',
      ['sort-site', 'sort-site', 'sort-severity'],
      'sortBy=severity&sortDir=asc',
    ],
  ])('sorting: %s', async (_name, clicks, expectedParams) => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    for (const testId of clicks) await user.click(screen.getByTestId(testId));

    await waitFor(() =>
      expect(listUrls(calls).at(-1)).toContain(`page=1&pageSize=20&${expectedParams}`),
    );
  });

  it('opens sorted by severity descending, and the reset button is disabled', async () => {
    stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    await screen.findByTestId('issue-row');

    expect(screen.getByRole('columnheader', { name: /Severity/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    expect(screen.getByRole('button', { name: 'Default sort' })).toBeDisabled();
  });

  it('shows the created date in the table with the app date format', async () => {
    stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);

    const row = await screen.findByTestId('issue-row');

    expect(row).toHaveTextContent(formatDateTime(OPEN_ISSUE.createdAt));
  });

  it('puts the Default sort button in the Created header, with a tooltip', async () => {
    stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    const createdHeader = screen.getByRole('columnheader', { name: /Created/ });
    const resetButton = within(createdHeader).getByRole('button', { name: 'Default sort' });
    await user.click(screen.getByTestId('sort-title'));
    await user.hover(resetButton);

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Default sort: Severity → Created',
    );
  });

  it('the Default sort button restores severity descending', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    await user.click(screen.getByTestId('sort-title'));
    await waitFor(() => expect(listUrls(calls).at(-1)).toContain('sortBy=title&sortDir=asc'));
    await user.click(screen.getByRole('button', { name: 'Default sort' }));

    await waitFor(() => expect(listUrls(calls).at(-1)).toContain(DEFAULT_SORT_PARAMS));
    expect(screen.getByRole('button', { name: 'Default sort' })).toBeDisabled();
  });

  it('a sort change resets the page to 1', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE], { total: 45 }));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    await user.click(await screen.findByRole('button', { name: '2' }));
    await waitFor(() => expect(listUrls(calls).at(-1)).toContain('page=2'));
    await user.click(screen.getByTestId('sort-status'));

    await waitFor(() =>
      expect(listUrls(calls).at(-1)).toContain('page=1&pageSize=20&sortBy=status'),
    );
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

describe('IssuesPage create dialog', () => {
  it('the form is hidden until Create Issue is clicked', async () => {
    stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');
    expect(screen.queryByTestId('create-title')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('create-open'));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTestId('create-title')).toBeInTheDocument();
  });

  it('a successful create POSTs and closes the dialog', async () => {
    const calls = stubIssuesApi(listResponse([OPEN_ISSUE]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');

    await user.click(screen.getByTestId('create-open'));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByTestId('create-title'), 'Late visit');
    await user.type(within(dialog).getByTestId('create-description'), 'Week 6');
    await selectOption(user, 'create-site', 'Site-202');
    await user.click(within(dialog).getByTestId('create-submit'));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const post = calls.find((call) => call.method === 'POST' && call.url === '/api/issues');
    expect(JSON.parse(String(post?.body))).toMatchObject({ title: 'Late visit', siteId: 2 });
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

  it('clicking a title shows every field of the issue, read-only', async () => {
    const issue = makeIssue({ id: 7, status: 'in_progress', updatedAt: '2025-06-02T10:00:00Z' });
    stubIssuesApi(listResponse([issue]));
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: issue.title }));
    const dialog = await screen.findByRole('dialog', { name: 'Issue 7' });

    for (const text of [
      issue.title,
      issue.description,
      'Site-101',
      'Major',
      'In Progress',
      formatDateTime(issue.createdAt),
      formatDateTime(issue.updatedAt),
    ]) {
      expect(dialog).toHaveTextContent(text);
    }
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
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
      siteId: 1,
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
  const CSV_HEADER = 'title,description,site,severity,status,createdAt';
  const REJECTED_RESULT: TImportResult = {
    imported: 1,
    rejected: [
      { row: 3, errors: ['title: Required'], csvLine: ',Text,Site-101,minor,open,' },
      {
        row: 5,
        errors: ['site: Unknown site "Site-999". Add it on the Admin page first.'],
        csvLine: 'Late visit,Text,Site-999,minor,open,',
      },
    ],
    csvHeader: CSV_HEADER,
  };
  const REJECTED_CSV = [
    CSV_HEADER,
    ',Text,Site-101,minor,open,',
    'Late visit,Text,Site-999,minor,open,',
  ].join('\n');

  const uploadWithRejections = async (): Promise<{ user: UserEvent; dialog: HTMLElement }> => {
    stubIssuesApi(listResponse([OPEN_ISSUE]), (url, method) =>
      url.endsWith('/import') && method === 'POST'
        ? jsonResponse({ body: REJECTED_RESULT })
        : undefined,
    );
    renderWithProviders(<IssuesPage />);
    const user = userEvent.setup();
    await screen.findByTestId('issue-row');
    await user.upload(screen.getByLabelText('Import CSV file'), csvFile);
    return { user, dialog: await screen.findByRole('dialog') };
  };

  it('uploads the file as multipart field "file" and reports the imported count', async () => {
    const result: TImportResult = { imported: 3, rejected: [], csvHeader: CSV_HEADER };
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
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens a popup with each rejected row, its number and its errors', async () => {
    const { dialog } = await uploadWithRejections();

    expect(within(dialog).getAllByTestId('import-rejected-row')).toHaveLength(2);
    expect(dialog).toHaveTextContent('Row 3: title: Required');
    expect(dialog).toHaveTextContent('Row 5: site: Unknown site "Site-999"');
  });

  it('shows the rejected rows as CSV with the header, and explains how to reimport', async () => {
    const { dialog } = await uploadWithRejections();

    expect(within(dialog).getByTestId('import-rejected-csv').textContent).toBe(REJECTED_CSV);
    expect(dialog).toHaveTextContent(/copy.*fix.*import/i);
  });

  it('the copy button puts the rejected CSV on the clipboard', async () => {
    const { user, dialog } = await uploadWithRejections();

    await user.click(within(dialog).getByRole('button', { name: /copy/i }));

    expect(await navigator.clipboard.readText()).toBe(REJECTED_CSV);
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
