import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PadLike, PadTurn } from './pads.ts';
import { createPadReader, deadened } from './pads.ts';
import { nextSpot } from './pad-cursor.ts';
import { readCoop } from '../coop/options.ts';

function pad(index: number, down: readonly number[] = []): PadLike {
  return { index, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_: unknown, at: number) => ({ pressed: down.includes(at), value: down.includes(at) ? 1 : 0 })) };
}

void test('two pads keep their seats, and a press is fresh once', (): void => {
  let live: readonly (PadLike | null)[] = [null, pad(1)];
  const reader = createPadReader((): readonly (PadLike | null)[] => live);
  assert.equal(reader.read().length, 1);
  live = [pad(0), pad(1, [0])];
  let turns: readonly (PadTurn | null)[] = reader.read();
  assert.equal(turns.length, 2);
  assert.equal(turns[0]?.fresh('a'), true);
  turns = reader.read();
  assert.equal(turns[0]?.fresh('a'), false);
  assert.equal(turns[0]?.held('a'), true);
  live = [pad(0), null];
  assert.equal(reader.read().length, 1);
});

void test('small stick drift is ignored and full tilt is full speed', (): void => {
  assert.deepEqual(deadened(0.1, 0.1), { x: 0, y: 0 });
  assert.ok(Math.abs(deadened(1, 0).x - 1) < 1e-9);
});

void test('the menu cursor jumps to the nearest thing in the pressed direction', (): void => {
  assert.deepEqual(nextSpot({ x: 0, y: 0 }, [{ x: 0, y: 100 }, { x: 0, y: 40 }, { x: 0, y: -20 }], { x: 0, y: 1 }), { x: 0, y: 40 });
  assert.equal(nextSpot({ x: 0, y: 0 }, [{ x: -50, y: 0 }], { x: 1, y: 0 }), null);
});

void test('broken saved options fall back to easy with a computer partner', (): void => {
  assert.equal(readCoop('{oops').difficulty, 'story');
  assert.equal(readCoop('{"difficulty":"nope","partner":"player"}').partner, 'player');
});
