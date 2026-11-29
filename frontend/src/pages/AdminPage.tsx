import {
  Alert,
  Button,
  Group,
  Loader,
  Paper,
  Select,
  Stack,
  Table,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import type { FormEvent, JSX } from 'react';

import { LOCATIONS, siteCreateSchema } from '#shared';

import type { ApiError } from '../api/apiClient';
import { useCreateSite, useSites } from '../api/siteQueries';
import { apiErrorToFieldErrors, validateWithSchema } from '../formErrors';
import type { TFieldErrors } from '../formErrors';

type TSiteFormValues = { name: string; location: string | null };

const EMPTY_SITE_VALUES: TSiteFormValues = { name: '', location: null };

export const AdminPage = (): JSX.Element => {
  const { data: sites, error, isPending } = useSites();
  const createSite = useCreateSite();
  const [values, setValues] = useState<TSiteFormValues>(EMPTY_SITE_VALUES);
  const [errors, setErrors] = useState<TFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent): void => {
    event.preventDefault();
    setFormError(null);
    const validation = validateWithSchema(siteCreateSchema, values);
    if (validation.errors) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    createSite.mutate(validation.data, {
      onSuccess: () => {
        notifications.show({ message: 'Site added', color: 'green' });
        setValues(EMPTY_SITE_VALUES);
      },
      onError: (apiError: ApiError) => {
        const fieldErrors = apiErrorToFieldErrors(apiError);
        setErrors(fieldErrors);
        if (Object.keys(fieldErrors).length === 0) setFormError(apiError.message);
      },
    });
  };

  return (
    <Stack>
      <Title order={2}>Admin</Title>
      <Paper withBorder p="md">
        <Stack>
          <Title order={3}>Site management</Title>
          <form onSubmit={handleSubmit} noValidate>
            <Group align="flex-start">
              <TextInput
                label="Site name"
                data-testid="site-name"
                value={values.name}
                error={errors.name}
                onChange={(event) => setValues({ ...values, name: event.currentTarget.value })}
              />
              <Select
                label="Location"
                data-testid="site-location"
                data={LOCATIONS}
                value={values.location}
                error={errors.location}
                onChange={(location) => setValues({ ...values, location })}
              />
              <Button type="submit" mt={25} loading={createSite.isPending} data-testid="site-add">
                Add site
              </Button>
            </Group>
          </form>
          {formError && (
            <Alert color="red" role="alert">
              {formError}
            </Alert>
          )}
          {isPending && <Loader aria-label="Loading sites" />}
          {error && (
            <Alert color="red" role="alert">
              {error.message}
            </Alert>
          )}
          {sites && (
            <Table striped data-testid="sites-table">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>ID</Table.Th>
                  <Table.Th>Name</Table.Th>
                  <Table.Th>Location</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {sites.map((site) => (
                  <Table.Tr key={site.id} data-testid="site-row">
                    <Table.Td>{site.id}</Table.Td>
                    <Table.Td>{site.name}</Table.Td>
                    <Table.Td>{site.location}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
};
