import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOOP_WINDOW, loopWindow } from './loop-window.ts';

void test('a loop runs one exact period inside its padding', (): void => {
  assert.deepEqual(loopWindow(20, 20.5), { start: LOOP_WINDOW.leadSeconds, end: LOOP_WINDOW.leadSeconds + 20 });
});

void test('a file with no period, or too short for it, loops whole', (): void => {
  assert.equal(loopWindow(undefined, 20), null);
  assert.equal(loopWindow(20, 20), null);
});
