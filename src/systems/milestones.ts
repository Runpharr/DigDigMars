// Milestones: permanent goals that pay out once when reached. Pure logic: no Phaser.
import { ESCAPE_BORE_UNLOCK_DEPTH, type GemId } from '../config';
import type { Profile } from './profile';

export interface MilestoneDef {
  id: string;
  name: string;
  goal: string; // what to do, shown in the Goals list
  reward: number; // HypeCoin, paid once
  unlocks?: string; // a feature it opens up, shown with the goal
  progress: (p: Profile) => [current: number, target: number];
}

const totalGems = (p: Profile) => Object.values(p.gemsFound).reduce<number>((a, n) => a + (n ?? 0), 0);
const depth = (id: string, name: string, m: number, reward: number, unlocks?: string): MilestoneDef => ({
  id, name, goal: `Reach ${m} m`, reward, unlocks, progress: (p) => [p.deepest, m],
});
const mined = (id: string, name: string, hc: number, reward: number): MilestoneDef => ({
  id, name, goal: `Mine ${hc.toLocaleString('en-US')} HC of Gems`, reward, progress: (p) => [p.lifetimeMined, hc],
});
const found = (id: string, name: string, gem: GemId, gemName: string, reward: number): MilestoneDef => ({
  id, name, goal: `Find a ${gemName}`, reward, progress: (p) => [p.gemsFound[gem] ?? 0, 1],
});

/** In the order they're listed on the Goals screen. */
export const MILESTONES: MilestoneDef[] = [
  { id: 'first-gem', name: 'First Find', goal: 'Dig up your first Gem', reward: 25, progress: (p) => [totalGems(p), 1] },
  depth('depth-25', 'Into the Basalt', 25, 50),
  depth('depth-60', 'Ice Breaker', 60, 100),
  depth('depth-100', 'Century', ESCAPE_BORE_UNLOCK_DEPTH, 150, 'Escape Bore'),
  depth('depth-110', 'Rust Belt', 110, 200),
  depth('depth-180', 'Core Sample', 180, 400),
  depth('depth-300', 'Deep Diver', 300, 600),
  depth('depth-500', 'Half a Kilometre', 500, 1000),
  depth('depth-1000', 'Kilometre Club', 1000, 2500),
  { id: 'pocket-1', name: 'Making a Splash', goal: 'Drill into a Water Pocket', reward: 75, progress: (p) => [p.pocketsBurst, 1] },
  { id: 'quake-1', name: 'Aftershock', goal: 'Live through an Earthquake', reward: 100, progress: (p) => [p.quakes, 1] },
  { id: 'gems-100', name: 'Rock Hound', goal: 'Dig up 100 Gems', reward: 150, progress: (p) => [totalGems(p), 100] },
  found('gem-ruby', 'Hot Rocks', 'magmaRuby', 'Magma Ruby', 200),
  found('gem-diamond', 'Diamond Hands', 'coreDiamond', 'Core Diamond', 500),
  mined('mined-1k', 'Pocket Change', 1_000, 50),
  mined('mined-10k', 'Gem Baron', 10_000, 300),
  mined('mined-50k', 'Hype Machine', 50_000, 1000),
  mined('mined-250k', 'Mars Mogul', 250_000, 4000),
];

export function milestoneReached(p: Profile, m: MilestoneDef): boolean {
  const [current, target] = m.progress(p);
  return current >= target;
}

/** Mark and pay out every Milestone newly reached. Returns them (to announce). */
export function checkMilestones(p: Profile): MilestoneDef[] {
  const fresh = MILESTONES.filter((m) => !p.milestones.includes(m.id) && milestoneReached(p, m));
  for (const m of fresh) {
    p.milestones.push(m.id);
    p.hypeCoin += m.reward;
  }
  return fresh;
}
