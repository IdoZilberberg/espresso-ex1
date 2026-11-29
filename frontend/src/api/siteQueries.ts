import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';

import type { TSite, TSiteCreate } from '#shared';

import type { ApiError } from './apiClient';
import { apiRequest } from './apiClient';

const SITES_PATH = '/api/sites';
const SITES_KEY = ['sites'] as const;

export const useSites = (): UseQueryResult<TSite[], ApiError> =>
  useQuery<TSite[], ApiError>({
    queryKey: SITES_KEY,
    queryFn: () => apiRequest<TSite[]>(SITES_PATH),
  });

export const useCreateSite = (): UseMutationResult<TSite, ApiError, TSiteCreate> => {
  const queryClient = useQueryClient();
  return useMutation<TSite, ApiError, TSiteCreate>({
    mutationFn: (body) => apiRequest<TSite>(SITES_PATH, { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SITES_KEY }),
  });
};
