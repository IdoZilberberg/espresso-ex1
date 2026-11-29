import { Button, Group, Modal, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { JSX } from 'react';

import type { TIssue } from '#shared';

import { useDeleteIssue } from '../api/issueQueries';

type TProps = { issue: TIssue; onClose: () => void };

export const DeleteIssueModal = ({ issue, onClose }: TProps): JSX.Element => {
  const deleteIssue = useDeleteIssue();

  const handleConfirm = (): void => {
    deleteIssue.mutate(issue.id, {
      onSuccess: () => {
        notifications.show({ message: 'Issue deleted', color: 'green' });
        onClose();
      },
      onError: (error) => notifications.show({ message: error.message, color: 'red' }),
    });
  };

  return (
    <Modal opened onClose={onClose} title="Delete issue?">
      <Text mb="md">Delete &quot;{issue.title}&quot;? This cannot be undone.</Text>
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose} data-testid="delete-cancel">
          Cancel
        </Button>
        <Button
          color="red"
          loading={deleteIssue.isPending}
          onClick={handleConfirm}
          data-testid="delete-confirm"
        >
          Delete
        </Button>
      </Group>
    </Modal>
  );
};
