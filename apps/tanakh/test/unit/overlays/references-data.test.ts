// Checks on the generated counts. Regenerate them with scripts/overlays/commentary/refresh.sh.

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { COMMENTATORS } from '@torahmap/overlay-catalog';
import { referencesOverlay } from '../../../src/overlays/references';
import type { ReferenceCounts } from '../../../src/overlays/references/data.ts';

const counts: ReferenceCounts = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'public', 'data', referencesOverlay.data.counts),
    'utf-8',
  ),
);

describe('the shipped commentary counts', () => {
  it('name exactly the commentators the menu offers', () => {
    const named = new Set<string>();
    for (const chapters of Object.values(counts)) {
      for (const verses of Object.values(chapters)) {
        for (const entry of Object.values(verses)) {
          for (const name of [...(entry.commentators ?? []), ...Object.keys(entry.citedBy ?? {})]) {
            named.add(name);
          }
        }
      }
    }
    expect([...named].sort()).toEqual([...COMMENTATORS].sort());
  });
});
