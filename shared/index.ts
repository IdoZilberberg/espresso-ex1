import { z } from 'zod';

export const SEVERITIES = ['minor', 'major', 'critical'] as const;
export const STATUSES = ['open', 'in_progress', 'resolved'] as const;

export type TSeverity = (typeof SEVERITIES)[number];
export type TStatus = (typeof STATUSES)[number];

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 5000;
export const SITE_MAX_LENGTH = 100;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

const requiredText = (maxLength: number): z.ZodString =>
  z.string().trim().min(1, 'Required').max(maxLength);

const issueFields = {
  title: requiredText(TITLE_MAX_LENGTH),
  description: requiredText(DESCRIPTION_MAX_LENGTH),
  site: requiredText(SITE_MAX_LENGTH),
  severity: z.enum(SEVERITIES),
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
});

export const csvIssueRowSchema = issueCreateSchema.extend({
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

export type TIssue = {
  id: number;
  title: string;
  description: string;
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

export type TIssueStats = {
  byStatus: Record<TStatus, number>;
  bySeverity: Record<TSeverity, number>;
};

export type TImportRowError = {
  row: number;
  errors: ReadonlyArray<string>;
};

export type TImportResult = {
  imported: number;
  rejected: ReadonlyArray<TImportRowError>;
};

export type TApiError = {
  statusCode: number;
  error: string;
  message: string;
  details?: ReadonlyArray<{ path: string; message: string }>;
};
