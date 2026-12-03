// Names for registry keys and game-wide events shared by the Game and UI scenes.

export const REG = {
  profile: 'profile', // Profile: the live, saved game state
  stick: 'stick', // { x, y } in -1..1 from the on-screen D-pad
  atSurface: 'atSurface', // boolean: the CyberRig is parked at the Surface
  shopOpen: 'shopOpen', // boolean: the Surface panel is showing
  depth: 'depth', // number: current depth in m
  boring: 'boring', // boolean: an Escape Bore blast is under way
} as const;

export const EVENTS = {
  toast: 'toast', // (message: string, color?: string)
  arrivedSurface: 'arrived-surface', // (moment: BossMoment) the CyberRig just came back up, and the Boss has landed
  upgraded: 'upgraded', // an Upgrade was bought, so the CyberRig's look changes
  fireBore: 'fire-bore', // the Astronaut fired the Escape Bore
  progress: 'progress', // (news: ProgressNews) a Milestone was reached or a Mission finished
  pumped: 'pumped', // the Depot pumped every Flood dry
  braced: 'braced', // Shaft Supports were bought
} as const;

export interface Stick {
  x: number;
  y: number;
}
