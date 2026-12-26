import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadContent } from '../content/content.ts';
import type { MonsterState, PlayerState, World, WorldEvent } from '../world/types.ts';
import { armed, must, withoutGlitches, worldIn } from '../../test/support.ts';
import { stepWorld } from '../world/step.ts';
import type { DifficultyId } from '../world/difficulty.ts';
import { spawnMonster } from '../world/spawn.ts';
import { applyHit, offenceOf } from '../world/combat.ts';
import { distance } from '../math.ts';
import { generateItem } from '../items.ts';
import { createRng } from '../rng.ts';
import { createPartnerMind, partnerCommands } from './partner-bot.ts';
import { dismissPartner, joinPartner, PARTNER, partnerMayJoin, partnerOf, recallPartner, tendPartner } from './partner.ts';

const content = loadContent();

function campaign(level: number = 1): World {
  const world: World = withoutGlitches(armed(worldIn(content, 'keepers_gate', 5)));
  world.player.level = level;
  world.player.equipped.weapon = generateItem(content, createRng(3), 900, level, 'warden_shortsword', 'common');
  return world;
}

function run(world: World, seconds: number): WorldEvent[] {
  const mind = createPartnerMind();
  const events: WorldEvent[] = [];
  for (let at: number = 0; at < seconds; at += 1 / 30) {
    const partner: PlayerState | null = partnerOf(world);
    events.push(...stepWorld(world, partner === null ? [] : partnerCommands(world, partner, mind, 1 / 30), 1 / 30));
    tendPartner(world);
  }
  return events;
}

test('the Warden joins armed, dressed and at the hero level', (): void => {
  const world: World = campaign(9);
  assert.equal(partnerMayJoin(world), true);
  const partner: PlayerState = joinPartner(world);
  assert.equal(partner.level, 9);
  assert.equal(must(partner.equipped.weapon, 'weapon').base, 'warden_broadsword');
  assert.ok(partner.skills[0] !== null && partner.skills[1] !== null && partner.skills[5] !== null);
  assert.equal(joinPartner(world), partner);
  assert.equal(world.heroes.length, 2);
});

test('the Warden wears his own clothes from the first level', (): void => {
  const partner: PlayerState = joinPartner(campaign(1));
  assert.deepEqual([partner.equipped.chest?.base, partner.equipped.legs?.base, partner.equipped.feet?.base, partner.equipped.head?.base], ['warden_jerkin', 'warden_breeches', 'warden_boots', 'wayfarer_hood']);
});

test('the Warden kills what attacks the hero and leaves the loot to the hero', (): void => {
  const world: World = campaign(6);
  world.player.invulnerable = 999;
  const partner: PlayerState = joinPartner(world);
  world.player.life = 100000;
  const foe: MonsterState = spawnMonster(world, must(content.monsters.get('unfinished_brute'), 'brute'), 0, { x: world.player.pos.x + 3, z: world.player.pos.z }, { summonerId: null, scatter: 0, revived: false, level: 6 });
  if (!world.monsters.includes(foe)) world.monsters.push(foe);
  foe.aggro = true;
  const events: WorldEvent[] = run(world, 20);
  assert.ok(events.some((event): boolean => event.type === 'damage' && event.sourceId === partner.id && event.targetTeam === 'monster'));
  assert.equal(foe.alive, false);
  assert.ok(world.ground.every((ground): boolean => ground.owner !== partner.id));
});

test('the Warden follows, is recalled when far, and rises after falling', (): void => {
  const world: World = campaign(4);
  world.monsters = [];
  const partner: PlayerState = joinPartner(world);
  partner.pos = { x: world.player.pos.x + PARTNER.recall + 5, z: world.player.pos.z };
  tendPartner(world);
  assert.ok(distance(partner.pos, world.player.pos) < PARTNER.snap);
  partner.life = 0;
  partner.alive = false;
  partner.death = { killer: 'test', skill: 'test', elapsed: 0, xpLost: 0 };
  run(world, PARTNER.rise + 0.5);
  assert.equal(partner.alive, true);
});

test('dismissing the Warden returns to a lone hero', (): void => {
  const world: World = campaign();
  joinPartner(world);
  dismissPartner(world);
  assert.equal(world.party, null);
  assert.equal(world.heroes.length, 1);
});

test('story difficulty softens blows and thins foes, nightmare does the reverse', (): void => {
  const measure = (difficulty: DifficultyId): { life: number; taken: number } => {
    const world: World = campaign();
    world.difficulty = difficulty;
    const def = must(content.monsters.get('unfinished_brute'), 'brute');
    const foe: MonsterState = spawnMonster(world, def, 0, world.player.pos, { summonerId: null, scatter: 0, revived: false, level: 5 });
    const skill = must(content.skills.get('cleave'), 'cleave');
    world.player.life = 100000;
    world.rng.reseed(2);
    applyHit(world, offenceOf(foe), world.player, skill, { x: 0, z: 1 });
    return { life: foe.maxLife, taken: 100000 - world.player.life };
  };
  const [story, normal, nightmare] = [measure('story'), measure('normal'), measure('nightmare')];
  assert.ok(story.life < normal.life && normal.life < nightmare.life);
  assert.ok(story.taken < normal.taken && normal.taken < nightmare.taken);
});
