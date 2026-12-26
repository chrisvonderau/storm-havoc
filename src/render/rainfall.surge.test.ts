import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RAINFALL, surgedRain } from './rainfall.ts';

void test('a storm over a rainy zone rains harder, less so on a phone, and never past what the zone can draw', (): void => {
  const weather = { rain: 0.6, lightning: null } as const;
  assert.equal(surgedRain(weather, 0, false), 0.6);
  assert.equal(surgedRain(weather, RAINFALL.surgeFrom, false), 0.6);
  assert.ok(surgedRain(weather, 1, false) > surgedRain(weather, 1, true));
  assert.ok(surgedRain(weather, 1, true) > 0.6);
  assert.equal(surgedRain({ rain: 0.9, lightning: null }, 1, false), 1);
});

void test('a roofed zone stays dry, and a zone with lightning alone breaks into rain', (): void => {
  assert.equal(surgedRain({ rain: 0, lightning: null }, 1, false), 0);
  const open = { rain: 0, lightning: { first: 1, min: 4, max: 8, cluster: { chance: 0, min: 0, max: 0, most: 1 }, kinds: { sheet: 1, near: 0, fork: 0 } } };
  assert.equal(surgedRain(open, 0, false), 0);
  assert.equal(surgedRain(open, 1, false), RAINFALL.surgeBare);
});
