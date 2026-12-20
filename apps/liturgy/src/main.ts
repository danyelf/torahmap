// The liturgy map: the app shell given the day the link names.
import { createApp } from '@torahmap/shell/main.ts';
import { reportUncaughtErrors } from '@torahmap/shell/analytics.ts';
import { reportError } from '@torahmap/kit/data/report.ts';
import { dayFrom } from './days.ts';
import { liturgyText } from './text.ts';

reportUncaughtErrors();
createApp(liturgyText(dayFrom(location.search))).catch((error) => reportError('main', error));
