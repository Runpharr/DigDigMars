// Player settings, kept apart from game progress. Pure logic: no Phaser.
import type { StorageLike } from './save';

export const SETTINGS_KEY = 'digdigmars.settings';

/** The HUD sound button steps through these, in order. */
export type SoundMode = 'all' | 'sfx' | 'off'; // music + effects, effects only, silent

export interface Settings {
  sound: SoundMode;
}

const MODES: SoundMode[] = ['all', 'sfx', 'off'];

export function defaultSettings(): Settings {
  return { sound: 'all' };
}

export function nextSoundMode(mode: SoundMode): SoundMode {
  return MODES[(MODES.indexOf(mode) + 1) % MODES.length];
}

export function loadSettings(storage: StorageLike): Settings {
  try {
    const raw = JSON.parse(storage.getItem(SETTINGS_KEY) ?? 'null');
    const sound = raw && MODES.includes(raw.sound) ? (raw.sound as SoundMode) : 'all';
    return { sound };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(storage: StorageLike, settings: Settings): void {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage blocked: the setting just won't stick.
  }
}
