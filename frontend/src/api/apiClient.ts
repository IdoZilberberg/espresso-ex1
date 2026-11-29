import type { TApiError } from '#shared';

const NO_CONTENT_STATUS = 204;
const FALLBACK_ERROR_LABEL = 'Request failed';

export class ApiError extends Error {
  readonly apiError: TApiError;

  constructor(apiError: TApiError) {
    super(apiError.message);
    this.name = 'ApiError';
    this.apiError = apiError;
  }
}

export type TQueryParams = Record<string, string | number | undefined>;

export const buildQueryString = (params: TQueryParams): string => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query === '' ? '' : `?${query}`;
};

type TRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  formData?: FormData;
};

const readApiError = async (response: Response): Promise<TApiError> => {
  const fallback: TApiError = {
    statusCode: response.status,
    error: response.statusText || FALLBACK_ERROR_LABEL,
    message: `${FALLBACK_ERROR_LABEL} (${response.status})`,
  };
  try {
    return (await response.json()) as TApiError;
  } catch {
    return fallback;
  }
};

export const apiRequest = async <TResponse = void>(
  path: string,
  { method = 'GET', body, formData }: TRequestOptions = {},
): Promise<TResponse> => {
  const hasJsonBody = body !== undefined;
  const response = await fetch(path, {
    method,
    headers: hasJsonBody ? { 'Content-Type': 'application/json' } : undefined,
    body: hasJsonBody ? JSON.stringify(body) : formData,
  });
  if (!response.ok) throw new ApiError(await readApiError(response));
  if (response.status === NO_CONTENT_STATUS) return undefined as TResponse;
  return (await response.json()) as TResponse;
};
