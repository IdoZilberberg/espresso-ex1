import { Badge, Button, Group, Table } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import type { JSX } from 'react';

import type { TIssue } from '#shared';

import { useUpdateIssue } from '../api/issueQueries';
import { SEVERITY_META, STATUS_META } from '../labels';
import { DeleteIssueModal } from './DeleteIssueModal';
import { IssueForm } from './IssueForm';

type TProps = { issues: ReadonlyArray<TIssue> };

export const IssueTable = ({ issues }: TProps): JSX.Element => {
  const [editing, setEditing] = useState<TIssue | null>(null);
  const [deleting, setDeleting] = useState<TIssue | null>(null);
  const updateIssue = useUpdateIssue();

  const resolve = (issue: TIssue): void => {
    updateIssue.mutate(
      { id: issue.id, changes: { status: 'resolved' } },
      { onError: (error) => notifications.show({ message: error.message, color: 'red' }) },
    );
  };

  return (
    <>
      <Table striped highlightOnHover data-testid="issues-table">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Title</Table.Th>
            <Table.Th>Site</Table.Th>
            <Table.Th>Severity</Table.Th>
            <Table.Th>Status</Table.Th>
            <Table.Th>Created</Table.Th>
            <Table.Th>Actions</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {issues.map((issue) => (
            <Table.Tr key={issue.id} data-testid="issue-row">
              <Table.Td>{issue.title}</Table.Td>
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
              <Table.Td>{new Date(issue.createdAt).toLocaleString()}</Table.Td>
              <Table.Td>
                <Group gap="xs" wrap="nowrap">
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
      {editing && <IssueForm key={editing.id} issue={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteIssueModal key={deleting.id} issue={deleting} onClose={() => setDeleting(null)} />
      )}
    </>
  );
};
