// A map that draws nothing, for checks of what surrounds the map. The page asks its canvas for a
// WebGL 2 context; this answers with one that accepts every call and draws nothing, so the page
// starts as it does with real WebGL, minus the software rendering that dominates the layout
// suite's time. A WebGL call that would throw in a real browser is not caught here.
import { test as base } from '@playwright/test';
import { REAL_MAP } from './realMap.ts';

/** A run that wants screenshots needs the real map to take them of. */
export const SCREENSHOTS = !!process.env.SCREENSHOTS;

/** The least time a test on the real map gets: drawn in software, its first drawing alone can take
 *  several seconds. */
const REAL_MAP_TIMEOUT = 60_000;

/** Runs in the page before any of its scripts. */
function installFakeWebGL2(): void {
  const contexts = new WeakMap<HTMLCanvasElement, unknown>();
  let locations = 0;
  const fake = (canvas: HTMLCanvasElement): unknown => {
    const gl: unknown = new Proxy(
      { canvas },
      {
        get: (target, name) => {
          if (name in target) return target[name as keyof typeof target];
          if (typeof name === 'symbol' || name === 'then') return undefined;
          const key = String(name);
          if (/^[A-Z_0-9]+$/.test(key)) return 1;
          if (key === 'getShaderParameter' || key === 'getProgramParameter') return () => true;
          if (key.endsWith('InfoLog')) return () => '';
          if (key === 'getAttribLocation') return () => locations++;
          if (/^(create|getUniformLocation)/.test(key)) return () => ({});
          return () => undefined;
        },
      },
    );
    return gl;
  };
  const getContext = HTMLCanvasElement.prototype.getContext as (
    this: HTMLCanvasElement,
    ...args: unknown[]
  ) => unknown;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
    if (args[0] !== 'webgl2') return getContext.apply(this, args);
    if (!contexts.has(this)) contexts.set(this, fake(this));
    return contexts.get(this);
  } as typeof HTMLCanvasElement.prototype.getContext;
  (window as unknown as { fakeMap: boolean }).fakeMap = true;
}

/**
 * Runs in the page before any of its scripts. `append` throws at text, as it does on an iPhone
 * where something wraps it: the page adds text with the kit's `append`.
 */
function refuseText(): void {
  for (const { prototype } of [Element, DocumentFragment]) {
    prototype.append = new Proxy(prototype.append, {
      apply(append, parent, added: unknown[]) {
        const text = added.find((child) => !(child instanceof Node));
        if (text !== undefined) throw new TypeError(`append was given text, not a node: ${text}`);
        return Reflect.apply(append, parent, added);
      },
    });
  }
}

/**
 * `test` with the map faked, except for a test tagged REAL_MAP, as a check that reads pixels is,
 * and under SCREENSHOTS. Either way the page must add its text as nodes.
 */
export const test = base.extend({
  context: async ({ context }, use, testInfo) => {
    await context.addInitScript(refuseText);
    const realMap = SCREENSHOTS || testInfo.tags.includes(REAL_MAP);
    if (!realMap) await context.addInitScript(installFakeWebGL2);
    // A limit of 0, as under --debug, is none.
    else if (testInfo.timeout > 0)
      testInfo.setTimeout(Math.max(testInfo.timeout, REAL_MAP_TIMEOUT));
    await use(context);
  },
});

/** Whether the page's map is the fake. */
export const isFake = (page: import('@playwright/test').Page): Promise<boolean> =>
  page.evaluate(() => 'fakeMap' in window);
