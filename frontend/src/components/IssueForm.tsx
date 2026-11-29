import { Alert, Button, Group, Modal, Select, Stack, TextInput, Textarea } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import type { FormEvent, JSX } from 'react';

import { SEVERITIES, STATUSES, issueCreateSchema } from '#shared';
import type { TIssue } from '#shared';

import type { ApiError } from '../api/apiClient';
import { useCreateIssue, useUpdateIssue } from '../api/issueQueries';
import { useSites } from '../api/siteQueries';
import { apiErrorToFieldErrors, validateWithSchema } from '../formErrors';
import type { TFieldErrors } from '../formErrors';
import { SEVERITY_OPTIONS, STATUS_OPTIONS, pickOption } from '../labels';

type TIssueFormValues = Pick<TIssue, 'title' | 'description' | 'severity' | 'status'> & {
  siteId: number | null;
};

const EMPTY_ISSUE_VALUES: TIssueFormValues = {
  title: '',
  description: '',
  siteId: null,
  severity: 'minor',
  status: 'open',
};

type TProps = { issue?: TIssue; onClose: () => void };

export const IssueForm = ({ issue, onClose }: TProps): JSX.Element => {
  const [values, setValues] = useState<TIssueFormValues>(issue ?? EMPTY_ISSUE_VALUES);
  const [errors, setErrors] = useState<TFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const createIssue = useCreateIssue();
  const updateIssue = useUpdateIssue();
  const { data: sites = [] } = useSites();
  const siteOptions = sites.map((site) => ({ value: String(site.id), label: site.name }));

  const testIdPrefix = issue ? 'edit' : 'create';
  const change = (changes: Partial<TIssueFormValues>): void =>
    setValues((current) => ({ ...current, ...changes }));

  const handleSubmit = (event: FormEvent): void => {
    event.preventDefault();
    setFormError(null);
    const validation = validateWithSchema(issueCreateSchema, values);
    if (validation.errors) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    const callbacks = {
      onSuccess: (): void => {
        notifications.show({ message: issue ? 'Issue updated' : 'Issue created', color: 'green' });
        onClose();
      },
      onError: (error: ApiError): void => {
        const fieldErrors = apiErrorToFieldErrors(error);
        setErrors(fieldErrors);
        if (Object.keys(fieldErrors).length === 0) setFormError(error.message);
      },
    };
    if (issue) updateIssue.mutate({ id: issue.id, changes: validation.data }, callbacks);
    else createIssue.mutate(validation.data, callbacks);
  };

  const isSubmitting = issue ? updateIssue.isPending : createIssue.isPending;

  return (
    <Modal opened onClose={onClose} title={issue ? 'Edit issue' : 'Create issue'}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="xs">
          <TextInput
            label="Title"
            data-testid={`${testIdPrefix}-title`}
            value={values.title}
            error={errors.title}
            onChange={(event) => change({ title: event.currentTarget.value })}
          />
          <Textarea
            label="Description"
            data-testid={`${testIdPrefix}-description`}
            value={values.description}
            error={errors.description}
            onChange={(event) => change({ description: event.currentTarget.value })}
          />
          <Select
            label="Site"
            data-testid={`${testIdPrefix}-site`}
            data={siteOptions}
            searchable
            value={values.siteId === null ? null : String(values.siteId)}
            error={errors.siteId}
            onChange={(value) => change({ siteId: value === null ? null : Number(value) })}
          />
          <Select
            label="Severity"
            data-testid={`${testIdPrefix}-severity`}
            data={SEVERITY_OPTIONS}
            value={values.severity}
            error={errors.severity}
            allowDeselect={false}
            onChange={(value) => {
              const severity = pickOption(SEVERITIES, value);
              if (severity) change({ severity });
            }}
          />
          {issue && (
            <Select
              label="Status"
              data-testid="edit-status"
              data={STATUS_OPTIONS}
              value={values.status}
              error={errors.status}
              allowDeselect={false}
              onChange={(value) => {
                const status = pickOption(STATUSES, value);
                if (status) change({ status });
              }}
            />
          )}
          {formError && (
            <Alert color="red" role="alert">
              {formError}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting} data-testid={`${testIdPrefix}-submit`}>
              {issue ? 'Save' : 'Create issue'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
};
