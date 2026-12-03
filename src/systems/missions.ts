// Missions: daily and weekly jobs the Boss hands out, with a HypeCoin reward. Pure logic: no Phaser.
// The same day (or week) on the same Drill Site always gives the same Missions, sized to how far
// the Astronaut has got when they're handed out.
import { GEMS, LAYERS, type GemId } from '../config';
import type { Profile } from './profile';
import { createRng } from './rng';

export const DAILY_COUNT = 3;
export const WEEKLY_COUNT = 1;

export type MissionKind = 'gems' | 'gemType' | 'depth' | 'sell' | 'drill' | 'haul';

export interface Mission {
  id: string;
  kind: MissionKind;
  gem?: GemId; // for 'gemType'
  target: number;
  progress: number;
  reward: number; // HypeCoin
  claimed: boolean;
}

export interface MissionBoard {
  dayKey: string; // local date the daily Missions are for, YYYY-MM-DD
  daily: Mission[];
  weekKey: string; // the Monday of the week the weekly Mission is for
  weekly: Mission[];
}

/** What happened in the game, as far as Missions care. */
export type MissionEvent =
  | { type: 'gem'; gem: GemId } // a Gem went into the hold
  | { type: 'drill' } // a tile was drilled
  | { type: 'depth'; depth: number } // the CyberRig is this deep (m)
  | { type: 'sell'; value: number } // Gems sold at the Depot
  | { type: 'haul'; value: number } // got back to the Surface with this much in the hold
  | { type: 'pocket' }; // a Water Pocket burst (counts for Milestones only)

export function emptyBoard(): MissionBoard {
  return { dayKey: '', daily: [], weekKey: '', weekly: [] };
}

const pad = (n: number) => String(n).padStart(2, '0');
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function weekKey(d: Date): string {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(monday);
}

/** Hours (rounded up) until the daily Missions change at local midnight. */
export function hoursUntilNewDay(d: Date): number {
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return Math.max(1, Math.ceil((midnight.getTime() - d.getTime()) / 3_600_000));
}

function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const round = (n: number, to: number) => Math.max(to, Math.round(n / to) * to);

/** Gems the Astronaut can reach: the main finds of every layer down to just past their deepest. */
function reachableGems(deepest: number): GemId[] {
  const layers = LAYERS.filter((l) => l.startDepth <= Math.max(deepest, 10));
  const ids = new Set<GemId>();
  for (const l of layers) ids.add(l.gems[0].gem);
  return [...ids];
}

/** One Mission, sized to the Astronaut's progress. `scale` is 1 for daily, bigger for weekly. */
function makeMission(id: string, kind: MissionKind, p: Profile, rng: () => number, scale: number): Mission {
  const d = Math.max(p.deepest, 15);
  const tier = 1 + d / 60; // grows as they dig deeper
  let target: number;
  let reward: number;
  let gem: GemId | undefined;
  switch (kind) {
    case 'gems':
      target = round((8 + d / 8) * scale, 1);
      reward = target * 8 * tier;
      break;
    case 'gemType': {
      const options = reachableGems(p.deepest);
      gem = options[Math.floor(rng() * options.length)];
      const value = GEMS.find((g) => g.id === gem)!.value;
      target = round((value >= 400 ? 2 : value >= 80 ? 4 : 6) * scale, 1);
      reward = target * value * 0.6;
      break;
    }
    case 'depth':
      // A depth they've already reached, so it's a "do it again" job, not a record attempt.
      target = Math.min(round(d * (scale > 1 ? 1 : 0.85), 5), Math.max(p.deepest, 15));
      reward = target * 1.5 * scale;
      break;
    case 'sell':
      target = round((150 + d * 6) * scale, 50);
      reward = target * 0.25;
      break;
    case 'drill':
      target = round((40 + d / 2) * scale, 10);
      reward = target * 1.2 * tier;
      break;
    case 'haul':
      target = round((80 + d * 3) * Math.sqrt(scale), 25);
      reward = target * 0.4 * scale;
      break;
  }
  return { id, kind, gem, target, progress: 0, reward: round(reward, 5), claimed: false };
}

const DAILY_KINDS: MissionKind[] = ['gems', 'gemType', 'depth', 'sell', 'drill', 'haul'];
const WEEKLY_KINDS: MissionKind[] = ['gems', 'gemType', 'sell', 'drill'];

