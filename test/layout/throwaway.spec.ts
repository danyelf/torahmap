import { expect } from '@playwright/test';
import { test } from '../browser/fakeMap.ts';
import { REAL_MAP } from '../browser/realMap.ts';

test.only('fails on purpose, in the real-map half', { tag: REAL_MAP }, () => {
  expect(1).toBe(2);
});

test.only('passes, in the fake-map half', () => {
  expect(1).toBe(1);
});
