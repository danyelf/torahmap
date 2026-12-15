import { describe, expect, it } from 'vitest';
import { collectedMonth } from '../src/text/credits.ts';

describe('collectedMonth', () => {
  it('keeps a date in its own month whatever the time zone', () => {
    expect(collectedMonth('2026-09-01')).toBe(collectedMonth('2026-09-30'));
    expect(collectedMonth('2026-09-01')).not.toBe(collectedMonth('2026-08-31'));
  });

  it('tells years apart', () => {
    expect(collectedMonth('2026-09-01')).not.toBe(collectedMonth('2025-09-01'));
  });
});