function pickKinds(kinds: MissionKind[], n: number, rng: () => number): MissionKind[] {
  const pool = [...kinds];
  const out: MissionKind[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

/** Hand out new Missions if the day or week has changed. Returns true if anything new arrived. */
export function refreshMissions(p: Profile, now: Date): boolean {
  const board = p.missions;
  let changed = false;
  const today = dayKey(now);
  if (board.dayKey !== today) {
    const rng = createRng(strHash(`day:${today}`) ^ p.seed);
    board.dayKey = today;
    board.daily = pickKinds(DAILY_KINDS, DAILY_COUNT, rng).map((k, i) => makeMission(`d${i}`, k, p, rng, 1));
    changed = true;
  }
  const week = weekKey(now);
  if (board.weekKey !== week) {
    const rng = createRng(strHash(`week:${week}`) ^ p.seed);
    board.weekKey = week;
    board.weekly = pickKinds(WEEKLY_KINDS, WEEKLY_COUNT, rng).map((k, i) => makeMission(`w${i}`, k, p, rng, 4));
    changed = true;
  }
  return changed;
}

export const allMissions = (p: Profile) => [...p.missions.daily, ...p.missions.weekly];
export const missionDone = (m: Mission) => m.progress >= m.target;
export const claimableCount = (p: Profile) => allMissions(p).filter((m) => missionDone(m) && !m.claimed).length;

/** Count an event towards every open Mission. Returns the Missions it just completed. */
export function recordMission(p: Profile, e: MissionEvent): Mission[] {
  const done: Mission[] = [];
  for (const m of allMissions(p)) {
    if (missionDone(m)) continue;
    const before = m.progress;
    if (e.type === 'gem' && m.kind === 'gems') m.progress += 1;
    else if (e.type === 'gem' && m.kind === 'gemType' && m.gem === e.gem) m.progress += 1;
    else if (e.type === 'drill' && m.kind === 'drill') m.progress += 1;
    else if (e.type === 'depth' && m.kind === 'depth') m.progress = Math.max(m.progress, e.depth);
    else if (e.type === 'sell' && m.kind === 'sell') m.progress += e.value;
    else if (e.type === 'haul' && m.kind === 'haul') m.progress = Math.max(m.progress, e.value);
    if (m.progress !== before && missionDone(m)) done.push(m);
  }
  return done;
}

/** Collect a finished Mission's reward. Returns the HypeCoin paid (0 if not claimable). */
export function claimMission(p: Profile, id: string): number {
  const m = allMissions(p).find((x) => x.id === id);
  if (!m || m.claimed || !missionDone(m)) return 0;
  m.claimed = true;
  p.hypeCoin += m.reward;
  return m.reward;
}

/** What the Mission asks, for the Goals screen. */
export function missionText(m: Mission): string {
  switch (m.kind) {
    case 'gems':
      return `Dig up ${m.target} Gems`;
    case 'gemType':
      return `Dig up ${m.target} ${GEMS.find((g) => g.id === m.gem)?.name ?? 'Gems'}`;
    case 'depth':
      return `Reach ${m.target} m`;
    case 'sell':
      return `Sell ${m.target} HC of Gems`;
    case 'drill':
      return `Drill ${m.target} tiles`;
    case 'haul':
      return `Bring home a ${m.target} HC haul`;
  }
}

/** Rebuild a saved board, dropping anything that doesn't look right (it's then handed out again). */
export function sanitizeBoard(raw: unknown): MissionBoard {
  const board = emptyBoard();
  if (typeof raw !== 'object' || raw === null) return board;
  const r = raw as Record<string, unknown>;
  const list = (v: unknown): Mission[] | null => {
    if (!Array.isArray(v)) return null;
    const out: Mission[] = [];
    for (const m of v) {
      if (typeof m !== 'object' || m === null) return null;
      const x = m as Record<string, unknown>;
      const ok = typeof x.id === 'string' && DAILY_KINDS.includes(x.kind as MissionKind)
        && [x.target, x.progress, x.reward].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)
        && typeof x.claimed === 'boolean'
        && (x.kind !== 'gemType' || GEMS.some((g) => g.id === x.gem));
      if (!ok) return null;
      out.push({ id: x.id as string, kind: x.kind as MissionKind, gem: x.gem as GemId | undefined, target: x.target as number, progress: x.progress as number, reward: x.reward as number, claimed: x.claimed as boolean });
    }
    return out;
  };
  const daily = list(r.daily);
  const weekly = list(r.weekly);
  if (daily && typeof r.dayKey === 'string') Object.assign(board, { dayKey: r.dayKey, daily });
  if (weekly && typeof r.weekKey === 'string') Object.assign(board, { weekKey: r.weekKey, weekly });
  return board;
}
