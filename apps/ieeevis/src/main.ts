// The IEEE VIS 2026 map: the app shell given the program.
import { createApp } from '@torahmap/shell/main.ts';
import { reportUncaughtErrors } from '@torahmap/shell/analytics.ts';
import { reportError } from '@torahmap/kit/data/report.ts';
import { ieeevisText } from './text.ts';

reportUncaughtErrors();
createApp(ieeevisText).catch((error) => reportError('main', error));
