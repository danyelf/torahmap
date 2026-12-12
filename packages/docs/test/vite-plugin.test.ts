// @vitest-environment node
import { resolve } from 'path';
import { describe, expect, it } from 'vitest';
import { fileWithin } from '../vite-plugin.ts';

describe('fileWithin', () => {
  const dir = resolve('/repo/docs/site/tanakh/pictures');

  it('finds a picture in its folder', () => {
    expect(fileWithin(dir, 'a.jpg')).toBe(resolve(dir, 'a.jpg'));
  });

  it('refuses a path that climbs out of the folder', () => {
    expect(fileWithin(dir, '../../../../package.json')).toBeNull();
    expect(fileWithin(dir, '/etc/passwd')).toBeNull();
  });
});
