import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';

import type {
  TImportResult,
  TIssue,
  TIssueCreate,
  TIssueListParams,
  TIssueListResponse,
  TIssueStats,
  TIssueUpdate,
} from '#shared';

import type { ApiError } from './apiClient';
import { apiRequest, buildQueryString } from './apiClient';

const ISSUES_PATH = '/api/issues';
const ISSUES_KEY = ['issues'] as const;
const LIST_KEY = [...ISSUES_KEY, 'list'] as const;
const STATS_KEY = [...ISSUES_KEY, 'stats'] as const;

export const useIssueList = (
  query: TIssueListParams,
): UseQueryResult<TIssueListResponse, ApiError> =>
  useQuery<TIssueListResponse, ApiError>({
    queryKey: [...LIST_KEY, query],
    queryFn: () => apiRequest<TIssueListResponse>(`${ISSUES_PATH}${buildQueryString(query)}`),
    placeholderData: keepPreviousData,
  });

export const useIssueStats = (): UseQueryResult<TIssueStats, ApiError> =>
  useQuery<TIssueStats, ApiError>({
    queryKey: STATS_KEY,
    queryFn: () => apiRequest<TIssueStats>(`${ISSUES_PATH}/stats`),
  });

const useIssueMutation = <TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
): UseMutationResult<TData, ApiError, TVariables> => {
  const queryClient = useQueryClient();
  return useMutation<TData, ApiError, TVariables>({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ISSUES_KEY }),
  });
};

export const useCreateIssue = (): UseMutationResult<TIssue, ApiError, TIssueCreate> =>
  useIssueMutation((body: TIssueCreate) =>
    apiRequest<TIssue>(ISSUES_PATH, { method: 'POST', body }),
  );

export type TUpdateIssueVariables = { id: number; changes: TIssueUpdate };

export const useUpdateIssue = (): UseMutationResult<TIssue, ApiError, TUpdateIssueVariables> =>
  useIssueMutation(({ id, changes }: TUpdateIssueVariables) =>
    apiRequest<TIssue>(`${ISSUES_PATH}/${id}`, { method: 'PATCH', body: changes }),
  );

export const useDeleteIssue = (): UseMutationResult<void, ApiError, number> =>
  useIssueMutation((id: number) => apiRequest(`${ISSUES_PATH}/${id}`, { method: 'DELETE' }));

export const useImportIssues = (): UseMutationResult<TImportResult, ApiError, File> =>
  useIssueMutation((file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<TImportResult>(`${ISSUES_PATH}/import`, { method: 'POST', formData });
  });
