import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OUTPOST_CONTENT, OUTPOST_ZONE } from '../../test/road-support.ts';
import { armed, must, worldIn } from '../../test/support.ts';
import { loadContent } from '../content/content.ts';
import type { BossDef, BossPhase, Content, MonsterDef, ObjectiveDef, QuestDef, SkillDef, ZoneDef, ZonePack } from '../content/types.ts';
import type { BossSurge } from '../content/boss-types.ts';
import { distance } from '../math.ts';
import { stepBosses } from './boss.ts';
import { BOSS_SURGE, stepBossSurge } from './boss-surge.ts';
import { applyHit, offenceOf } from './combat.ts';
import { joinParty } from './party-join.ts';
import { monsterAttackRate } from './skills.ts';
import { stepWorld } from './step.ts';
import type { HazardState, MonsterState, World, WorldEvent } from './types.ts';

const CONTENT: Content = loadContent();
const ROOM: string = 'proving_ground';
const DT: number = 1 / 30;
const FAIR = { windup: 0.7, delay: 0.95, every: 3 } as const;

function defeated(objective: ObjectiveDef): readonly string[] {
  return objective.type === 'defeat' ? [objective.monster] : [];
}

const CAMPAIGN: readonly MonsterDef[] = [...new Set<string>([...CONTENT.quests.values()].flatMap((quest: QuestDef): readonly string[] => quest.objectives.flatMap(defeated)))]
  .map((id: string): MonsterDef => must(CONTENT.monsters.get(id), id))
  .filter((def: MonsterDef): boolean => def.boss !== null);

function phasesOf(def: MonsterDef): readonly BossPhase[] {
  return must(def.boss, def.id).phases;
}

function castsOf(phase: BossPhase): readonly string[] {
  return [...phase.skills.map((entry): string => entry.skill), ...phase.measure];
}

function fightWith(id: string): { readonly world: World; readonly boss: MonsterState } {
  const packs: ZonePack[] = [{ x: 28, z: 14, members: [{ monster: id, count: 1, mods: [] }], when: [] }];
  const zone: ZoneDef = { ...OUTPOST_ZONE, id: ROOM, level: 2, surge: null, packs, exits: [], waypoint: null, moments: null };
  const world: World = armed(worldIn({ ...OUTPOST_CONTENT, zones: new Map<string, ZoneDef>([...OUTPOST_CONTENT.zones, [zone.id, zone]]) }, ROOM, 11));
  const boss: MonsterState = must(world.monsters.find((monster: MonsterState): boolean => monster.def.boss !== null), id);
  boss.spawnTime = 0;
  boss.aggro = true;
  boss.action = null;
  world.player.stats.maxLife = 1_000_000;
  world.player.maxLife = 1_000_000;
  world.player.life = 1_000_000;
  return { world, boss };
}

function wound(world: World, boss: MonsterState, share: number): void {
  boss.life = Math.floor(boss.maxLife * share) + 1;
  const poke: SkillDef = { ...must(world.content.skills.get('cleave'), 'cleave'), damage: { type: 'physical', weaponPercent: 0, flatMin: 2, flatMax: 2 }, knockback: 0, stagger: 0 };
  world.events = [];
  applyHit(world, { ...offenceOf(world.player), damageMin: 1, damageMax: 1, damagePercent: 0, critChance: 0 }, boss, poke, { x: 0, z: -1 });
  stepBosses(world);
}

function surges(events: readonly WorldEvent[]): readonly Extract<WorldEvent, { type: 'boss_surge' }>[] {
  return events.filter((event: WorldEvent): event is Extract<WorldEvent, { type: 'boss_surge' }> => event.type === 'boss_surge');
}

void test('every campaign boss ends in a last phase of its own: a new attack, a storm surge and a faster pace, all with a readable warning', (): void => {
  assert.equal(CAMPAIGN.length, 16);
  for (const def of CAMPAIGN) {
    const phases: readonly BossPhase[] = phasesOf(def);
    const last: BossPhase = must(phases.at(-1), def.id);
    const before: ReadonlySet<string> = new Set<string>(phases.slice(0, -1).flatMap(castsOf));
    const added: readonly string[] = castsOf(last).filter((id: string): boolean => !before.has(id));
    assert.ok(phases.length >= 3, `${def.id} phases`);
    assert.ok(last.below <= 0.3 && last.below >= 0.1, `${def.id} last phase at ${last.below}`);
    assert.ok(added.length > 0, `${def.id} gains no attack`);
    for (const id of castsOf(last)) assert.ok(must(CONTENT.skills.get(id), id).windup >= FAIR.windup, id);
    const surge: BossSurge = must(last.surge ?? null, `${def.id} surge`);
    const falling: SkillDef = must(CONTENT.skills.get(surge.skill), surge.skill);
    assert.ok(falling.delivery.type === 'mark' && falling.delivery.delay >= FAIR.delay, `${surge.skill} lands too soon`);
    assert.equal(falling.lifeStrike, 0, surge.skill);
    assert.ok(surge.every >= FAIR.every, `${def.id} surges too often`);
    const previous: BossPhase = must(phases.at(-2), def.id);
    assert.ok((last.pace ?? 1) > 1 || last.beat < previous.beat, `${def.id} does not quicken`);
    assert.ok(must(def.boss, def.id).presence !== null, `${def.id} has no presence`);
  }
});

