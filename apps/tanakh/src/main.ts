// The Tanakh map: the app shell given the Tanakh.
import { createApp } from '@torahmap/shell/main.ts';
import { reportUncaughtErrors } from '@torahmap/shell/analytics.ts';
import { reportError } from '@torahmap/kit/data/report.ts';
import { tanakhText } from './text.ts';

reportUncaughtErrors();
createApp(tanakhText).catch((error) => reportError('main', error));
