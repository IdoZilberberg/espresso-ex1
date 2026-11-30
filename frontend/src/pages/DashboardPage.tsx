import { BarChart } from '@mantine/charts';
import {
  Alert,
  Badge,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
  useMantineTheme,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import type { JSX } from 'react';

import { SEVERITIES, STATUSES } from '#shared';
import type { TMonthCount } from '#shared';

import { useIssueStats } from '../api/issueQueries';
import { SEVERITY_META, STATUS_META } from '../labels';

const CHART_HEIGHT = 300;
const monthFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
});

const IssuesPerMonth = ({ byMonth }: { byMonth: ReadonlyArray<TMonthCount> }): JSX.Element => {
  const theme = useMantineTheme();
  const isWide = useMediaQuery(`(min-width: ${theme.breakpoints.sm})`);
  const chartData = byMonth.map(({ month, count }) => ({
    month: monthFormat.format(new Date(`${month}-01T00:00:00Z`)),
    count,
  }));

  return (
    <Paper withBorder p="md" radius="md">
      <Title order={3} mb="md">
        Issues per month
      </Title>
      {chartData.length === 0 ? (
        <Text c="dimmed">No issues yet</Text>
      ) : (
        <BarChart
          data-testid="issues-per-month-chart"
          h={CHART_HEIGHT}
          data={chartData}
          dataKey="month"
          series={[{ name: 'count', label: 'Issues', color: 'blue.6' }]}
          tickLine="y"
          xAxisProps={{ interval: isWide ? 0 : 'preserveStartEnd' }}
        />
      )}
    </Paper>
  );
};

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
      <IssuesPerMonth byMonth={data.byMonth} />
    </Stack>
  );
};