void test('a phase begins with a roar that shoves a hero standing close, and leaves one mid swing where he is', (): void => {
  const { world, boss } = fightWith('first_to_stop');
  world.player.pos = { x: boss.pos.x, z: boss.pos.z + 3 };
  world.player.action = null;
  world.player.knock = { x: 0, z: 0 };
  wound(world, boss, 0.6);
  assert.ok(Math.abs(world.player.knock.z - BOSS_SURGE.roarPush) < 1e-6);
  const far = fightWith('first_to_stop');
  far.world.player.pos = { x: far.boss.pos.x, z: far.boss.pos.z + 9 };
  far.world.player.knock = { x: 0, z: 0 };
  wound(far.world, far.boss, 0.6);
  assert.deepEqual(far.world.player.knock, { x: 0, z: 0 });
});

void test('the last phase drops its surge where each hero stands, after its opener has landed, and warns before it hurts', (): void => {
  const { world, boss } = fightWith('the_usurper');
  world.player.pos = { x: boss.pos.x, z: boss.pos.z + 6 };
  const last: BossPhase = must(phasesOf(boss.def).at(-1), 'last');
  const surge: BossSurge = must(last.surge ?? null, 'surge');
  wound(world, boss, last.below - 0.02);
  assert.equal(boss.phase, phasesOf(boss.def).length - 1);
  let openerLanded: number = Infinity;
  let first: number = Infinity;
  for (let step: number = 0; step < 600 && first === Infinity; step += 1) {
    const events: readonly WorldEvent[] = stepWorld(world, [], DT);
    if (events.some((event: WorldEvent): boolean => event.type === 'skill_impact' && event.skill.id === last.opener)) openerLanded = world.time;
    if (surges(events).length > 0) first = world.time;
  }
  assert.ok(openerLanded < Infinity, 'the opener never landed');
  assert.ok(first >= openerLanded + surge.first - DT * 2, `surged ${first - openerLanded}s after the opener`);
  const fallen: readonly HazardState[] = world.hazards.filter((hazard: HazardState): boolean => hazard.skill.id === surge.skill);
  assert.equal(fallen.length, 2);
  for (const hazard of fallen) assert.ok(hazard.timeLeft >= FAIR.delay);
});

void test('a surge falls on both heroes of a party, never while the boss is stunned, and stops when it dies', (): void => {
  const { world, boss } = fightWith('margin_clerk');
  world.player.pos = { x: boss.pos.x, z: boss.pos.z + 5 };
  const friend = joinParty(world, null, { x: boss.pos.x + 5, z: boss.pos.z + 5 });
  boss.phase = phasesOf(boss.def).length - 1;
  boss.nextSkill = null;
  stepBossSurge(world);
  const due: number = must(boss.surgeAt ?? null, 'surge time');
  world.time = due + 0.01;
  boss.tempo = 0;
  boss.tempoTime = 1;
  world.events = [];
  stepBossSurge(world);
  assert.equal(surges(world.events).length, 0);
  boss.tempo = 1;
  boss.tempoTime = 0;
  stepBossSurge(world);
  const spots = must(surges(world.events)[0] ?? null, 'surge').spots;
  assert.equal(spots.length, 2);
  for (const hero of [world.player, friend]) assert.ok(spots.some((spot): boolean => distance(spot, hero.pos) < 1e-6));
  boss.alive = false;
  world.events = [];
  world.time += 60;
  stepBossSurge(world);
  assert.equal(surges(world.events).length, 0);
});

void test('a phase with a pace shortens recoveries and cooldowns, never the warning', (): void => {
  const { world, boss } = fightWith('the_usurper');
  assert.equal(monsterAttackRate(world, boss), 1);
  const block: BossDef = must(boss.def.boss, 'boss');
  boss.phase = block.phases.length - 1;
  assert.equal(monsterAttackRate(world, boss), block.phases.at(-1)?.pace);
});
