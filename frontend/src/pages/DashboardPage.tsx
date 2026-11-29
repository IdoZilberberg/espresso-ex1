import { Alert, Badge, Group, Loader, Stack, Title } from '@mantine/core';
import type { JSX } from 'react';

import { SEVERITIES, STATUSES } from '#shared';

import { useIssueStats } from '../api/issueQueries';
import { SEVERITY_META, STATUS_META } from '../labels';

export const DashboardPage = (): JSX.Element => {
  const { data, error, isPending } = useIssueStats();

  if (isPending) return <Loader aria-label="Loading dashboard" />;
  if (error) {
    return (
      <Alert color="red" role="alert">
        {error.message}
      </Alert>
    );
  }

  return (
    <Stack>
      <Title order={2}>Dashboard</Title>
      <Group data-testid="status-counts">
        {STATUSES.map((status) => (
          <Badge
            key={status}
            size="xl"
            variant="light"
            color={STATUS_META[status].color}
            data-testid={`count-status-${status}`}
          >
            {STATUS_META[status].label}: {data.byStatus[status]}
          </Badge>
        ))}
      </Group>
      <Group data-testid="severity-counts">
        {SEVERITIES.map((severity) => (
          <Badge
            key={severity}
            size="xl"
            variant="light"
            color={SEVERITY_META[severity].color}
            data-testid={`count-severity-${severity}`}
          >
            {SEVERITY_META[severity].label}: {data.bySeverity[severity]}
          </Badge>
        ))}
      </Group>
    </Stack>
  );
};
