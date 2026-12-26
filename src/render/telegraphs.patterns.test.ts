import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../../test/support.ts';
import { Color } from 'three';
import { loadContent } from '../../sim/content/content.ts';
import type { Content, SkillDef } from '../../sim/content/types.ts';
import { telegraphFor } from './effect-shapes.ts';
import { oneSpot } from './telegraphs.ts';

const CONTENT: Content = loadContent();

function lightsOf(skill: SkillDef): number {
  return telegraphFor(skill.delivery, new Color(), 0).lights.length;
}

void test('a wind-up shows every mark of a ring or a cross with no lane between them, and a row keeps its lane', (): void => {
  assert.equal(lightsOf(must(CONTENT.skills.get('reckoner_twelve'), 'ring')), 10);
  assert.equal(lightsOf(must(CONTENT.skills.get('loom_crossed_threads'), 'cross')), 9);
  assert.equal(lightsOf(must(CONTENT.skills.get('usurper_fault'), 'row')), 9);
});

void test('a mark that has fallen warns only of its own ground, so the safe middle of a ring stays dark', (): void => {
  for (const id of ['reckoner_twelve', 'loom_crossed_threads', 'ledger_tally', 'surge_hours']) assert.equal(lightsOf(oneSpot(must(CONTENT.skills.get(id), id))), 1, id);
});
