// Every tunable number in the game lives here. Mirror changes in .claude/skills/digdigmars/design.md.

// ---- Screen (portrait base resolution) ----
export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;
// The canvas is drawn at this multiple of the layout size, and every camera zooms by it, so phones
// get real detail instead of a stretched 720-wide picture. Layout coordinates stay 720x1280.
export const RENDER_SCALE = 2;
export const SAFE_MARGIN = 48; // keep UI this far from the top and bottom edges
export const MIN_TAP = 88; // smallest tap target

// ---- World ----
export const TILE_SIZE = 64;
export const WORLD_COLS = 15; // 960 px wide; the camera scrolls sideways
export const SKY_ROWS = 8; // open sky above the Surface
export const MAX_DEPTH = 3000; // rows of ground in the tilemap ("mostly endless")
export const CHUNK_ROWS = 32; // terrain is generated this many rows at a time
export const PAD_COLS = 3; // the Surface depot's landing pad (columns 0..PAD_COLS-1) can't be drilled
export const SPAWN_COL = 1; // the CyberRig starts, and is recalled to, the landing pad
export const NO_GEM_DEPTH = 2; // the first rows below the Surface hold no Gems
export const CAVE_START_DEPTH = 10;
export const CAVE_THRESHOLD = 0.85; // cave noise above this is open space (about 5% of tiles, as before)

// ---- Boulders: solid rock the CyberRig can't drill ----
export const BOULDER_START_DEPTH = 50; // none above this depth
export const BOULDER_CHANCE_START = 0.008; // per tile at BOULDER_START_DEPTH ("very sparse")
export const BOULDER_CHANCE_PER_M = 0.0004; // grows this much per metre deeper
export const BOULDER_CHANCE_MAX = 0.1;
export const BOULDER_CLUMP_SHARE = 0.3; // extra chance that a boulder spreads over a 2x2 block
export const BOULDER_BUMP_SPEED = 200; // pushing into a Boulder faster than this rattles the CyberRig

// ---- Water Pockets and Floods ----
export const WATER_START_DEPTH = 30; // no Water Pockets above this
export const WATER_THRESHOLD = 0.88; // pocket noise above this is a Water Pocket
export const WATER_POCKET_MAX = 40; // tiles; a bigger blob bursts in pieces
export const RIM_GEM_CHANCE = 0.3; // rock touching a pocket holds the layer's rarest Gem this often
export const FLOOD_MOVE_FACTOR = 0.55; // sideways speed in a Flood
export const FLOOD_MAX_FALL = 170; // sinks slowly: no hard landings under water
export const FLOOD_MAX_RISE = 230;
export const FLOOD_BUOYANCY = 0.6; // share of gravity the water holds up
export const FLOOD_THRUST_FACTOR = 0.8;
export const FLOOD_FUEL_FACTOR = 1.75; // thrusting and drilling in a Flood burn this much more Fuel
export const PUMP_PRICE = 3; // HypeCoin per tile of Flood pumped out at the Depot

// ---- Earthquakes, Rubble and Shaft Supports ----
export const QUAKE_MIN_RUNS = 6; // an Earthquake comes this many Runs after the last at the soonest
export const QUAKE_MAX_RUNS = 10; // and at the latest (also the first countdown)
export const QUAKE_WARN_RUNS = 2; // the Boss warns from this many Runs ahead
export const QUAKE_FILL_CHANCE = 0.85; // each dug tile below the Supports turns to Rubble this often
export const RUBBLE_HARDNESS = 0.5; // share of the layer's hardness (drill time and Fuel)
export const BRACE_STEP = 20; // m of Shaft braced per purchase, from the Surface down
export const BRACE_PRICE = 100; // HypeCoin for the first section; section k costs this * (k + 1)

// ---- Cave-ins: the Shaft above the CyberRig collapsing during a Run ----
export const CAVEIN_START_DEPTH = 40; // m; none shallower
export const CAVEIN_CHANCE_PER_M = 0.00006; // chance per second, per m below the start depth
export const CAVEIN_CHANCE_MAX = 0.01; // per second, at most
export const CAVEIN_COOLDOWN_MS = 45_000; // at least this long between cave-ins
export const CAVEIN_WARNING_MS = 1500; // falling dust and a rumble before the tiles come down
export const CAVEIN_MIN_TILES = 2;
export const CAVEIN_MAX_TILES = 4;
export const CAVEIN_MAX_ABOVE = 8; // rows above the CyberRig a cave-in can reach

