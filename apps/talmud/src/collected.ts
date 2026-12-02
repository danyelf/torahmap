import dates from './collected.json';
import { collectedMonth } from '@torahmap/shell/credits.ts';

export const collectedOn = (source: keyof typeof dates) => collectedMonth(dates[source]);
