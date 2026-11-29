import {
  Alert,
  Button,
  Group,
  Loader,
  Pagination,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import type { JSX } from 'react';

import { DEFAULT_PAGE_SIZE, SEVERITIES, STATUSES } from '#shared';
import type { TSeverity, TStatus } from '#shared';

import { useIssueList } from '../api/issueQueries';
import { ImportCsvButton } from '../components/ImportCsvButton';
import { IssueForm } from '../components/IssueForm';
import { DEFAULT_SORT, IssueTable } from '../components/IssueTable';
import type { TSort } from '../components/IssueTable';
import { SEVERITY_OPTIONS, STATUS_OPTIONS, pickOption } from '../labels';

const SEARCH_DEBOUNCE_MS = 300;
const ALL_VALUE = 'all';
const ALL_OPTION = { value: ALL_VALUE, label: 'All' };
const BUTTON_ICON_SIZE = 16;

export const IssuesPage = (): JSX.Element => {
  const [searchText, setSearchText] = useState('');
  const [status, setStatus] = useState<TStatus | undefined>();
  const [severity, setSeverity] = useState<TSeverity | undefined>();
  const [sort, setSort] = useState<TSort>(DEFAULT_SORT);
  const [isCreating, setIsCreating] = useState(false);
  const [pageState, setPageState] = useState({ filterKey: '', page: 1 });
  const [debouncedSearch] = useDebouncedValue(searchText.trim(), SEARCH_DEBOUNCE_MS);

  const filterKey = `${debouncedSearch}|${status ?? ''}|${severity ?? ''}|${sort.sortBy}|${sort.sortDir}`;
  const page = pageState.filterKey === filterKey ? pageState.page : 1;
  const hasFilters = searchText !== '' || status !== undefined || severity !== undefined;

  const { data, error, isPending } = useIssueList({
    q: debouncedSearch,
    status,
    severity,
    page,
    pageSize: DEFAULT_PAGE_SIZE,
    ...sort,
  });

  const pageCount = data ? Math.ceil(data.total / data.pageSize) : 0;

  const clearFilters = (): void => {
    setSearchText('');
    setStatus(undefined);
    setSeverity(undefined);
  };

  return (
    <Stack>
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
        <Button
          variant="default"
          disabled={!hasFilters}
          onClick={clearFilters}
          data-testid="filter-clear"
        >
          Clear
        </Button>
        <ImportCsvButton />
        <Button
          ml="auto"
          leftSection={<IconPlus size={BUTTON_ICON_SIZE} />}
          onClick={() => setIsCreating(true)}
          data-testid="create-open"
        >
          Create Issue
        </Button>
      </Group>
      {isCreating && <IssueForm onClose={() => setIsCreating(false)} />}
      {isPending && <Loader aria-label="Loading issues" />}
      {error && (
        <Alert color="red" role="alert">
          {error.message}
        </Alert>
      )}
      {data && data.items.length === 0 && <Text c="dimmed">No issues found</Text>}
      {data && data.items.length > 0 && (
        <IssueTable issues={data.items} sort={sort} onSortChange={setSort} />
      )}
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
