import { Alert, Group, Loader, Pagination, Select, Stack, Text, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useState } from 'react';
import type { JSX } from 'react';

import { DEFAULT_PAGE_SIZE, SEVERITIES, STATUSES } from '#shared';
import type { TSeverity, TStatus } from '#shared';

import { useIssueList } from '../api/issueQueries';
import { ImportCsvButton } from '../components/ImportCsvButton';
import { IssueForm } from '../components/IssueForm';
import { IssueTable } from '../components/IssueTable';
import { SEVERITY_OPTIONS, STATUS_OPTIONS, pickOption } from '../labels';

const SEARCH_DEBOUNCE_MS = 300;
const ALL_VALUE = 'all';
const ALL_OPTION = { value: ALL_VALUE, label: 'All' };

export const IssuesPage = (): JSX.Element => {
  const [searchText, setSearchText] = useState('');
  const [status, setStatus] = useState<TStatus | undefined>();
  const [severity, setSeverity] = useState<TSeverity | undefined>();
  const [pageState, setPageState] = useState({ filterKey: '', page: 1 });
  const [debouncedSearch] = useDebouncedValue(searchText.trim(), SEARCH_DEBOUNCE_MS);

  const filterKey = `${debouncedSearch}|${status ?? ''}|${severity ?? ''}`;
  const page = pageState.filterKey === filterKey ? pageState.page : 1;

  const { data, error, isPending } = useIssueList({
    q: debouncedSearch,
    status,
    severity,
    page,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  const pageCount = data ? Math.ceil(data.total / data.pageSize) : 0;

  return (
    <Stack>
      <IssueForm />
      <Group align="flex-end">
        <TextInput
          label="Search title"
          placeholder="Search by title"
          data-testid="filter-search"
          value={searchText}
          onChange={(event) => setSearchText(event.currentTarget.value)}
        />
        <Select
          label="Status"
          data-testid="filter-status"
          data={[ALL_OPTION, ...STATUS_OPTIONS]}
          value={status ?? ALL_VALUE}
          allowDeselect={false}
          onChange={(value) => setStatus(pickOption(STATUSES, value))}
        />
        <Select
          label="Severity"
          data-testid="filter-severity"
          data={[ALL_OPTION, ...SEVERITY_OPTIONS]}
          value={severity ?? ALL_VALUE}
          allowDeselect={false}
          onChange={(value) => setSeverity(pickOption(SEVERITIES, value))}
        />
        <ImportCsvButton />
      </Group>
      {isPending && <Loader aria-label="Loading issues" />}
      {error && (
        <Alert color="red" role="alert">
          {error.message}
        </Alert>
      )}
      {data && data.items.length === 0 && <Text c="dimmed">No issues found</Text>}
      {data && data.items.length > 0 && <IssueTable issues={data.items} />}
      {pageCount > 1 && (
        <Pagination
          total={pageCount}
          value={page}
          onChange={(nextPage) => setPageState({ filterKey, page: nextPage })}
        />
      )}
    </Stack>
  );
};
