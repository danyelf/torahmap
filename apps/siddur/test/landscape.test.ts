import { beforeEach, describe, expect, it, vi } from 'vitest';
import { showLandscapeHint } from '../src/landscape.ts';

describe('the hint to hold the phone sideways', () => {
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.body.appendChild(document.createElement('div'));
  });

  it('is a button that goes full screen, then locks to landscape', async () => {
    const calls: string[] = [];
    const fullscreen = vi.fn(async () => {
      calls.push('fullscreen');
    });
    const lock = vi.fn(async (orientation: 'landscape') => {
      calls.push(`lock ${orientation}`);
    });
    showLandscapeHint(container, { fullscreen, lock });
    container.querySelector('button')!.click();
    await vi.waitFor(() => expect(calls).toEqual(['fullscreen', 'lock landscape']));
  });

  it('does not lock when full screen is refused, and the refusal is not an error', async () => {
    const lock = vi.fn(async () => {});
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    showLandscapeHint(container, { fullscreen: () => Promise.reject(new Error('no')), lock });
    container.querySelector('button')!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    process.off('unhandledRejection', unhandled);
    expect(lock).not.toHaveBeenCalled();
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('is words to turn the phone where the page cannot lock the screen', () => {
    showLandscapeHint(container, { fullscreen: async () => {} });
    expect(container.querySelector('button')).toBeNull();
    expect(container.querySelector('.landscape-turn')).not.toBeNull();
  });
});
