import { z } from 'zod';

export const SEVERITIES = ['minor', 'major', 'critical'] as const;
export const STATUSES = ['open', 'in_progress', 'resolved'] as const;
export const SORT_FIELDS = ['id', 'title', 'site', 'severity', 'status', 'createdAt'] as const;
export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export const LOCATIONS = ['US', 'UK', 'EU', 'JP'] as const;

export type TSeverity = (typeof SEVERITIES)[number];
export type TStatus = (typeof STATUSES)[number];
export type TSortField = (typeof SORT_FIELDS)[number];
export type TSortDirection = (typeof SORT_DIRECTIONS)[number];
export type TLocation = (typeof LOCATIONS)[number];

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 5000;
export const SITE_MAX_LENGTH = 100;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

const requiredText = (maxLength: number): z.ZodString =>
  z.string().trim().min(1, 'Required').max(maxLength);

const issueTextFields = {
  title: requiredText(TITLE_MAX_LENGTH),
  description: requiredText(DESCRIPTION_MAX_LENGTH),
  severity: z.enum(SEVERITIES),
};

const issueFields = {
  ...issueTextFields,
  siteId: z.number({ error: 'Required' }).int().positive(),
};

export const issueCreateSchema = z.object({
  ...issueFields,
  status: z.enum(STATUSES).default('open'),
});

export const issueUpdateSchema = z
  .object({ ...issueFields, status: z.enum(STATUSES) })
  .partial()
  .refine((update) => Object.keys(update).length > 0, {
    message: 'At least one field is required',
  });

const blankToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export const issueListQuerySchema = z.object({
  q: z.preprocess(blankToUndefined, z.string().trim().optional()),
  status: z.enum(STATUSES).optional(),
  severity: z.enum(SEVERITIES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  sortBy: z.enum(SORT_FIELDS).default('createdAt'),
  sortDir: z.enum(SORT_DIRECTIONS).default('desc'),
});

export const siteCreateSchema = z.object({
  name: requiredText(SITE_MAX_LENGTH),
  location: z.enum(LOCATIONS),
});

export const csvIssueRowSchema = z.object({
  ...issueTextFields,
  site: requiredText(SITE_MAX_LENGTH),
  status: z.preprocess(blankToUndefined, z.enum(STATUSES).default('open')),
  createdAt: z.preprocess(
    blankToUndefined,
    z.iso
      .datetime({ offset: true })
      .transform((value) => new Date(value))
      .optional(),
  ),
});

export type TIssueCreate = z.input<typeof issueCreateSchema>;
export type TIssueUpdate = z.infer<typeof issueUpdateSchema>;
export type TIssueListQuery = z.input<typeof issueListQuerySchema>;
export type TIssueListParams = z.output<typeof issueListQuerySchema>;
export type TCsvIssueRow = z.infer<typeof csvIssueRowSchema>;
export type TSiteCreate = z.infer<typeof siteCreateSchema>;

export type TSite = {
  id: number;
  name: string;
  location: TLocation;
};

export type TIssue = {
  id: number;
  title: string;
  description: string;
  siteId: number;
  site: string;
  severity: TSeverity;
  status: TStatus;
  createdAt: string;
  updatedAt: string;
};

export type TIssueListResponse = {
  items: ReadonlyArray<TIssue>;
  total: number;
  page: number;
  pageSize: number;
};

export type TMonthCount = {
  month: string;
  count: number;
};

export type TIssueStats = {
  byStatus: Record<TStatus, number>;
  bySeverity: Record<TSeverity, number>;
  byMonth: ReadonlyArray<TMonthCount>;
};

export type TImportRowError = {
  row: number;
  errors: ReadonlyArray<string>;
  csvLine: string;
};

export type TImportResult = {
  imported: number;
  rejected: ReadonlyArray<TImportRowError>;
  csvHeader: string;
};

export type TApiError = {
  statusCode: number;
  error: string;
  message: string;
  details?: ReadonlyArray<{ path: string; message: string }>;
};