// ---- CyberRig movement ----
export const RIG_SIZE = 52; // fits through a one-tile Shaft
export const GRAVITY = 900;
export const MOVE_SPEED = 175; // top sideways speed, px/s
export const SIDE_ACCEL = 900; // px/s² while speeding up sideways: a quick tap is a small nudge
export const SIDE_DECEL = 2000; // px/s² while slowing, stopping or turning round
export const CORNER_ASSIST_SPEED = 240; // px/s the rig slides to line up with a Shaft it's flying up into
export const AIR_CONTROL = 0.85;
export const THRUST_ACCEL = 1750; // at the base climb speed; must beat GRAVITY with an empty cargo hold
export const BASE_RISE_SPEED = 380; // Jets level 0; thrust grows in step with the climb speed
export const CARGO_THRUST_PENALTY = 0.012; // thrust is divided by (1 + weight * this)
export const MAX_FALL_SPEED = 900;
export const SIDE_DRILL_DELAY_MS = 140; // push against a wall this long to start drilling it
export const DARKNESS_SCALE = 2; // the darkness texture is screen-sized, shown this much bigger and centred on the CyberRig
export const CAMERA_LEAD = 120; // px the camera looks below the CyberRig, so more ground below is in view

// ---- Fuel, drilling and Hull ----
export const BASE_DRILL_MS = 330; // per point of hardness at drill speed 1
export const FUEL_PER_HARDNESS = 0.5; // Fuel burned per drilled tile, times its hardness
export const THRUST_FUEL_PER_SEC = 3;
export const CARGO_FUEL_FACTOR = 0.04; // thrust Fuel grows 4% per unit of Cargo Weight
export const IMPACT_SAFE_SPEED = 520; // landings slower than this do no Hull damage
export const IMPACT_DAMAGE_PER_SPEED = 0.12;

// ---- Economy ----
export const START_HYPECOIN = 0;
export const FUEL_PRICE = 0.6; // HypeCoin per unit of Fuel
export const REPAIR_PRICE = 1; // HypeCoin per point of Hull
export const RESCUE_FEE = 60; // charged on every Emergency Recall
export const BROKEN_HULL_REPAIR_BILL = 120; // added when the Hull broke
export const FREE_FUEL_FLOOR = 30; // the Boss tops Fuel up to this, free, when the Astronaut is broke
export const AUTOSAVE_MS = 10_000;

// ---- Escape Bore: a one-use blast straight up, Gems and all ----
export const ESCAPE_BORE_PRICE = 1250; // HypeCoin
export const ESCAPE_BORE_RISE = MAX_DEPTH; // m bored upward: the whole world, so it always reaches the Surface (lower it to stop deep bores short)
export const ESCAPE_BORE_UNLOCK_DEPTH = 100; // m; the Depot sells it once you've been this deep
export const ESCAPE_BORE_ARM_MS = 2000; // tap BORE, then tap again within this long to fire
export const DEPOT_CLOSE_LOCK_MS = 1000; // after the Depot opens by itself on landing, it can't be closed this long (a thumb still on the D-pad)

// ---- Layers ----
export type GemId = 'rustQuartz' | 'dustOpal' | 'iceSapphire' | 'ironGarnet' | 'magmaRuby' | 'coreDiamond';

export interface GemChance {
  gem: GemId;
  chance: number; // per solid tile
}

export interface LayerDef {
  id: string;
  name: string;
  startDepth: number; // first row (0 = the Surface row) of this layer
  hardness: number; // drill time and Fuel scale with this
  color: number;
  gems: GemChance[];
}

