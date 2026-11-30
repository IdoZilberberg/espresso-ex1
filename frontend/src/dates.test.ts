import { describe, expect, it } from 'vitest';

import { formatDateTime } from './dates';

describe('formatDateTime', () => {
  it.each([
    ['2026-01-05T14:07:00Z', 'Jan 05 2026, 14:07'],
    ['2025-12-31T23:59:59Z', 'Dec 31 2025, 23:59'],
    ['2025-03-01T00:00:00Z', 'Mar 01 2025, 00:00'],
    ['2025-07-04T12:30:00Z', 'Jul 04 2025, 12:30'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatDateTime(value, 'UTC')).toBe(expected);
  });

  it('uses the given time zone', () => {
    expect(formatDateTime('2025-12-31T23:30:00Z', 'Asia/Jerusalem')).toBe('Jan 01 2026, 01:30');
  });
});
