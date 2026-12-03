// Everything the game remembers about the Astronaut between Runs and visits.
import { QUAKE_MAX_RUNS, START_HYPECOIN, UPGRADES, type GemId, type UpgradeId } from '../config';
import { emptyBoard, type MissionBoard } from './missions';

export type Upgrades = Record<UpgradeId, number>; // level per Upgrade
export type Cargo = Partial<Record<GemId, number>>; // count per Gem

export interface Profile {
  hypeCoin: number;
  upgrades: Upgrades;
  deepest: number; // deepest depth reached, in m
  seed: number; // the Drill Site's terrain seed
  fuel: number;
  hull: number;
  cargo: Cargo;
  dug: number[]; // tiles carved out of the Shaft, as depth * WORLD_COLS + col
  water: number[]; // Flood tiles, keyed the same way
  rubble: number[]; // tiles an Earthquake filled back in, keyed the same way (never also in dug)
  quakeIn: number; // Runs until the next Earthquake; it hits when this reaches 0
  quakes: number; // Earthquakes lived through, ever
  bracedTo: number; // m of Shaft held open by Supports, from the Surface down (a multiple of BRACE_STEP)
  escapeBore: boolean; // carrying an Escape Bore (only one at a time)
  lifetimeMined: number; // HypeCoin value of every Gem ever dug into the cargo hold
  gemsFound: Cargo; // lifetime count of each Gem dug into the hold
  pocketsBurst: number; // Water Pockets drilled into, ever
  milestones: string[]; // ids of Milestones reached
  missions: MissionBoard; // today's and this week's Missions from the Boss
}

export function freshProfile(seed: number): Profile {
  const start = (id: UpgradeId) => UPGRADES.find((u) => u.id === id)!.levels[0];
  return {
    hypeCoin: START_HYPECOIN,
    upgrades: { drill: 0, fuel: 0, cargo: 0, hull: 0, jets: 0 },
    deepest: 0,
    seed,
    fuel: start('fuel'),
    hull: start('hull'),
    cargo: {},
    dug: [],
    water: [],
    rubble: [],
    quakeIn: QUAKE_MAX_RUNS,
    quakes: 0,
    bracedTo: 0,
    escapeBore: false,
    lifetimeMined: 0,
    gemsFound: {},
    pocketsBurst: 0,
    milestones: [],
    missions: emptyBoard(),
  };
}
