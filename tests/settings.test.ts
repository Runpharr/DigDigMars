import { describe, expect, it } from 'vitest';
import { loadSettings, nextSoundMode, saveSettings, SETTINGS_KEY } from '../src/systems/settings';

const memory = () => {
  const store = new Map<string, string>();
  return { store, getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
};

describe('sound settings', () => {
  it('starts with all sound on', () => {
    expect(loadSettings(memory()).sound).toBe('all');
  });

  it('cycles all → effects only → off → all', () => {
    expect(nextSoundMode('all')).toBe('sfx');
    expect(nextSoundMode('sfx')).toBe('off');
    expect(nextSoundMode('off')).toBe('all');
  });

  it('remembers the choice, and ignores junk', () => {
    const s = memory();
    saveSettings(s, { sound: 'off' });
    expect(loadSettings(s).sound).toBe('off');
    s.store.set(SETTINGS_KEY, '{"sound":"loud"}');
    expect(loadSettings(s).sound).toBe('all');
    s.store.set(SETTINGS_KEY, 'not json');
    expect(loadSettings(s).sound).toBe('all');
  });
});
