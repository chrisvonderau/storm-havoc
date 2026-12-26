import { LOOP_LOAD, type LoadOptions } from './buffers.ts';
import type { Fade } from './fade.ts';
import { fadeTo, heldAt } from './fade.ts';
import type { Graph } from './graph.ts';
import { loopWindow, type LoopWindow } from './loop-window.ts';
import type { ManifestLoader } from './manifest-loader.ts';
import type { AssetManifest } from './manifest.ts';
import { bossTrack, calmTrack, combatTrack, type MusicSting, type MusicThemes } from './music-themes.ts';

export const MUSIC = {
  combatHold: 5,
  bossHold: 4,
  calmGapMin: 14,
  calmGapMax: 32,
  retrySeconds: 6,
  keptBuffers: 3,
  releasePad: 0.1,
  msPerSecond: 1000,
  levels: { silent: 0, title: 0.8, calm: 0.62, combat: 0.72, boss: 0.86 },
  fadeIn: { silent: 0, title: 3, calm: 4, combat: 0.9, boss: 0.5 },
  fadeOut: { silent: 1.2, title: 2.5, calm: 2.5, combat: 1, boss: 0.7 },
} as const;

export type MusicMood = keyof typeof MUSIC.levels;

export interface MusicScene {
  readonly place: 'none' | 'lobby' | 'zone';
  readonly zone: string;
  readonly engaged: boolean;
  readonly boss: string | null;
}

export interface MusicChoice {
  readonly mood: MusicMood;
  readonly sound: string | null;
}

export interface MusicDirector {
  step(scene: MusicScene, dt: number): MusicChoice;
}

const SILENCE: MusicChoice = { mood: 'silent', sound: null };

export function createMusicDirector(themes: MusicThemes): MusicDirector {
  let mood: MusicMood = 'silent';
  let hold: number = 0;
  let turn: number = 0;
  let boss: string | null = null;
  let zone: string = '';
  return {
    step(scene: MusicScene, dt: number): MusicChoice {
      if (scene.place !== 'zone') {
        mood = scene.place === 'lobby' ? 'title' : 'silent';
        hold = 0;
        boss = null;
        return mood === 'title' ? { mood, sound: themes.title } : SILENCE;
      }
      if (scene.zone !== zone) {
        zone = scene.zone;
        hold = 0;
      }
      hold = Math.max(0, hold - dt);
      if (scene.boss !== null) {
        mood = 'boss';
        boss = scene.boss;
        hold = MUSIC.bossHold;
      } else if (mood === 'boss' && hold > 0) {
        return { mood, sound: boss === null ? null : bossTrack(themes, boss) };
      } else if (scene.engaged) {
        if (mood !== 'combat') turn += 1;
        mood = 'combat';
        hold = MUSIC.combatHold;
      } else if (mood !== 'combat' || hold <= 0) {
        mood = 'calm';
      }
      if (mood === 'boss') return { mood, sound: boss === null ? null : bossTrack(themes, boss) };
      return mood === 'combat' ? { mood, sound: combatTrack(themes, zone, turn) } : { mood, sound: calmTrack(themes, zone) };
    },
  };
}

export interface MusicDeckDeps {
  readonly graph: () => Graph | null;
  readonly loader: ManifestLoader;
  readonly load: (path: string, how: LoadOptions) => Promise<AudioBuffer | null>;
  readonly random: () => number;
}

export interface MusicDeck {
  want(choice: MusicChoice): void;
  sting(sting: MusicSting): void;
  prepare(sounds: readonly (string | null)[]): void;
  retry(): void;
  step(dt: number): void;
  readonly playing: string | null;
}

interface Track {
  readonly sound: string;
  readonly mood: MusicMood;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly startedAt: number;
  readonly offset: number;
  readonly window: LoopWindow | null;
  readonly duration: number;
  fade: Fade;
  ended: boolean;
}

interface LoadedMusic {
  readonly buffer: AudioBuffer;
  readonly window: LoopWindow | null;
}

function applyFade(param: AudioParam, fade: Fade): void {
  param.cancelScheduledValues(fade.start);
  param.setValueAtTime(fade.from, fade.start);
  param.linearRampToValueAtTime(fade.to, fade.end);
}

export function resumePoint(offset: number, elapsed: number, window: LoopWindow | null, duration: number): number {
  const at: number = offset + elapsed;
  if (window === null) return at < duration ? at : 0;
  const span: number = window.end - window.start;
  return at < window.end || span <= 0 ? at : window.start + ((at - window.start) % span);
}

