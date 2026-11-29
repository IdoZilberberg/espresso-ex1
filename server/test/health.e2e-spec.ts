import { describe, expect, it } from 'vitest';

import { useTestApp } from './helpers.js';

describe('GET /api/health', () => {
  const { http } = useTestApp();

  it('returns ok', async () => {
    const response = await http().get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('answers unknown routes with the API error shape', async () => {
    const response = await http().get('/api/nope');
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      statusCode: 404,
      error: 'Not Found',
      message: 'Cannot GET /api/nope',
    });
  });
});
