import {
  ActionIcon,
  Anchor,
  Badge,
  Button,
  Group,
  Table,
  Tooltip,
  UnstyledButton,
  VisuallyHidden,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowDown, IconArrowUp, IconArrowsSort, IconX } from '@tabler/icons-react';
import { useState } from 'react';
import type { JSX } from 'react';

import type { TIssue, TSortDirection, TSortField } from '#shared';

import { useUpdateIssue } from '../api/issueQueries';
import { formatDateTime } from '../dates';
import { SEVERITY_META, STATUS_META } from '../labels';
import { DeleteIssueModal } from './DeleteIssueModal';
import { IssueDetailModal } from './IssueDetailModal';
import { IssueForm } from './IssueForm';

export type TSort = { sortBy: TSortField; sortDir: TSortDirection };

export const DEFAULT_SORT: TSort = { sortBy: 'severity', sortDir: 'desc' };

const SORT_ICON_SIZE = 14;
const SORT_ICONS = { asc: IconArrowUp, desc: IconArrowDown } as const;
const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;
const COLUMNS: ReadonlyArray<{ field: TSortField; label: string }> = [
  { field: 'id', label: 'ID' },
  { field: 'title', label: 'Title' },
  { field: 'site', label: 'Site' },
  { field: 'severity', label: 'Severity' },
  { field: 'status', label: 'Status' },
  { field: 'createdAt', label: 'Created' },
];

type TProps = {
  issues: ReadonlyArray<TIssue>;
  sort: TSort;
  onSortChange: (sort: TSort) => void;
};

export const IssueTable = ({ issues, sort, onSortChange }: TProps): JSX.Element => {
  const [viewing, setViewing] = useState<TIssue | null>(null);
  const [editing, setEditing] = useState<TIssue | null>(null);
  const [deleting, setDeleting] = useState<TIssue | null>(null);
  const updateIssue = useUpdateIssue();

  const resolve = (issue: TIssue): void => {
    updateIssue.mutate(
      { id: issue.id, changes: { status: 'resolved' } },
      { onError: (error) => notifications.show({ message: error.message, color: 'red' }) },
    );
  };

  const isDefaultSort =
    sort.sortBy === DEFAULT_SORT.sortBy && sort.sortDir === DEFAULT_SORT.sortDir;

  const toggleSort = (field: TSortField): void => {
    // Dates start newest first (the homework's required order); other columns start ascending.
    const firstDirection = field === 'createdAt' ? 'desc' : 'asc';
    const reversedDirection = sort.sortDir === 'asc' ? 'desc' : 'asc';
    const sortDir = sort.sortBy === field ? reversedDirection : firstDirection;
    onSortChange({ sortBy: field, sortDir });
  };

  return (
    <>
      <Table striped highlightOnHover data-testid="issues-table">
        <Table.Thead>
          <Table.Tr>
            {COLUMNS.map(({ field, label }) => {
              const isSorted = sort.sortBy === field;
              const SortIcon = isSorted ? SORT_ICONS[sort.sortDir] : IconArrowsSort;
              const ariaSort = isSorted ? ARIA_SORT[sort.sortDir] : undefined;
              return (
                <Table.Th key={field} aria-sort={ariaSort}>
                  <Group gap={4} wrap="nowrap">
                    <UnstyledButton onClick={() => toggleSort(field)} data-testid={`sort-${field}`}>
                      <Group gap={4} wrap="nowrap">
                        {label}
                        <SortIcon size={SORT_ICON_SIZE} opacity={isSorted ? 1 : 0.4} />
                      </Group>
                    </UnstyledButton>
                    {field === 'createdAt' && (
                      <Tooltip label="Default sort: Severity → Created">
                        <ActionIcon
                          size="sm"
                          variant="filled"
                          color="blue"
                          aria-label="Default sort"
                          disabled={isDefaultSort}
                          onClick={() => onSortChange(DEFAULT_SORT)}
                        >
                          <IconX size={SORT_ICON_SIZE} />
                        </ActionIcon>
                      </Tooltip>
                    )}
                  </Group>
                </Table.Th>
              );
            })}
            <Table.Th>
              <VisuallyHidden>Actions</VisuallyHidden>
            </Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {issues.map((issue) => (
            <Table.Tr key={issue.id} data-testid="issue-row">
              <Table.Td>{issue.id}</Table.Td>
              <Table.Td>
                <Anchor
                  component="button"
                  type="button"
                  size="sm"
                  c="inherit"
                  underline="always"
                  onClick={() => setViewing(issue)}
                >
                  {issue.title}
                </Anchor>
              </Table.Td>
              <Table.Td>{issue.site}</Table.Td>
              <Table.Td>
                <Badge color={SEVERITY_META[issue.severity].color}>
                  {SEVERITY_META[issue.severity].label}
                </Badge>
              </Table.Td>
              <Table.Td>
                <Badge variant="light" color={STATUS_META[issue.status].color}>
                  {STATUS_META[issue.status].label}
                </Badge>
              </Table.Td>
              <Table.Td>{formatDateTime(issue.createdAt)}</Table.Td>
              <Table.Td>
                <Group gap="xs" wrap="nowrap" justify="flex-end">
                  <Button
                    size="xs"
                    variant="default"
                    onClick={() => setEditing(issue)}
                    data-testid={`edit-${issue.id}`}
                  >
                    Edit
                  </Button>
                  {issue.status !== 'resolved' && (
                    <Button
                      size="xs"
                      color="green"
                      variant="light"
                      onClick={() => resolve(issue)}
                      data-testid={`resolve-${issue.id}`}
                    >
                      Resolve
                    </Button>
                  )}
                  <Button
                    size="xs"
                    color="red"
                    variant="light"
                    onClick={() => setDeleting(issue)}
                    data-testid={`delete-${issue.id}`}
                  >
                    Delete
                  </Button>
                </Group>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      {viewing && <IssueDetailModal issue={viewing} onClose={() => setViewing(null)} />}
      {editing && <IssueForm key={editing.id} issue={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteIssueModal key={deleting.id} issue={deleting} onClose={() => setDeleting(null)} />
      )}
    </>
  );
};
