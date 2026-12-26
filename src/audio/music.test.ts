import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMusicDirector, MUSIC, resumePoint, type MusicDirector, type MusicScene } from './music.ts';
import { bossTrack, calmTrack, MUSIC_THEMES, musicSounds } from './music-themes.ts';
import soundIds from '../../data/sound-ids.json' with { type: 'json' };

const CALM: MusicScene = { place: 'zone', zone: 'storm_rim', engaged: false, boss: null };

void test('a fight brings combat music, which holds for a while after the last foe falls', (): void => {
  const director: MusicDirector = createMusicDirector(MUSIC_THEMES);
  assert.equal(director.step(CALM, 0.1).mood, 'calm');
  assert.equal(director.step({ ...CALM, engaged: true }, 0.1).mood, 'combat');
  assert.equal(director.step(CALM, MUSIC.combatHold / 2).mood, 'combat');
  assert.equal(director.step(CALM, MUSIC.combatHold).mood, 'calm');
});

void test('a boss takes over from combat and keeps one track through a short break in the fight', (): void => {
  const director: MusicDirector = createMusicDirector(MUSIC_THEMES);
  director.step({ ...CALM, engaged: true }, 0.1);
  const fight = director.step({ ...CALM, engaged: true, boss: 'first_author' }, 0.1);
  assert.deepEqual(fight, { mood: 'boss', sound: bossTrack(MUSIC_THEMES, 'first_author') });
  assert.deepEqual(director.step({ ...CALM, engaged: true }, 1), fight);
  assert.equal(director.step({ ...CALM, engaged: true }, MUSIC.bossHold).mood, 'combat');
});

void test('the title has its own music and leaving play is silent', (): void => {
  const director: MusicDirector = createMusicDirector(MUSIC_THEMES);
  assert.equal(director.step({ ...CALM, place: 'lobby' }, 0).sound, MUSIC_THEMES.title);
  assert.equal(director.step({ ...CALM, place: 'none' }, 0).sound, null);
});

void test('an unknown zone falls back to a calm track and every track is a known sound', (): void => {
  assert.equal(calmTrack(MUSIC_THEMES, 'no_such_zone'), MUSIC_THEMES.calmFallback);
  for (const sound of musicSounds(MUSIC_THEMES)) assert.ok(soundIds.includes(sound), sound);
});

void test('a track picks up where it stopped, inside its loop or from the top once it has run out', (): void => {
  assert.equal(resumePoint(3, 4, null, 60), 7);
  assert.equal(resumePoint(30, 40, null, 60), 0);
  assert.equal(resumePoint(1, 10, { start: 1, end: 5 }, 6), 3);
});