export const LAYERS: LayerDef[] = [
  {
    id: 'regolith', name: 'Regolith', startDepth: 0, hardness: 1, color: 0xc1562b,
    gems: [{ gem: 'rustQuartz', chance: 0.09 }, { gem: 'dustOpal', chance: 0.012 }],
  },
  {
    id: 'basalt', name: 'Basalt', startDepth: 25, hardness: 2, color: 0x5a4a44,
    gems: [{ gem: 'dustOpal', chance: 0.08 }, { gem: 'rustQuartz', chance: 0.02 }, { gem: 'iceSapphire', chance: 0.01 }],
  },
  {
    id: 'ice', name: 'Ice', startDepth: 60, hardness: 3, color: 0x8fb8c9,
    gems: [{ gem: 'iceSapphire', chance: 0.075 }, { gem: 'dustOpal', chance: 0.02 }, { gem: 'ironGarnet', chance: 0.01 }],
  },
  {
    id: 'iron', name: 'Iron-rich Rock', startDepth: 110, hardness: 4.5, color: 0x7b3524,
    gems: [{ gem: 'ironGarnet', chance: 0.07 }, { gem: 'iceSapphire', chance: 0.02 }, { gem: 'magmaRuby', chance: 0.008 }],
  },
  {
    id: 'core', name: 'Ancient Core', startDepth: 180, hardness: 6, color: 0x3b1a22,
    gems: [{ gem: 'magmaRuby', chance: 0.065 }, { gem: 'ironGarnet', chance: 0.02 }, { gem: 'coreDiamond', chance: 0.015 }],
  },
];

// ---- Gems (in rising value) ----
export interface GemDef {
  id: GemId;
  name: string;
  value: number; // HypeCoin
  weight: number; // Cargo Weight
  color: number;
}

export const GEMS: GemDef[] = [
  { id: 'rustQuartz', name: 'Rust Quartz', value: 15, weight: 1, color: 0xff8a5c },
  { id: 'dustOpal', name: 'Dust Opal', value: 35, weight: 1, color: 0xf3e1b5 },
  { id: 'iceSapphire', name: 'Ice Sapphire', value: 80, weight: 2, color: 0x4fc3ff },
  { id: 'ironGarnet', name: 'Iron Garnet', value: 180, weight: 2, color: 0xc2185b },
  { id: 'magmaRuby', name: 'Magma Ruby', value: 400, weight: 3, color: 0xff2d2d },
  { id: 'coreDiamond', name: 'Core Diamond', value: 1000, weight: 3, color: 0xeafcff },
];

// ---- Upgrades ----
export type UpgradeId = 'drill' | 'fuel' | 'cargo' | 'hull' | 'jets';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  levels: number[]; // stat value at each level; level 0 is the starting CyberRig
  prices: number[]; // prices[i] buys level i + 1
  unit: string;
}

export const UPGRADE_LEVELS = 50;
const PRICE_GROWTH = 1.15; // each level costs this much more than the last

/** UPGRADE_LEVELS stat values from `start` to `end`, growing by the same factor each level. */
const curve = (start: number, end: number, decimals = 0) =>
  Array.from({ length: UPGRADE_LEVELS }, (_, i) => {
    const v = start * (end / start) ** (i / (UPGRADE_LEVELS - 1));
    return Math.round(v * 10 ** decimals) / 10 ** decimals;
  });
/** Prices for levels 1..UPGRADE_LEVELS-1, from `first`, rounded to 5 HC. */
const priced = (first: number) => Array.from({ length: UPGRADE_LEVELS - 1 }, (_, i) => Math.round((first * PRICE_GROWTH ** i) / 5) * 5);

export const UPGRADES: UpgradeDef[] = [
  { id: 'drill', name: 'Drill Speed', levels: curve(1, 6, 2), prices: priced(150), unit: 'x' },
  { id: 'fuel', name: 'Fuel Tank', levels: curve(100, 1500), prices: priced(120), unit: '' },
  { id: 'cargo', name: 'Cargo Hold', levels: curve(10, 120), prices: priced(150), unit: '' },
  { id: 'hull', name: 'Hull', levels: curve(100, 1500), prices: priced(120), unit: '' },
  { id: 'jets', name: 'Jets', levels: curve(380, 900), prices: priced(150), unit: 'px/s' }, // top climb speed
];

// ---- UI ----
export const UI_FONT = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif'; // drawn bold
