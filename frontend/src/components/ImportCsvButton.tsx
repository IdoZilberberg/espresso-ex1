import { Alert, Button, FileButton, List, Stack } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import type { JSX } from 'react';

import type { TImportRowError } from '#shared';

import { useImportIssues } from '../api/issueQueries';

const CSV_ACCEPT = '.csv,text/csv';

export const ImportCsvButton = (): JSX.Element => {
  const [rejected, setRejected] = useState<ReadonlyArray<TImportRowError>>([]);
  const importIssues = useImportIssues();

  const handleFile = (file: File | null): void => {
    if (!file) return;
    setRejected([]);
    importIssues.mutate(file, {
      onSuccess: (result) => {
        setRejected(result.rejected);
        const noun = result.imported === 1 ? 'issue' : 'issues';
        notifications.show({ message: `Imported ${result.imported} ${noun}`, color: 'green' });
      },
      onError: (error) => notifications.show({ message: error.message, color: 'red' }),
    });
  };

  return (
    <Stack gap="xs">
      <FileButton
        onChange={handleFile}
        accept={CSV_ACCEPT}
        inputProps={{ 'aria-label': 'Import CSV file' }}
      >
        {(props) => (
          <Button
            {...props}
            variant="default"
            loading={importIssues.isPending}
            data-testid="import-csv"
          >
            Import CSV
          </Button>
        )}
      </FileButton>
      {rejected.length > 0 && (
        <Alert color="orange" title="Some rows were rejected" data-testid="import-rejected">
          <List size="sm">
            {rejected.map(({ row, errors }) => (
              <List.Item key={row} data-testid="import-rejected-row">
                Row {row}: {errors.join('; ')}
              </List.Item>
            ))}
          </List>
        </Alert>
      )}
    </Stack>
  );
};
