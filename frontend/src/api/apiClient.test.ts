import { describe, expect, it } from 'vitest';

import { ApiError, apiRequest, buildQueryString } from './apiClient';
import { jsonResponse, stubFetch } from '../testUtils';

describe('buildQueryString', () => {
  it.each([
    ['skips undefined values', { q: undefined, page: 1 }, '?page=1'],
    ['skips empty strings', { q: '', status: 'open' }, '?status=open'],
    ['encodes special characters', { q: 'a b&c' }, '?q=a+b%26c'],
    ['returns empty string when nothing is set', { q: undefined }, ''],
  ])('%s', (_name, params, expected) => {
    expect(buildQueryString(params)).toBe(expected);
  });
});

describe('apiRequest', () => {
  it('sends JSON body and parses the JSON response', async () => {
    const fetchMock = stubFetch(() => jsonResponse({ status: 201, body: { id: 1 } }));

    const result = await apiRequest<{ id: number }>('/api/issues', {
      method: 'POST',
      body: { title: 'x' },
    });

    expect(result).toEqual({ id: 1 });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/issues');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"title":"x"}');
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
  });

  it('returns undefined for 204 responses', async () => {
    stubFetch(() => new Response(null, { status: 204 }));
    await expect(apiRequest('/api/issues/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('throws ApiError carrying the TApiError body on non-2xx', async () => {
    const apiError = {
      statusCode: 400,
      error: 'Bad Request',
      message: 'Validation failed',
      details: [{ path: 'title', message: 'Required' }],
    };
    stubFetch(() => jsonResponse({ status: 400, body: apiError }));

    const error = await apiRequest('/api/issues').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).apiError).toEqual(apiError);
    expect((error as ApiError).message).toBe('Validation failed');
  });

  it('throws ApiError with a fallback body when the error response is not JSON', async () => {
    stubFetch(() => new Response('<html>oops</html>', { status: 502 }));

    const error = await apiRequest('/api/issues').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).apiError.statusCode).toBe(502);
  });
});
