// Names for registry keys and game-wide events shared by the Game and UI scenes.

export const REG = {
  profile: 'profile', // Profile: the live, saved game state
  stick: 'stick', // { x, y } in -1..1 from the on-screen joystick
  atSurface: 'atSurface', // boolean: the CyberRig is parked at the Surface
  shopOpen: 'shopOpen', // boolean: the Surface panel is showing
  depth: 'depth', // number: current depth in m
} as const;

export const EVENTS = {
  toast: 'toast', // (message: string, color?: string)
  arrivedSurface: 'arrived-surface', // the CyberRig just came back up (or was recalled)
} as const;

export interface Stick {
  x: number;
  y: number;
}
