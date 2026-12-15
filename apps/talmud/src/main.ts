// The Talmud map: the app shell given the Talmud.
import { createApp } from '@torahmap/shell/main.ts';
import { reportUncaughtErrors } from '@torahmap/shell/analytics.ts';
import { reportError } from '@torahmap/kit/data/report.ts';
import { talmudText } from './text.ts';

reportUncaughtErrors();
createApp(talmudText).catch((error) => reportError('main', error));
