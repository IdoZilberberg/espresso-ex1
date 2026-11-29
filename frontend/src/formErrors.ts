import type { z } from 'zod';

import type { ApiError } from './api/apiClient';

export type TFieldErrors = Record<string, string>;

export const validateWithSchema = <TSchema extends z.ZodType>(
  schema: TSchema,
  values: unknown,
): { data: z.output<TSchema>; errors: null } | { data: null; errors: TFieldErrors } => {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data, errors: null };

  const errors: TFieldErrors = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? '');
    if (field in errors) continue;
    errors[field] = issue.message;
  }
  return { data: null, errors };
};

export const apiErrorToFieldErrors = (error: ApiError): TFieldErrors => {
  const errors: TFieldErrors = {};
  for (const detail of error.apiError.details ?? []) {
    errors[detail.path] = detail.message;
  }
  return errors;
};
