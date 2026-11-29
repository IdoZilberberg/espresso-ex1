import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import type { Mock } from 'vitest';

type TMockResponse = { status?: number; body?: unknown };

export const jsonResponse = ({ status = 200, body }: TMockResponse = {}): Response =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export const stubFetch = (
  handler: (url: string, init: RequestInit | undefined) => Response | Promise<Response>,
): Mock<typeof fetch> => {
  const fetchMock = vi.fn<typeof fetch>((input, init) => {
    return Promise.resolve(handler(String(input), init));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

export const renderWithProviders = (ui: ReactElement, route = '/'): RenderResult => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <MantineProvider env="test">
      <Notifications />
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>,
  );
};
