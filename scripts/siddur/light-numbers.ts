// How long the next verse takes to light, and how far off the tip is when it starts, for each share
// of a hop, on the page's own pace. Run with: node scripts/siddur/light-numbers.ts

import { cubicsLength } from '@torahmap/engine';
import { stepOf } from '@torahmap/siddur/hops.ts';
import { smoothPace } from '@torahmap/siddur/pace.ts';
import { smoothHops } from '@torahmap/siddur/spline.ts';
import { pointers } from './pageHops.ts';

/** About the zoom that fits the whole map on a desktop. */
const ZOOM = 0.25;

const lengths = smoothHops(pointers, ZOOM).map((hop) => cubicsLength(hop));
const hopMs = pointers.map((hop) => stepOf(hop).ms);
const pace = smoothPace(lengths, hopMs);

const STEPS = 2000;
for (const share of [0.1, 0.2, 0.3, 0.4, 1]) {
  const times = lengths.map((_, k) => {
    let i = STEPS;
    while (i > 0 && pace(k + (i - 1) / STEPS) >= k + 1 - share) i--;
    return (1 - i / STEPS) * hopMs[k];
  });
  const off = lengths.map((length) => length * share * ZOOM);
  const at = (values: number[], q: number) =>
    Math.round([...values].sort((a, b) => a - b)[Math.round(q * (values.length - 1))]);
  const spread = (values: number[]) => [0, 0.1, 0.5, 0.9, 1].map((q) => at(values, q)).join(' / ');
  console.log(
    `${share}: ms ${spread(times)}; px off ${spread(off)} (least, 10%, middle, 90%, most)`,
  );
}
