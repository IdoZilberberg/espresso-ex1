import { Badge, Modal, Table, Text } from '@mantine/core';
import type { JSX } from 'react';

import type { TIssue } from '#shared';

import { formatDateTime } from '../dates';
import { SEVERITY_META, STATUS_META } from '../labels';
import classes from './IssueDetailModal.module.css';

type TProps = { issue: TIssue; onClose: () => void };

export const IssueDetailModal = ({ issue, onClose }: TProps): JSX.Element => {
  const severity = SEVERITY_META[issue.severity];
  const status = STATUS_META[issue.status];
  const fields = [
    { label: 'Title', value: issue.title },
    {
      label: 'Description',
      value: (
        <Text size="sm" className={classes.description}>
          {issue.description}
        </Text>
      ),
    },
    { label: 'Site', value: issue.site },
    { label: 'Severity', value: <Badge color={severity.color}>{severity.label}</Badge> },
    {
      label: 'Status',
      value: (
        <Badge variant="light" color={status.color}>
          {status.label}
        </Badge>
      ),
    },
    { label: 'Created', value: formatDateTime(issue.createdAt) },
    { label: 'Updated', value: formatDateTime(issue.updatedAt) },
  ];

  return (
    <Modal opened onClose={onClose} title={`Issue ${issue.id}`} size="lg">
      <Table variant="vertical">
        <Table.Tbody>
          {fields.map(({ label, value }) => (
            <Table.Tr key={label}>
              <Table.Th>{label}</Table.Th>
              <Table.Td>{value}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Modal>
  );
};
