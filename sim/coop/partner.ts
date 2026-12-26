import type { Content, ItemSlot } from '../content/types.ts';
import { generateItem } from '../items.ts';
import { distance } from '../math.ts';
import type { Vec2 } from '../math.ts';
import { nearestWalkable } from '../nav/grid.ts';
import { createRng } from '../rng.ts';
import { key } from '../text/translate.ts';
import { refreshHero } from '../world/character.ts';
import { revive } from '../world/death.ts';
import { joinParty, leaveParty } from '../world/party-join.ts';
import type { ItemInstance, PlayerState, World } from '../world/types.ts';

export interface KitStep {
  readonly level: number;
  readonly base: string;
}

export const PARTNER = {
  name: key('Warden Guide'),
  hero: 'man',
  opening: 'between',
  seed: 7411,
  beside: 2.4,
  snap: 6,
  tether: 12,
  recall: 18,
  rise: 7,
  regear: 4,
  bar: [
    { skill: 'cleave', level: 1 },
    { skill: 'thunderclap', level: 3 },
    { skill: 'storm_bolt', level: 2 },
    { skill: 'standing_storm', level: 9 },
    { skill: 'downdraught', level: 14 },
    { skill: 'dodge_roll', level: 1 },
  ],
} as const;

const KIT: Readonly<Partial<Record<ItemSlot, readonly KitStep[]>>> = {
  weapon: [{ level: 1, base: 'warden_shortsword' }, { level: 8, base: 'warden_broadsword' }, { level: 17, base: 'windcutter' }, { level: 31, base: 'deepcut_sabre' }],
  chest: [{ level: 1, base: 'traveller_coat' }, { level: 6, base: 'warden_jerkin' }, { level: 11, base: 'stormwarden_plate' }, { level: 36, base: 'citadel_plate' }],
  legs: [{ level: 1, base: 'traveller_trousers' }, { level: 7, base: 'warden_breeches' }],
  feet: [{ level: 1, base: 'traveller_boots' }, { level: 6, base: 'warden_boots' }],
  hands: [{ level: 6, base: 'warden_gloves' }],
  head: [{ level: 2, base: 'wayfarer_hood' }],
};

const KIT_SLOTS: readonly ItemSlot[] = ['weapon', 'head', 'chest', 'hands', 'legs', 'feet'];

export function kitBase(slot: ItemSlot, level: number): string | null {
  return KIT[slot]?.findLast((step: KitStep): boolean => step.level <= level)?.base ?? null;
}

export function partnerBases(level: number): string[] {
  return KIT_SLOTS.map((slot: ItemSlot): string | null => kitBase(slot, level)).filter((base: string | null): base is string => base !== null);
}

function kitRarity(content: Content, level: number): string | null {
  const wanted: string = level >= 20 ? 'rare' : level >= 6 ? 'magic' : 'common';
  return content.rarities.find((rarity): boolean => rarity.id === wanted)?.id ?? content.rarities[0]?.id ?? null;
}

function dressPartner(world: World, partner: PlayerState): void {
  for (const slot of KIT_SLOTS) {
    const base: string | null = kitBase(slot, partner.level);
    if (base === null) continue;
    const item: ItemInstance | null = generateItem(world.content, createRng(PARTNER.seed + partner.level * 31 + KIT_SLOTS.indexOf(slot)), world.nextItemUid, partner.level, base, kitRarity(world.content, partner.level));
    if (item === null) continue;
    world.nextItemUid += 1;
    partner.equipped[slot] = item;
  }
}

function trainPartner(world: World, partner: PlayerState): void {
  partner.bar = partner.bar.map((_skill: string | null, slot: number): string | null => {
    const taught = PARTNER.bar[slot];
    return taught !== undefined && taught.level <= partner.level && world.content.skills.has(taught.skill) ? taught.skill : null;
  });
  for (const skill of partner.bar) if (skill !== null && !partner.learned.includes(skill)) partner.learned.push(skill);
}

function levelPartner(world: World, partner: PlayerState, regear: boolean): void {
  const share: number = partner.life / Math.max(1, partner.maxLife);
  partner.level = world.player.level;
  partner.xp = 0;
  partner.skillPoints = 0;
  if (regear) dressPartner(world, partner);
  trainPartner(world, partner);
  refreshHero(world, partner);
  partner.life = Math.max(1, Math.round(partner.maxLife * share));
  partner.mana = Math.min(partner.mana, partner.stats.maxMana);
}

export function partnerOf(world: World): PlayerState | null {
  if (world.zone.duel !== null) return null;
  return world.heroes.find((hero: PlayerState): boolean => hero !== world.player && hero.party === world.player.party) ?? null;
}

export function spotBeside(world: World): Vec2 {
  const { pos, facing } = world.player;
  const side: number = facing + Math.PI * 0.7;
  const wanted: Vec2 = { x: pos.x + Math.sin(side) * PARTNER.beside, z: pos.z + Math.cos(side) * PARTNER.beside };
  return nearestWalkable(world.grid, wanted, PARTNER.snap) ?? { x: pos.x, z: pos.z };
}

export function partnerMayJoin(world: World): boolean {
  return world.zone.id !== PARTNER.opening && world.zone.duel === null && world.wake === null && world.player.alive && world.player.equipped.weapon !== null;
}

export function joinPartner(world: World): PlayerState {
  const standing: PlayerState | null = partnerOf(world);
  if (standing !== null) return standing;
  const partner: PlayerState = joinParty(world, null, spotBeside(world));
  partner.hero = PARTNER.hero;
  partner.quests = { ...world.player.quests };
  partner.flags = { ...world.player.flags };
  partner.visited = [...world.player.visited];
  partner.respawn = world.player.respawn;
  partner.facing = world.player.facing;
  levelPartner(world, partner, true);
  partner.life = partner.maxLife;
  partner.mana = partner.stats.maxMana;
  return partner;
}

export function dismissPartner(world: World): void {
  const partner: PlayerState | null = partnerOf(world);
  if (partner === null) return;
  leaveParty(world, partner.id);
  if (world.party !== null && world.party.members.length <= 1) world.party = null;
  for (const ground of world.ground) delete ground.owner;
}

export function recallPartner(world: World, partner: PlayerState): void {
  partner.pos = spotBeside(world);
  partner.path = [];
  partner.intent = { type: 'idle' };
  partner.knock = { x: 0, z: 0 };
}

export function tendPartner(world: World): void {
  const partner: PlayerState | null = partnerOf(world);
  if (partner === null) return;
  for (const ground of world.ground) if (ground.owner !== undefined) ground.owner = world.player.id;
  if (partner.gold > 0) {
    world.player.gold += partner.gold;
    partner.gold = 0;
  }
  if (partner.level !== world.player.level) levelPartner(world, partner, Math.floor(partner.level / PARTNER.regear) !== Math.floor(world.player.level / PARTNER.regear));
  if (!partner.alive && world.player.alive && partner.death !== null && partner.death.elapsed >= PARTNER.rise) {
    revive(world, partner);
    partner.pos = spotBeside(world);
    partner.path = [];
    world.events.push({ type: 'player_respawn', hero: partner.id });
  }
  if (partner.alive && partner.action === null && distance(partner.pos, world.player.pos) > PARTNER.recall) recallPartner(world, partner);
}
