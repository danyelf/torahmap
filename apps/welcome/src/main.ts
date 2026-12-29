// The welcome page's only script: it counts the visits and the questions opened.
import {
  configureAnalytics,
  reportUncaughtErrors,
  reportVisitEnd,
  trackQuestionOpen,
  trackWelcomeView,
} from '@torahmap/shell/analytics.ts';

configureAnalytics({ getMode: () => 'reader' });
reportUncaughtErrors();
trackWelcomeView();
reportVisitEnd();

/** Any button but the right one, which opens a menu: a middle click opens the question too. */
function countQuestion(event: MouseEvent): void {
  const link = (event.target as Element).closest<HTMLElement>('[data-question]');
  if (link && event.button !== 2) trackQuestionOpen(link.dataset.question!);
}
document.addEventListener('click', countQuestion);
document.addEventListener('auxclick', countQuestion);
