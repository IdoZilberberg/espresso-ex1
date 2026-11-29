import {
  Button,
  Code,
  CopyButton,
  FileButton,
  Group,
  List,
  Modal,
  Stack,
  Text,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconCopy } from '@tabler/icons-react';
import { useState } from 'react';
import type { JSX } from 'react';

import type { TImportResult } from '#shared';

import { useImportIssues } from '../api/issueQueries';

const CSV_ACCEPT = '.csv,text/csv';
const BUTTON_ICON_SIZE = 16;

const toRejectedCsv = (result: TImportResult): string =>
  [result.csvHeader, ...result.rejected.map((rejected) => rejected.csvLine)].join('\n');

export const ImportCsvButton = (): JSX.Element => {
  const [result, setResult] = useState<TImportResult | null>(null);
  const importIssues = useImportIssues();

  const handleFile = (file: File | null): void => {
    if (!file) return;
    setResult(null);
    importIssues.mutate(file, {
      onSuccess: (importResult) => {
        setResult(importResult);
        const noun = importResult.imported === 1 ? 'issue' : 'issues';
        notifications.show({
          message: `Imported ${importResult.imported} ${noun}`,
          color: 'green',
        });
      },
      onError: (error) => notifications.show({ message: error.message, color: 'red' }),
    });
  };

  const hasRejectedRows = result !== null && result.rejected.length > 0;

  return (
    <>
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
      {hasRejectedRows && (
        <Modal opened onClose={() => setResult(null)} title="Some rows were rejected" size="xl">
          <Stack>
            <List size="sm">
              {result.rejected.map(({ row, errors }) => (
                <List.Item key={row} data-testid="import-rejected-row">
                  Row {row}: {errors.join('; ')}
                </List.Item>
              ))}
            </List>
            <Code block data-testid="import-rejected-csv">
              {toRejectedCsv(result)}
            </Code>
            <Group justify="flex-end">
              <CopyButton value={toRejectedCsv(result)}>
                {({ copied, copy }) => (
                  <Button
                    variant="default"
                    leftSection={
                      copied ? (
                        <IconCheck size={BUTTON_ICON_SIZE} />
                      ) : (
                        <IconCopy size={BUTTON_ICON_SIZE} />
                      )
                    }
                    onClick={copy}
                  >
                    {copied ? 'Copied' : 'Copy rows'}
                  </Button>
                )}
              </CopyButton>
            </Group>
            <Text size="sm" c="dimmed">
              Imported {result.imported} {result.imported === 1 ? 'row' : 'rows'}. To fix the
              rejected rows: copy them, paste them into a new .csv file, fix them, then import that
              file. If a site is unknown, add it on the Admin page first.
            </Text>
          </Stack>
        </Modal>
      )}
    </>
  );
};
