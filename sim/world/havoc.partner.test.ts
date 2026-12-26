import assert from 'node:assert/strict';
import { test } from 'node:test';
import { armed, must, withoutGlitches, worldIn } from '../../test/support.ts';
import { loadContent } from '../content/content.ts';
import type { Content } from '../content/types.ts';
import { createPartnerMind, partnerCommands } from '../coop/partner-bot.ts';
import { joinPartner } from '../coop/partner.ts';
import { generateItem } from '../items.ts';
import { createRng } from '../rng.ts';
import { stepWorld } from './step.ts';
import type { MonsterState, PlayerState, World, WorldEvent } from './types.ts';

const CONTENT: Content = loadContent();
const DT: number = 1 / 30;

void test('a hero fighting beside the computer partner sets off Havoc Strikes, and alone never does', (): void => {
  for (const together of [true, false]) {
    const world: World = withoutGlitches(armed(worldIn(CONTENT, 'keepers_gate', 5)));
    world.player.level = 9;
    world.player.equipped.weapon = generateItem(CONTENT, createRng(3), 900, 9, 'warden_shortsword', 'common');
    const boss: MonsterState = must(world.monsters.find((monster: MonsterState): boolean => monster.def.boss !== null), 'boss');
    boss.spawnTime = 0;
    boss.aggro = true;
    boss.maxLife = 1_000_000;
    boss.life = boss.maxLife;
    world.player.pos = { x: boss.pos.x, z: boss.pos.z + 1.8 };
    const partner: PlayerState | null = together ? joinPartner(world) : null;
    const mind = createPartnerMind();
    const events: WorldEvent[] = [];
    for (let step: number = 0; step < 20 / DT; step += 1) {
      for (const hero of world.heroes) hero.life = hero.maxLife;
      events.push(...stepWorld(world, [{ type: 'skill', slot: 0, aim: boss.pos, targetId: boss.id }, ...(partner === null ? [] : partnerCommands(world, partner, mind, DT))], DT));
    }
    const strikes: number = events.filter((event: WorldEvent): boolean => event.type === 'havoc_strike').length;
    assert.ok(together ? strikes >= 1 && strikes <= 4 : strikes === 0, `${strikes} strikes, together ${together}`);
  }
});
