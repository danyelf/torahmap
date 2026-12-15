import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  installReporter,
  reportError,
  trackOverlayPick,
  type Reporter,
} from '../packages/kit/src/data/report.ts';

const reporter = (): Reporter => ({ track: vi.fn(), error: vi.fn() });

afterEach(() => installReporter(null));

describe('report', () => {
  it('drops an event sent before a reporter is installed', () => {
    installReporter(null);
    expect(() => trackOverlayPick('authors', 'Ana Silva', 'quick')).not.toThrow();
  });

  it('passes events and errors to the installed reporter', () => {
    const r = reporter();
    installReporter(r);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    trackOverlayPick('authors', 'Ana Silva', 'quick');
    reportError('layout', 'Book not found', 'Placing Genesis');

    expect(r.track).toHaveBeenCalledWith('overlay_pick', {
      overlay: 'authors',
      pick: 'Ana Silva',
      how: 'quick',
      typed: '',
    });
    expect(r.error).toHaveBeenCalledWith('layout', 'Placing Genesis: Book not found');
  });

  it('logs an error to the console whether or not a reporter is installed', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    installReporter(null);

    reportError('layout', 'Book not found');

    expect(log).toHaveBeenCalledWith('layout:', 'Book not found');
  });
});