export function createMusicDeck(deps: MusicDeckDeps): MusicDeck {
  const buffers: Map<string, LoadedMusic> = new Map<string, LoadedMusic>();
  const loading: Set<string> = new Set<string>();
  const places: Map<string, number> = new Map<string, number>();
  let wanted: MusicChoice = SILENCE;
  let track: Track | null = null;
  let gap: number = 0;
  let quiet: number = 0;
  let retry: number = 0;

  const keep = (sound: string, music: LoadedMusic): void => {
    buffers.delete(sound);
    buffers.set(sound, music);
    for (const old of buffers.keys()) {
      if (buffers.size <= MUSIC.keptBuffers) return;
      if (old !== wanted.sound && old !== track?.sound) buffers.delete(old);
    }
  };

  const fetchMusic = async (sound: string): Promise<LoadedMusic | null> => {
    const known: LoadedMusic | undefined = buffers.get(sound);
    if (known !== undefined) return known;
    if (loading.has(sound)) return null;
    loading.add(sound);
    try {
      await deps.loader.ready();
      const manifest: AssetManifest | null = deps.loader.current();
      const path: string | undefined = manifest?.sfx.get(sound)?.[0];
      if (manifest === null || path === undefined) return null;
      const buffer: AudioBuffer | null = await deps.load(path, LOOP_LOAD);
      if (buffer === null) return null;
      const music: LoadedMusic = { buffer, window: loopWindow(manifest.loops?.get(path), buffer.duration) };
      keep(sound, music);
      return music;
    } finally {
      loading.delete(sound);
    }
  };

  const release = (seconds: number): void => {
    const leaving: Track | null = track;
    const current: Graph | null = deps.graph();
    track = null;
    if (leaving === null || current === null || leaving.ended) return;
    const now: number = current.context.currentTime;
    places.set(leaving.sound, resumePoint(leaving.offset, now - leaving.startedAt, leaving.window, leaving.duration));
    leaving.fade = fadeTo(leaving.fade, now, 0, seconds);
    applyFade(leaving.gain.gain, leaving.fade);
    try {
      leaving.source.stop(leaving.fade.end + MUSIC.releasePad);
    } catch {
      return;
    }
  };

  const begin = (choice: MusicChoice, sound: string, music: LoadedMusic, current: Graph): void => {
    const { context } = current;
    const source: AudioBufferSourceNode = context.createBufferSource();
    source.buffer = music.buffer;
    const loops: boolean = music.window !== null && choice.mood !== 'calm';
    if (loops && music.window !== null) {
      source.loop = true;
      source.loopStart = music.window.start;
      source.loopEnd = music.window.end;
    }
    const gain: GainNode = context.createGain();
    const now: number = context.currentTime;
    const fade: Fade = fadeTo(heldAt(0, now), now, MUSIC.levels[choice.mood], MUSIC.fadeIn[choice.mood]);
    applyFade(gain.gain, fade);
    source.connect(gain);
    gain.connect(current.music);
    const offset: number = choice.mood === 'calm' ? (places.get(sound) ?? 0) : 0;
    const fresh: Track = { sound, mood: choice.mood, source, gain, startedAt: now, offset, window: loops ? music.window : null, duration: music.buffer.duration, fade, ended: false };
    source.addEventListener('ended', (): void => {
      fresh.ended = true;
      source.disconnect();
      gain.disconnect();
      if (track !== fresh) return;
      track = null;
      places.delete(sound);
      gap = MUSIC.calmGapMin + deps.random() * (MUSIC.calmGapMax - MUSIC.calmGapMin);
    });
    source.start(now, offset);
    track = fresh;
  };

  const attempt = async (): Promise<void> => {
    const choice: MusicChoice = wanted;
    if (choice.sound === null || deps.graph()?.context.state !== 'running') return;
    const music: LoadedMusic | null = await fetchMusic(choice.sound);
    const current: Graph | null = deps.graph();
    if (music === null || current?.context.state !== 'running' || wanted.sound !== choice.sound || track !== null || quiet > 0) return;
    begin(choice, choice.sound, music, current);
  };

  const start = (): void => {
    retry = MUSIC.retrySeconds;
    attempt().catch((): void => undefined);
  };

  const playSting = async (sting: MusicSting): Promise<void> => {
    const music: LoadedMusic | null = await fetchMusic(sting.sound);
    const current: Graph | null = deps.graph();
    if (music === null || current?.context.state !== 'running') return;
    const source: AudioBufferSourceNode = current.context.createBufferSource();
    source.buffer = music.buffer;
    const gain: GainNode = current.context.createGain();
    gain.gain.value = sting.volume;
    source.connect(gain);
    gain.connect(current.music);
    source.addEventListener('ended', (): void => {
      source.disconnect();
      gain.disconnect();
    });
    source.start();
  };

  return {
    want(choice: MusicChoice): void {
      if (choice.sound === wanted.sound && choice.mood === wanted.mood) return;
      const fadeOut: number = MUSIC.fadeOut[choice.mood];
      wanted = choice;
      gap = 0;
      if (track?.sound === choice.sound && track.mood === choice.mood) return;
      release(fadeOut);
      if (quiet <= 0) start();
    },
    sting(sting: MusicSting): void {
      quiet = sting.quietSeconds;
      release(MUSIC.fadeOut.boss);
      playSting(sting).catch((): void => undefined);
    },
    prepare(sounds: readonly (string | null)[]): void {
      if (deps.graph()?.context.state !== 'running') return;
      for (const sound of sounds) {
        if (sound !== null) fetchMusic(sound).catch((): void => undefined);
      }
    },
    retry(): void {
      if (track === null && wanted.sound !== null && quiet <= 0 && gap <= 0) start();
    },
    step(dt: number): void {
      quiet = Math.max(0, quiet - dt);
      gap = Math.max(0, gap - dt);
      retry = Math.max(0, retry - dt);
      if (track !== null || wanted.sound === null || quiet > 0 || gap > 0) return;
      if (retry <= 0 || buffers.has(wanted.sound)) start();
    },
    get playing(): string | null {
      return track?.sound ?? null;
    },
  };
}
