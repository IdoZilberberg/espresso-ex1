import { SEVERITIES, STATUSES } from '#shared';
import type { TSeverity, TStatus } from '#shared';

type TMeta = { label: string; color: string };

export const STATUS_META: Record<TStatus, TMeta> = {
  open: { label: 'Open', color: 'blue' },
  in_progress: { label: 'In Progress', color: 'yellow' },
  resolved: { label: 'Resolved', color: 'green' },
};

export const SEVERITY_META: Record<TSeverity, TMeta> = {
  minor: { label: 'Minor', color: 'gray' },
  major: { label: 'Major', color: 'orange' },
  critical: { label: 'Critical', color: 'red' },
};

export const STATUS_OPTIONS = STATUSES.map((value) => ({
  value,
  label: STATUS_META[value].label,
}));
export const SEVERITY_OPTIONS = SEVERITIES.map((value) => ({
  value,
  label: SEVERITY_META[value].label,
}));

export const pickOption = <T extends string>(
  options: ReadonlyArray<T>,
  value: string | null,
): T | undefined => options.find((option) => option === value);
