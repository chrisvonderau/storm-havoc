import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MarkDelivery } from '../content/combat-types.ts';
import type { Vec2 } from '../math.ts';
import { markSpots } from './hazards.ts';

const BASE: MarkDelivery = { type: 'mark', range: 10, radius: 1, delay: 1, count: 9, spacing: 2, step: 0 };
const AT: Vec2 = { x: 3, z: 4 };

function reach(spot: Vec2): number {
  return Math.hypot(spot.x - AT.x, spot.z - AT.z);
}

void test('a ring of marks leaves its middle safe', (): void => {
  const spots: readonly Vec2[] = markSpots({ ...BASE, pattern: 'ring', count: 8, spacing: 3.4 }, AT, { x: 0, z: 1 });
  assert.equal(spots.length, 8);
  for (const spot of spots) assert.ok(Math.abs(reach(spot) - 3.4) < 1e-9);
});

void test('a cross of marks opens from its middle along four arms', (): void => {
  const spots: readonly Vec2[] = markSpots({ ...BASE, pattern: 'cross' }, AT, { x: 0, z: 1 });
  assert.deepEqual(spots.map((spot: Vec2): number => Math.round(reach(spot))), [0, 2, 2, 2, 2, 4, 4, 4, 4]);
  assert.ok(spots.every((spot: Vec2): boolean => Math.abs(spot.x - AT.x) < 1e-9 || Math.abs(spot.z - AT.z) < 1e-9));
});

void test('marks with no pattern still lie in a row centred on the target', (): void => {
  const spots: readonly Vec2[] = markSpots({ ...BASE, count: 3 }, AT, { x: 0, z: 1 });
  assert.deepEqual(spots, [{ x: 3, z: 2 }, { x: 3, z: 4 }, { x: 3, z: 6 }]);
});
