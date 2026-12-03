// One call to count something towards Missions and check Milestones. Pure logic: no Phaser.
import { checkMilestones, type MilestoneDef } from './milestones';
import { recordMission, type Mission, type MissionEvent } from './missions';
import type { Profile } from './profile';

export interface ProgressNews {
  milestones: MilestoneDef[]; // just reached (already paid out)
  missions: Mission[]; // just finished (waiting to be claimed)
}

export function trackProgress(p: Profile, e: MissionEvent | null): ProgressNews {
  if (e?.type === 'pocket') p.pocketsBurst += 1;
  const missions = e ? recordMission(p, e) : [];
  return { milestones: checkMilestones(p), missions };
}

export const hasNews = (n: ProgressNews) => n.milestones.length > 0 || n.missions.length > 0;
