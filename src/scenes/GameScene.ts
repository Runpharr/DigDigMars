import Phaser from 'phaser';
import {
  AIR_CONTROL, AUTOSAVE_MS, CAVEIN_COOLDOWN_MS, CAVEIN_WARNING_MS, CAMERA_LEAD, DARKNESS_SCALE, RENDER_SCALE, CHUNK_ROWS, FLOOD_BUOYANCY, FLOOD_FUEL_FACTOR, FLOOD_MAX_FALL, FLOOD_MAX_RISE,
  FLOOD_MOVE_FACTOR, FLOOD_THRUST_FACTOR, GEMS, GRAVITY, IMPACT_SAFE_SPEED, LAYERS,
  MAX_DEPTH, MAX_FALL_SPEED, MOVE_SPEED, SIDE_ACCEL, SIDE_DECEL, CORNER_ASSIST_SPEED, PAD_COLS, RUBBLE_HARDNESS, SIDE_DRILL_DELAY_MS, SKY_ROWS,
  SPAWN_COL, TILE_SIZE, WORLD_COLS,
} from '../config';
import { BOSS_FIGURE_H, ROCKET_H } from '../art/bossArt';
import { RIG_TEX } from '../art/rigArt';
import { sfx } from '../audio/sfx';
import { BOULDER_VARIANTS, MASK, ROCK_VARIANTS, SOLID_TILES, TILE } from '../art/tileArt';
import { applyRigLook } from '../entities/rigTexture';
import { EVENTS, REG, type Stick } from '../events';
import type { BossMoment } from '../systems/boss';
import { cargoValue, rigStats } from '../systems/economy';
import { planEscapeBore, type Spot } from '../systems/escapeBore';
import { releaseWater, tileKey } from '../systems/flood';
import type { Profile } from '../systems/profile';
import { endRun } from '../systems/quake';
import { caveInChance, collapse, pickCaveIn } from '../systems/caveIn';
import { hash3 } from '../systems/rng';
import {
  burnFuel, cargoWeight, damageHull, drillFuel, drillTimeMs, emergencyRecall, impactDamage,
  needsRecall, thrustAccel, thrustFuel, tryAddGem,
} from '../systems/run';
import type { MissionEvent } from '../systems/missions';
import { hasNews, trackProgress } from '../systems/progress';
import { saveProfile } from '../systems/save';
import { cellAt, gemIndex, generateChunk, isPocket, layerAt, layerIndexAt, rubbleCell, type Cell } from '../systems/terrain';

const T = TILE_SIZE;
const ROCKET_X = 12 * T + T / 2; // the Boss parks on the Surface, across from the Depot
const ROCKET_LANDED_Y = SKY_ROWS * T - ROCKET_H / 2;
const ROCKET_SKY_Y = -ROCKET_H;
const RECORD_MIN_DEPTH = 10; // the Boss only brags about records at least this deep
const VARIANT_SALT = 0x7a71e5;
const isBoulderIndex = (i: number) => i >= TILE.boulder(0, 0) && i <= TILE.boulder(LAYERS.length - 1, BOULDER_VARIANTS - 1);

/** Darkness starts a few metres down and deepens until the CyberRig's lights are all you have. */
function darknessAt(depth: number): number {
  return Math.max(0, Math.min(0.88, (depth - 4) / 140));
}

/** The dig itself: terrain, the CyberRig, drilling, flying, Fuel/Hull and the Emergency Recall. */
export class GameScene extends Phaser.Scene {
  private profile!: Profile;
  private rig!: Phaser.Physics.Arcade.Sprite;
  private back!: Phaser.Tilemaps.TilemapLayer;
  private ground!: Phaser.Tilemaps.TilemapLayer;
  private gems!: Phaser.Tilemaps.TilemapLayer;
  private waterLayer!: Phaser.Tilemaps.TilemapLayer;
  private braces!: Phaser.Tilemaps.TilemapLayer; // Shaft Supports over braced tunnels
  private rubble = new Set<number>(); // tiles an Earthquake filled back in
  private bubbles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private collider!: Phaser.Physics.Arcade.Collider;
  private flame!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private darkness!: Phaser.GameObjects.Image;
  private rocket!: Phaser.GameObjects.Image;
  private rocketFlame!: Phaser.GameObjects.Particles.ParticleEmitter;
  private boss!: Phaser.GameObjects.Image;
  private bossHere = true; // the rocket is parked at the Surface
  private runStartDeepest = 0;
  private boreHome = false; // this arrival came from an Escape Bore
  private caveInAt = -Infinity; // when the last cave-in started (scene time)
  private caveInPending = false; // dust is falling: tiles are about to come down
  private trackedDepth = 0; // deepest point this Run already counted towards Missions
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;

  private dug = new Set<number>();
  private wet = new Set<number>(); // Flood tiles
  private inWater = false;
  private filledChunks = new Set<number>();
  private busy = false; // drilling or being recalled: player input is ignored
  private sideHoldMs = 0;
  private prevVy = 0;
  private wasOnGround = true;
  private cameFromBelow = false;
  private lowFuelWarned = false;
  private saveTimer = 0;
  private padWarnedAt = -Infinity;
  private boulderWarnedAt = -Infinity;
  private drill: {
    tile: Phaser.Tilemaps.Tile;
    tc: number;
    tr: number;
    depth: number;
    hardness: number;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    elapsed: number;
    duration: number;
  } | null = null;

  constructor() {
    super('Game');
  }

  create() {
    this.profile = this.registry.get(REG.profile) as Profile;
    this.dug = new Set(this.profile.dug);
    this.wet = new Set(this.profile.water);
    this.rubble = new Set(this.profile.rubble);
    this.inWater = false;
    this.filledChunks.clear();
    this.busy = false;
    this.drill = null;

    const worldW = WORLD_COLS * T;
    const worldH = (SKY_ROWS + MAX_DEPTH) * T;

    // Sky, distant hills and the Surface depot
    this.drawSky(worldW);
    this.drawDepot();
    this.makeBoss();

    // Terrain: a background wall, the drillable ground, and Gems on top
    // The tileset is drawn at RENDER_SCALE for sharpness, so the map uses tiles that big and every
    // layer is scaled back down: a tile still covers T world pixels.
    const TT = T * RENDER_SCALE;
    const map = this.make.tilemap({ tileWidth: TT, tileHeight: TT, width: WORLD_COLS, height: SKY_ROWS + MAX_DEPTH });
    const tiles = map.addTilesetImage('tiles', 'tiles', TT, TT, 0, 0)!;
    const layer = (name: string) => map.createBlankLayer(name, tiles)!.setScale(1 / RENDER_SCALE);
    this.back = layer('back');
    this.braces = layer('braces');
    this.ground = layer('ground');
    this.gems = layer('gems');
    this.waterLayer = layer('water').setDepth(6).setAlpha(0.6); // in front of the CyberRig
    // Register the solid indices first so tiles placed later (as chunks load) collide too.
    this.ground.setCollision(SOLID_TILES);
    this.ensureChunks(0);

    // Landing pad over the depot columns
    const pad = this.add.graphics();
    pad.fillStyle(0x8c96a0, 1);
    pad.fillRect(0, SKY_ROWS * T, PAD_COLS * T, 12);
    pad.fillStyle(0xffc400, 1);
    for (let x = 0; x < PAD_COLS * T; x += 32) pad.fillRect(x, SKY_ROWS * T, 16, 6);

    // The CyberRig
    const spawn = this.spawnPoint();
    this.rig = this.physics.add.sprite(spawn.x, spawn.y, '__DEFAULT');
    applyRigLook(this.rig, this.profile.upgrades);
    this.rig.setCollideWorldBounds(true);
    this.rig.setMaxVelocity(MOVE_SPEED, MAX_FALL_SPEED);
    this.rig.setDepth(5);
    this.collider = this.physics.add.collider(this.rig, this.ground);
    this.physics.world.setBounds(0, 0, worldW, worldH);

    this.flame = this.add.particles(0, 0, 'pixel', {
      speed: { min: 60, max: 160 },
      angle: { min: 60, max: 120 },
      lifespan: 280,
      scale: { start: 1.6, end: 0 },
      tint: [0xffe066, 0xff7a1a, 0xff3b1a],
      frequency: 18,
      emitting: false,
    });
    this.flame.startFollow(this.rig, 0, 20);
    this.flame.setDepth(4);

    this.dust = this.add.particles(0, 0, 'pixel', {
      speed: { min: 40, max: 150 },
      lifespan: 380,
      scale: { start: 1.4, end: 0 },
      frequency: 25,
      emitting: false,
    });
    this.dust.setDepth(6);

    this.sparks = this.add.particles(0, 0, 'pixel', {
      speed: { min: 80, max: 220 },
      lifespan: 260,
      scale: { start: 1, end: 0 },
      tint: [0xffffff, 0xffe066, 0x9aa2ad],
      emitting: false,
    });
    this.sparks.setDepth(6);

    this.bubbles = this.add.particles(0, 0, 'pixel', {
      speedY: { min: -90, max: -40 },
      speedX: { min: -20, max: 20 },
      lifespan: 700,
      scale: { start: 0.8, end: 0.2 },
      alpha: { start: 0.9, end: 0 },
      tint: [0xcfeeff, 0x8fd0ff],
      frequency: 90,
      emitting: false,
    });
    this.bubbles.startFollow(this.rig, 0, -10);
    this.bubbles.setDepth(7);

    // Gets darker with depth; drawn over the world but under the HUD scene
    this.darkness = this.add.image(0, 0, 'darkness').setDepth(20).setAlpha(0).setScale(DARKNESS_SCALE); // in the world, on the CyberRig

    // When an Upgrade is bought, the CyberRig's look changes.
    const onUpgraded = () => applyRigLook(this.rig, this.profile.upgrades);
    const onFireBore = () => this.fireEscapeBore();
    const onPumped = () => this.pumpedOut();
    const onBraced = () => this.refreshBraces();
    this.game.events.on(EVENTS.upgraded, onUpgraded);
    this.game.events.on(EVENTS.fireBore, onFireBore);
    this.game.events.on(EVENTS.pumped, onPumped);
    this.game.events.on(EVENTS.braced, onBraced);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(EVENTS.upgraded, onUpgraded);
      this.game.events.off(EVENTS.fireBore, onFireBore);
      this.game.events.off(EVENTS.pumped, onPumped);
      this.game.events.off(EVENTS.braced, onBraced);
    });

    const cam = this.cameras.main;
    cam.setZoom(RENDER_SCALE); // centred origin: follow and bounds work as before
    cam.setBounds(0, 0, worldW, worldH);
    cam.startFollow(this.rig, true, 0.15, 0.15);
    cam.setFollowOffset(0, -CAMERA_LEAD); // keep the CyberRig above centre, to see more ground below
    cam.setBackgroundColor('#1a0d0a');

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = kb.addKeys({
      up: K.UP, down: K.DOWN, left: K.LEFT, right: K.RIGHT, w: K.W, a: K.A, s: K.S, d: K.D,
    }) as typeof this.keys;

    this.registry.set(REG.atSurface, true);
    this.registry.set(REG.depth, 0);
    this.registry.set(REG.boring, false);
    this.runStartDeepest = this.profile.deepest;
  }

  update(_time: number, delta: number) {
    const body = this.rig.body as Phaser.Physics.Arcade.Body;
    if (this.drill) {
      this.stepDrill(delta);
      return;
    }
    if (this.busy) return;

    if (this.registry.get(REG.shopOpen)) {
      body.setVelocityX(0);
      body.setAccelerationY(0);
      this.flame.emitting = false;
      sfx.thrustStop();
      return;
    }

    const dt = delta / 1000;
    const stats = rigStats(this.profile.upgrades);
    const input = this.readInput();
    const onGround = body.blocked.down;
    const weight = cargoWeight(this.profile.cargo);
    this.updateWater(body);
    const wet = this.inWater;

    // Hard landings wear down the Hull (water cushions them).
    if (onGround && !this.wasOnGround && this.prevVy > IMPACT_SAFE_SPEED && !wet) {
      const dmg = impactDamage(this.prevVy);
      damageHull(this.profile, dmg);
      this.cameras.main.shake(160, 0.006 + Math.min(dmg, 40) / 4000);
      this.toast(`Hard landing! -${Math.ceil(dmg)} Hull`, '#ff8080');
      sfx.hardLanding(dmg);
    }
    this.wasOnGround = onGround;

    // Thrust (D-pad up)
    const thrusting = input.y < -0.3 && this.profile.fuel > 0;
    if (thrusting) {
      body.setAccelerationY(-thrustAccel(weight, stats.maxRise) * (wet ? FLOOD_THRUST_FACTOR : 1) * Math.min(1, -input.y * 1.25));
      burnFuel(this.profile, thrustFuel(dt, weight) * (wet ? FLOOD_FUEL_FACTOR : 1));
    } else {
      body.setAccelerationY(0);
    }
    const maxRise = wet ? FLOOD_MAX_RISE : stats.maxRise;
    if (body.velocity.y < -maxRise) body.setVelocityY(-maxRise);
    if (wet && body.velocity.y > FLOOD_MAX_FALL) body.setVelocityY(FLOOD_MAX_FALL); // sinks gently
    if (thrusting) this.cornerAssist(body, Math.abs(input.x) > 0.25, dt);
    this.flame.emitting = thrusting;
    if (thrusting) sfx.thrustStart();
    else sfx.thrustStop();

    // Sideways movement
    const ax = Math.abs(input.x);
    const speed = MOVE_SPEED * (onGround ? 1 : AIR_CONTROL) * (wet ? FLOOD_MOVE_FACTOR : 1);
    const targetVx = ax > 0.25 ? Math.sign(input.x) * speed * Math.min(1, ax * 1.3) : 0;
    // Ease into sideways speed (a quick tap is a nudge), and stop or turn round quicker than that.
    const vx = body.velocity.x;
    const speedingUp = targetVx !== 0 && Math.sign(targetVx) === Math.sign(vx || targetVx) && Math.abs(targetVx) > Math.abs(vx);
    const rate = (speedingUp ? SIDE_ACCEL : SIDE_DECEL) * dt;
    body.setVelocityX(vx + Phaser.Math.Clamp(targetVx - vx, -rate, rate));
    if (input.x !== 0) this.rig.setFlipX(input.x < 0);

    // Drilling: only from solid footing
    if (onGround && !thrusting) {
      if (input.y > 0.5 && ax < 0.5) {
        this.tryDrill(0, 1);
      } else if (ax > 0.5 && (input.x < 0 ? body.blocked.left : body.blocked.right)) {
        this.sideHoldMs += delta;
        if (this.sideHoldMs >= SIDE_DRILL_DELAY_MS) this.tryDrill(Math.sign(input.x), 0);
      } else {
        this.sideHoldMs = 0;
      }
    } else {
      this.sideHoldMs = 0;
    }

    this.prevVy = body.velocity.y;
    this.maybeCaveIn(delta);
    this.afterMove(stats.maxFuel, onGround);

    this.saveTimer += delta;
    if (this.saveTimer >= AUTOSAVE_MS) this.persist();
  }

  /**
   * Flying up into a Shaft a little off-centre would catch the rig's edge on the rock beside it.
   * Like slightly rounded corners: slide it into line with the opening instead. While steering
   * sideways it only helps once the rig has actually bumped its head.
   */
  private cornerAssist(body: Phaser.Physics.Arcade.Body, steering: boolean, dt: number) {
    const col = Math.floor(this.rig.x / T);
    const off = this.rig.x - (col * T + T / 2);
    if (Math.abs(off) < 0.5) return;
    const depth = Math.floor((body.top - 4) / T) - SKY_ROWS; // the row just above the rig's head
    if (this.solidAt(col, depth)) return; // no opening above to line up with
    const side = Math.sign(off);
    const edgeCol = Math.floor(((side > 0 ? body.right : body.left) - side) / T);
    if (edgeCol === col || !this.solidAt(edgeCol, depth)) return; // the edge is clear
    if (steering && !body.blocked.up) return;
    this.rig.x -= side * Math.min(Math.abs(off), CORNER_ASSIST_SPEED * dt);
  }

  /** The dark deepens with depth, and the CyberRig's circle of light goes wherever it is on screen. */
  private updateDarkness(depth: number) {
    this.darkness.setAlpha(darknessAt(depth)).setPosition(this.rig.x, this.rig.y);
  }

  /** Bookkeeping after the CyberRig moves: depth, chunks, Recall, arriving at the Surface. */
  private afterMove(maxFuel: number, onGround: boolean) {
    const row = Math.floor(this.rig.y / T);
    const underground = row >= SKY_ROWS;
    const depth = Math.max(0, row - SKY_ROWS + 1);
    if (underground && !this.cameFromBelow) {
      // Leaving the Surface: remember the record to beat, and the Boss heads off.
      this.runStartDeepest = this.profile.deepest;
      this.bossTakeOff();
    }
    this.registry.set(REG.depth, depth);
    if (depth > this.profile.deepest) this.profile.deepest = depth;
    this.updateDarkness(depth);
    sfx.setDepth(depth);
    if (underground && depth > this.trackedDepth) {
      this.trackedDepth = depth;
      this.track({ type: 'depth', depth });
    }
    this.ensureChunks(Math.max(0, row - SKY_ROWS));

    if (underground) {
      this.cameFromBelow = true;
      if (!this.lowFuelWarned && this.profile.fuel < maxFuel * 0.2) {
        this.lowFuelWarned = true;
        this.toast('Fuel low! Head back up.', '#ffcc66');
        sfx.lowFuel();
      }
    }

    if (needsRecall(this.profile, underground)) {
      this.recall();
      return;
    }

    const atSurface = !underground && onGround;
    if (atSurface !== this.registry.get(REG.atSurface)) this.registry.set(REG.atSurface, atSurface);
    if (atSurface && this.cameFromBelow) {
      this.cameFromBelow = false;
      this.lowFuelWarned = false;
      const haul = cargoValue(this.profile.cargo);
      this.trackedDepth = 0;
      if (haul > 0) this.track({ type: 'haul', value: haul });
      const record = this.profile.deepest > this.runStartDeepest && this.profile.deepest >= RECORD_MIN_DEPTH ? this.profile.deepest : null;
      let moment: BossMoment = this.boreHome ? { kind: 'bored', haul } : { kind: 'returned', haul, record };
      this.boreHome = false;
      // The Run is over: the Earthquake countdown ticks. A quake (or, failing a record, a warning) is the news.
      const quake = this.runEnded();
      if (quake?.kind === 'quake' || (quake && moment.kind === 'returned' && moment.record === null)) moment = quake;
      this.persist();
      this.bossLands(moment);
    }
  }

  private readInput(): Stick {
    const k = this.keys;
    const stick = this.registry.get(REG.stick) as Stick;
    const kx = (k.right.isDown || k.d.isDown ? 1 : 0) - (k.left.isDown || k.a.isDown ? 1 : 0);
    const ky = (k.down.isDown || k.s.isDown ? 1 : 0) - (k.up.isDown || k.w.isDown ? 1 : 0);
    return { x: kx || stick.x, y: ky || stick.y };
  }

  private tryDrill(dx: number, dy: number) {
    const col = Math.floor(this.rig.x / T);
    const row = Math.floor(this.rig.y / T);
    const tc = col + dx;
    const tr = row + dy;
    const depth = tr - SKY_ROWS;
    if (depth < 0 || tc < 0 || tc >= WORLD_COLS) return;
    if (depth === 0 && tc < PAD_COLS) {
      if (this.time.now - this.padWarnedAt > 2000) {
        this.padWarnedAt = this.time.now;
        this.toast("Can't drill the landing pad", '#ffcc66');
      }
      return;
    }
    const tile = this.ground.getTileAt(tc, tr);
    if (!tile || this.profile.fuel <= 0) return;
    if (isBoulderIndex(tile.index)) {
      this.bumpBoulder(tc, tr, dx, dy);
      return;
    }

    const stats = rigStats(this.profile.upgrades);
    const hardness = layerAt(depth).hardness * (this.rubble.has(tileKey(tc, depth)) ? RUBBLE_HARDNESS : 1);
    const body = this.rig.body as Phaser.Physics.Arcade.Body;

    this.busy = true;
    this.sideHoldMs = 0;
    body.setVelocity(0, 0);
    body.setAcceleration(0, 0);
    body.moves = false;
    this.collider.active = false;
    this.flame.emitting = false;
    this.rig.setFlipX(false);
    this.rig.setAngle(dx > 0 ? -90 : dx < 0 ? 90 : 0);

    const tileX = tc * T + T / 2;
    const tileY = tr * T + T / 2;
    this.dust.setParticleTint(layerAt(depth).color);
    this.dust.setPosition(tileX, tileY - (dy ? T / 2 : 0));
    this.dust.emitting = true;

    this.drill = {
      tile, tc, tr, depth, hardness,
      fromX: this.rig.x, fromY: this.rig.y,
      toX: tileX, toY: dy ? tileY : this.rig.y,
      elapsed: 0,
      duration: drillTimeMs(hardness, stats.drillSpeed),
    };
    sfx.thrustStop();
    sfx.drillStart(hardness);
  }

  /** Advance the drill in game time (so it pauses with the game). */
  private stepDrill(delta: number) {
    const d = this.drill!;
    d.elapsed += delta;
    const t = Math.min(1, d.elapsed / d.duration);
    const eased = 1 - Math.cos((t * Math.PI) / 2); // ease in
    this.rig.setPosition(d.fromX + (d.toX - d.fromX) * eased, d.fromY + (d.toY - d.fromY) * eased);
    this.rig.x += Math.sin(d.elapsed * 0.08) * 1.5; // drill rattle
    d.tile.setAlpha(1 - t * 0.75);
    if (t >= 1) {
      this.rig.setPosition(d.toX, d.toY);
      this.drill = null;
      this.finishDrill(d.tc, d.tr, d.depth, d.hardness);
    }
  }

  private finishDrill(tc: number, tr: number, depth: number, hardness: number) {
    const stats = rigStats(this.profile.upgrades);
    burnFuel(this.profile, drillFuel(hardness) * (this.inWater ? FLOOD_FUEL_FACTOR : 1));

    const gemTile = this.gems.getTileAt(tc, tr);
    if (gemTile) {
      const gem = GEMS[gemTile.index - TILE.firstGem];
      this.gems.removeTileAt(tc, tr);
      if (tryAddGem(this.profile, gem.id, stats)) {
        this.toast(`+ ${gem.name}`, '#' + gem.color.toString(16).padStart(6, '0'));
        sfx.gem(gemTile.index - TILE.firstGem);
        this.track({ type: 'gem', gem: gem.id });
      } else {
        this.toast('Cargo full! Gem lost.', '#ff8080');
        sfx.cargoFull();
      }
    }

    this.openGround([{ col: tc, depth }]);

    sfx.drillStop();
    this.track({ type: 'drill' });
    this.dust.emitting = false;
    this.rig.setAngle(0);
    const body = this.rig.body as Phaser.Physics.Arcade.Body;
    body.reset(this.rig.x, this.rig.y);
    body.moves = true;
    this.collider.active = true;
    this.prevVy = 0;
    this.busy = false;
  }

  /** The Boss's Emergency Recall: back to the Surface, minus the cargo and a fee. */
  private recall() {
    this.busy = true;
    const body = this.rig.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.setAcceleration(0, 0);
    body.moves = false;
    this.flame.emitting = false;
    this.dust.emitting = false;

    sfx.drillStop();
    sfx.thrustStop();
    sfx.recall();
    const why = this.profile.hull <= 0 ? 'Hull broke!' : 'Out of Fuel!';
    const result = emergencyRecall(this.profile, rigStats(this.profile.upgrades));
    this.cameras.main.fadeOut(450, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const spawn = this.spawnPoint();
      this.rig.setPosition(spawn.x, spawn.y);
      this.rig.setAngle(0);
      body.reset(spawn.x, spawn.y);
      body.moves = true;
      this.collider.active = true;
      this.prevVy = 0;
      this.wasOnGround = true;
      this.cameFromBelow = false;
      this.lowFuelWarned = false;
      this.trackedDepth = 0;
      this.cameras.main.fadeIn(450, 0, 0, 0);
      this.busy = false;
      this.toast(`${why} Emergency Recall`, '#ff8080');
      const bills = result.repairBill ? ` + ${result.repairBill} repairs` : '';
      this.toast(`Lost ${result.gemsLost} Gems · Fee ${result.rescueFee}${bills}`, '#ffcc66');
      this.registry.set(REG.atSurface, true);
      this.registry.set(REG.depth, 0);
      const quake = this.runEnded();
      this.persist();
      this.bossParked(); // the fade hid the landing: he's already there
      const recalled: BossMoment = { kind: 'recalled', charged: result.charged };
      this.game.events.emit(EVENTS.arrivedSurface, quake?.kind === 'quake' ? quake : recalled);
    });
  }

  /**
   * The Escape Bore: a flash and a roar, then the CyberRig bores straight up through everything
   * (rock, Boulders, Rubble, pockets) with all its Gems, carving a new Shaft from where it started,
   * and pops out at the Surface and hops to the Depot. Gems in its path are destroyed.
   * (If ESCAPE_BORE_RISE is set below the world's depth, a deep bore stops in a side pocket instead.)
   */
  private fireEscapeBore() {
    const row = Math.floor(this.rig.y / T);
    const fromDepth = row - SKY_ROWS;
    if (this.busy || this.drill || !this.profile.escapeBore || fromDepth < 1) return;
    const col = Math.floor(this.rig.x / T);
    const plan = planEscapeBore(col, fromDepth, (c, d) => this.solidAt(c, d));
    this.profile.escapeBore = false;

    this.busy = true;
    this.registry.set(REG.boring, true);
    const body = this.rig.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.setAcceleration(0, 0);
    body.moves = false;
    this.collider.active = false;
    this.rig.setAngle(0);
    this.flame.emitting = true;
    this.sparks.explode(30, this.rig.x, this.rig.y + 20);
    const cam = this.cameras.main;
    cam.shake(450, 0.015);
    sfx.thrustStop();
    sfx.boreFire();
    this.tweens.add({ targets: this.rig, x: col * T + T / 2, y: this.rig.y + 12, duration: 300, ease: 'Quad.easeOut' }); // brace for it

    // The column carves open as the CyberRig's nose reaches each tile; side pockets open at the end.
    const column = plan.carve.filter((s) => s.col === col).sort((a, b) => b.depth - a.depth);
    const sides = plan.carve.filter((s) => s.col !== col);
    let next = 0; // index into column of the next tile to carve
    const carveTo = (noseDepth: number) => {
      const spots: Spot[] = [];
      while (next < column.length && column[next].depth >= noseDepth) spots.push(column[next++]);
      if (!spots.length) return;
      for (const { col: c, depth: d } of spots) this.gems.removeTileAt(c, SKY_ROWS + d);
      this.openGround(spots);
    };

    this.time.delayedCall(320, () => {
      cam.flash(250, 255, 240, 220);
      cam.setLerp(1, 1); // keep up with the CyberRig at full speed
      sfx.drillStart(6);
      const spawn = this.spawnPoint();
      const riseY = plan.reachesSurface ? spawn.y : (SKY_ROWS + plan.land.depth) * T + T / 2;
      const rows = (this.rig.y - riseY) / T;
      const duration = Phaser.Math.Clamp(600 + rows * 8, 900, 4500);
      cam.shake(duration, 0.006);
      this.dust.emitting = true;
      this.tweens.add({
        targets: this.rig,
        y: riseY,
        duration,
        ease: 'Cubic.easeInOut',
        onUpdate: () => {
          const nose = Math.floor((this.rig.y - T / 2) / T) - SKY_ROWS; // the row the top of the rig is in
          carveTo(nose - 1);
          const depth = Math.max(0, Math.floor(this.rig.y / T) - SKY_ROWS + 1);
          this.ensureChunks(Math.max(0, nose));
          this.registry.set(REG.depth, depth);
          this.updateDarkness(depth);
          this.dust.setParticleTint(layerAt(Math.max(0, nose)).color);
          this.dust.setPosition(this.rig.x, this.rig.y - T / 2);
        },
        onComplete: () => {
          carveTo(-1);
          if (sides.length) this.openGround(sides);
          this.dust.emitting = false;
          sfx.drillStop();
          const to = plan.reachesSurface ? spawn : { x: plan.land.col * T + T / 2, y: riseY };
          if (plan.reachesSurface) {
            this.sparks.explode(40, this.rig.x, SKY_ROWS * T);
            cam.shake(300, 0.012);
          }
          // Hop out of the hole: to the Depot's pad, or sideways into the pocket.
          this.tweens.add({ targets: this.rig, x: to.x, duration: 650, ease: 'Sine.easeInOut' });
          this.tweens.add({
            targets: this.rig,
            y: to.y - (plan.reachesSurface ? 150 : 24),
            duration: 325,
            ease: 'Quad.easeOut',
            yoyo: true,
            onComplete: () => this.endEscapeBore(body, to, plan.reachesSurface, fromDepth - plan.land.depth),
          });
        },
      });
    });
  }

  private endEscapeBore(body: Phaser.Physics.Arcade.Body, to: { x: number; y: number }, home: boolean, rise: number) {
    this.rig.setPosition(to.x, to.y);
    body.reset(to.x, to.y);
    body.moves = true;
    this.collider.active = true;
    this.flame.emitting = false;
    this.prevVy = 0;
    this.wasOnGround = true;
    this.cameras.main.setLerp(0.15, 0.15);
    this.boreHome = home;
    this.busy = false;
    this.registry.set(REG.boring, false);
    if (home) {
      this.toast('Escape Bore! Straight home.', '#e0b3ff');
    } else {
      this.toast(`Escape Bore! Up ${rise} m`, '#e0b3ff');
      this.toast('Drill back to your tunnel', '#ffe2c4');
    }
    this.persist();
    // Arriving at the Surface is picked up by afterMove (it opens the Depot) on the next frame.
  }

  // ---------- Water Pockets and Floods ----------

  /**
   * Tiles just carved out (drilled, or blasted by the Escape Bore) become open Shaft. Any Water
   * Pocket they cut into bursts, and any Flood they touch flows into the new space.
   */
  private openGround(spots: Spot[]) {
    const fresh = spots.filter((s) => this.solidAt(s.col, s.depth));
    const freshKeys = new Set(fresh.map((s) => tileKey(s.col, s.depth)));
    const seed = this.profile.seed;
    const change = releaseWater(
      fresh,
      this.wet,
      (c, d) => isPocket(seed, c, d) && !this.dug.has(tileKey(c, d)) && !this.rubble.has(tileKey(c, d)), // a refilled pocket stays burst
      (c, d) => !freshKeys.has(tileKey(c, d)) && this.solidAt(c, d),
    );

    const opened = [...spots, ...change.burst];
    let dugRubble = false;
    for (const { col: c, depth: d } of opened) {
      const key = tileKey(c, d);
      if (!this.dug.has(key)) {
        this.dug.add(key);
        this.profile.dug.push(key);
      }
      if (this.rubble.delete(key)) dugRubble = true;
      this.ground.removeTileAt(c, SKY_ROWS + d);
      this.drawStrut(c, d);
    }
    if (dugRubble) this.profile.rubble = [...this.rubble];
    // The new holes and their open neighbours get fresh tunnel edges.
    for (const { col: c, depth: d } of opened) {
      for (const [dc, dd] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) this.refreshBack(c + dc, d + dd);
    }

    if (change.drained.length || change.filled.length) this.profile.water = [...this.wet];
    for (const { col: c, depth: d } of change.drained) {
      this.drawWater(c, d);
      this.drawWater(c, d + 1);
    }
    // Let the water pour in visibly, the deepest tiles first.
    const step = Math.min(40, 1400 / Math.max(1, change.filled.length));
    change.filled.forEach(({ col: c, depth: d }, i) => {
      this.time.delayedCall(i * step, () => {
        if (!this.wet.has(tileKey(c, d))) return;
        this.waterLayer.putTileAt(TILE.waterTop, c, SKY_ROWS + d);
        if (this.wet.has(tileKey(c, d + 1))) this.waterLayer.putTileAt(TILE.water, c, SKY_ROWS + d + 1);
      });
    });

    if (change.burst.length) {
      const first = change.burst[0];
      this.cameras.main.shake(300, 0.006);
      this.bubbles.explode(24, first.col * T + T / 2, (SKY_ROWS + first.depth) * T + T / 2);
      sfx.floodBurst(change.burst.length);
      this.toast('Water Pocket! The Shaft is flooding.', '#8fd0ff');
      this.track({ type: 'pocket' });
    }
  }

  /** Redraw one Flood tile: the water's surface shows where there's no water above. */
  private drawWater(col: number, depth: number) {
    if (col < 0 || col >= WORLD_COLS || depth < 0 || depth >= MAX_DEPTH) return;
    const row = SKY_ROWS + depth;
    if (!this.wet.has(tileKey(col, depth))) {
      this.waterLayer.removeTileAt(col, row);
      return;
    }
    this.waterLayer.putTileAt(this.wet.has(tileKey(col, depth - 1)) ? TILE.water : TILE.waterTop, col, row);
  }

  /** In or out of a Flood: water slows the CyberRig, holds it up and cushions landings. */
  private updateWater(body: Phaser.Physics.Arcade.Body) {
    const col = Math.floor(this.rig.x / T);
    const depth = Math.floor(this.rig.y / T) - SKY_ROWS;
    const wet = depth >= 0 && this.wet.has(tileKey(col, depth));
    this.bubbles.emitting = wet;
    if (wet === this.inWater) return;
    this.inWater = wet;
    body.setGravityY(wet ? -GRAVITY * FLOOD_BUOYANCY : 0);
    this.rig.setMaxVelocity(MOVE_SPEED, wet ? Math.max(FLOOD_MAX_FALL, FLOOD_MAX_RISE) : MAX_FALL_SPEED);
    if (wet && body.velocity.y > FLOOD_MAX_FALL) body.setVelocityY(FLOOD_MAX_FALL); // splashing in brakes the fall
    sfx.splash(wet);
    this.bubbles.explode(10, this.rig.x, this.rig.y - (wet ? 20 : -10));
  }

  /** The Depot pumped every Flood dry. */
  private pumpedOut() {
    for (const key of this.wet) this.waterLayer.removeTileAt(key % WORLD_COLS, SKY_ROWS + Math.floor(key / WORLD_COLS));
    this.wet.clear();
  }

  // ---------- The Boss and his rocket ----------

  private makeBoss() {
    this.rocket = this.add.image(ROCKET_X, ROCKET_LANDED_Y, 'rocket').setDepth(3).setScale(1 / RENDER_SCALE);
    this.boss = this.add.image(ROCKET_X - 86, SKY_ROWS * T - BOSS_FIGURE_H / 2, 'boss-figure').setDepth(3).setScale(1 / RENDER_SCALE);
    this.rocketFlame = this.add.particles(0, 0, 'pixel', {
      speed: { min: 80, max: 220 },
      angle: { min: 70, max: 110 },
      lifespan: 420,
      scale: { start: 2.2, end: 0 },
      tint: [0xffe066, 0xff7a1a, 0xff3b1a],
      frequency: 12,
      emitting: false,
    });
    this.rocketFlame.startFollow(this.rocket, 0, ROCKET_H / 2 - 6);
    this.rocketFlame.setDepth(2);
    this.bossParked();
  }

  /** Put the rocket on the pad with the Boss beside it, no animation. */
  private bossParked() {
    this.tweens.killTweensOf(this.rocket);
    this.rocket.setY(ROCKET_LANDED_Y).setVisible(true);
    this.rocketFlame.emitting = false;
    this.boss.setVisible(true);
    this.bossHere = true;
  }

  /** The CyberRig went underground: the Boss hops in and blasts off. */
  private bossTakeOff() {
    this.bossHere = false;
    this.boss.setVisible(false);
    this.tweens.killTweensOf(this.rocket); // also cancels a landing still under way
    if (!this.rocket.visible) return;
    this.rocketFlame.emitting = true;
    sfx.rocket(false);
    this.tweens.add({
      targets: this.rocket,
      y: ROCKET_SKY_Y,
      duration: 1400,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.rocketFlame.emitting = false;
        this.rocket.setVisible(false);
      },
    });
  }

  /** Back at the Surface: the Boss lands, then has something to say (the Depot opens). */
  private bossLands(moment: BossMoment) {
    if (this.bossHere) {
      this.game.events.emit(EVENTS.arrivedSurface, moment);
      return;
    }
    this.tweens.killTweensOf(this.rocket);
    this.rocket.setY(ROCKET_SKY_Y).setVisible(true);
    this.rocketFlame.emitting = true;
    sfx.rocket(true);
    this.tweens.add({
      targets: this.rocket,
      y: ROCKET_LANDED_Y,
      duration: 900,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.bossParked();
        this.cameras.main.shake(120, 0.003);
        this.game.events.emit(EVENTS.arrivedSurface, moment);
      },
    });
  }

  private ensureChunks(depthRow: number) {
    const current = Math.floor(depthRow / CHUNK_ROWS);
    for (let i = current - 1; i <= current + 2; i++) {
      if (i < 0 || i * CHUNK_ROWS >= MAX_DEPTH || this.filledChunks.has(i)) continue;
      this.filledChunks.add(i);
      this.fillChunk(i);
    }
  }

  private fillChunk(index: number) {
    const cells = generateChunk(this.profile.seed, index, WORLD_COLS, CHUNK_ROWS);
    cells.forEach((row, r) => {
      const depth = index * CHUNK_ROWS + r;
      if (depth >= MAX_DEPTH) return;
      row.forEach((cell, c) => this.drawTile(c, depth, cell));
    });
  }

  /** Draw one tile as the world has it now: rock, Rubble or open Shaft, with its Gem, Supports and water. */
  private drawTile(c: number, depth: number, generated?: Cell) {
    const seed = this.profile.seed;
    const key = tileKey(c, depth);
    const mapRow = SKY_ROWS + depth;
    const isRubble = this.rubble.has(key);
    const cell = isRubble ? rubbleCell(seed, this.profile.quakes, c, depth) : generated ?? cellAt(seed, c, depth);
    const open = !isRubble && (!cell.solid || this.dug.has(key));
    this.back.putTileAt(TILE.back(cell.layer, open ? this.backMask(c, depth) : 0), c, mapRow);
    this.drawStrut(c, depth);
    if (open) {
      this.ground.removeTileAt(c, mapRow);
      this.gems.removeTileAt(c, mapRow);
      this.drawWater(c, depth);
      return;
    }
    this.waterLayer.removeTileAt(c, mapRow);
    const roll = hash3(seed ^ VARIANT_SALT, c, depth);
    let tileIndex: number;
    if (isRubble) {
      tileIndex = TILE.rubble(cell.layer);
    } else if (cell.pocket) {
      tileIndex = TILE.damp(cell.layer);
    } else if (cell.boulder) {
      tileIndex = TILE.boulder(cell.layer, roll < 0.5 ? 0 : 1);
    } else if (cell.layer > 0 && depth === LAYERS[cell.layer].startDepth) {
      tileIndex = TILE.transition(cell.layer);
    } else {
      // Mostly plain rock, with pebbly variants mixed in.
      tileIndex = TILE.rock(cell.layer, roll < 0.4 ? 0 : 1 + Math.floor(((roll - 0.4) / 0.6) * (ROCK_VARIANTS - 1)));
    }
    this.ground.putTileAt(tileIndex, c, mapRow);
    if (cell.gem) this.gems.putTileAt(TILE.gem(gemIndex(cell.gem)), c, mapRow);
    else this.gems.removeTileAt(c, mapRow);
  }

  /** Supports show on dug tunnel tiles above the braced depth. */
  private drawStrut(c: number, depth: number) {
    if (this.dug.has(tileKey(c, depth)) && depth < this.profile.bracedTo) this.braces.putTileAt(TILE.strut, c, SKY_ROWS + depth);
    else this.braces.removeTileAt(c, SKY_ROWS + depth);
  }

  /** New Supports were bought: show them on every loaded braced tunnel tile. */
  private refreshBraces() {
    for (const key of this.dug) {
      const depth = Math.floor(key / WORLD_COLS);
      if (this.filledChunks.has(Math.floor(depth / CHUNK_ROWS))) this.drawStrut(key % WORLD_COLS, depth);
    }
  }

  // ---------- Cave-ins ----------

  /** Deep down, now and then, the Shaft just above the CyberRig starts to give way. */
  private maybeCaveIn(delta: number) {
    const depth = Math.floor(this.rig.y / T) - SKY_ROWS;
    if (depth < 1 || this.caveInPending || this.time.now - this.caveInAt < CAVEIN_COOLDOWN_MS) return;
    if (Math.random() >= caveInChance(depth + 1) * (delta / 1000)) return;
    const col = Math.floor(this.rig.x / T);
    const spots = pickCaveIn(col, depth, (c, d) => this.dug.has(tileKey(c, d)), this.profile.bracedTo, Math.random);
    if (spots) this.startCaveIn(spots);
  }

  /** Dust and a rumble first, then the tiles come down as Rubble (never onto the CyberRig itself). */
  private startCaveIn(spots: Spot[]) {
    this.caveInPending = true;
    this.caveInAt = this.time.now;
    const top = Math.min(...spots.map((s) => s.depth));
    const bottom = Math.max(...spots.map((s) => s.depth));
    const col = spots[0].col;
    const dust = this.add.particles(0, 0, 'pixel', {
      x: { min: col * T + 4, max: col * T + T - 4 },
      y: { min: (SKY_ROWS + top) * T, max: (SKY_ROWS + bottom + 1) * T },
      speedY: { min: 60, max: 180 },
      gravityY: 300,
      lifespan: 900,
      scale: { start: 1, end: 0.3 },
      tint: layerAt(bottom).color,
      frequency: 25,
    }).setDepth(5);
    this.cameras.main.shake(CAVEIN_WARNING_MS, 0.004);
    sfx.caveIn();
    this.toast('Cave-in! Rock coming down above you!', '#ffb347');

    this.time.delayedCall(CAVEIN_WARNING_MS, () => {
      dust.stop();
      this.time.delayedCall(1000, () => dust.destroy());
      this.caveInPending = false;
      const body = this.rig.body as Phaser.Physics.Arcade.Body;
      const rigTop = Math.floor(body.top / T) - SKY_ROWS;
      const rigBottom = Math.floor((body.bottom - 1) / T) - SKY_ROWS;
      const fall = spots.filter((s) => !(s.col === Math.floor(this.rig.x / T) && s.depth >= rigTop && s.depth <= rigBottom));
      if (!fall.length) return;
      collapse(this.profile, fall);
      this.dug = new Set(this.profile.dug);
      this.rubble = new Set(this.profile.rubble);
      this.wet = new Set(this.profile.water);
      for (const { col: c, depth: d } of fall) {
        this.drawTile(c, d);
        this.drawWater(c, d + 1);
        for (const [dc, dd] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.refreshBack(c + dc, d + dd);
      }
      this.cameras.main.shake(250, 0.01);
      sfx.boulder();
      this.persist();
    });
  }

  // ---------- Earthquakes ----------

  /**
   * A Run just ended at the Surface: tick the Earthquake countdown. On a quake, redraw the Shaft it
   * filled and drained, and shake everything. Returns the Boss's news, if any.
   */
  private runEnded(): Extract<BossMoment, { kind: 'quake' | 'quakeSoon' }> | null {
    const end = endRun(this.profile, Math.random());
    if (!end) return null;
    if (end.kind === 'warning') {
      this.toast(end.runsLeft <= 1 ? 'Earthquake after your next Run!' : `Earthquake in ${end.runsLeft} Runs`, '#ffb347');
      return { kind: 'quakeSoon', runs: end.runsLeft };
    }
    this.dug = new Set(this.profile.dug);
    this.rubble = new Set(this.profile.rubble);
    this.wet = new Set(this.profile.water);
    const loaded = (d: number) => this.filledChunks.has(Math.floor(d / CHUNK_ROWS));
    for (const key of end.filled) {
      const c = key % WORLD_COLS;
      const d = Math.floor(key / WORLD_COLS);
      if (!loaded(d)) continue; // drawn when its chunk loads
      this.drawTile(c, d);
      for (const [dc, dd] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.refreshBack(c + dc, d + dd);
    }
    for (const key of end.drained) {
      const c = key % WORLD_COLS;
      const d = Math.floor(key / WORLD_COLS);
      this.drawWater(c, d);
      this.drawWater(c, d + 1);
    }
    this.cameras.main.shake(1600, 0.018);
    sfx.quake();
    this.toast('EARTHQUAKE!', '#ffb347');
    if (end.filled.length) this.toast('The Shaft filled with Rubble: soft digging, fresh Gems', '#ffe2c4');
    else this.toast('Your Supports held the Shaft open', '#ffe2c4');
    const news = trackProgress(this.profile, null);
    if (hasNews(news)) this.game.events.emit(EVENTS.progress, news);
    return { kind: 'quake', filled: end.filled.length };
  }

  /** Is this tile solid rock right now? Works for chunks that haven't loaded yet too. */
  private solidAt(col: number, depth: number): boolean {
    if (col < 0 || col >= WORLD_COLS) return true;
    if (depth < 0) return false; // open sky
    if (depth >= MAX_DEPTH) return true;
    const key = depth * WORLD_COLS + col;
    if (this.rubble.has(key)) return true;
    return cellAt(this.profile.seed, col, depth).solid && !this.dug.has(key);
  }

  private backMask(col: number, depth: number): number {
    return (
      (this.solidAt(col, depth - 1) ? MASK.up : 0) |
      (this.solidAt(col + 1, depth) ? MASK.right : 0) |
      (this.solidAt(col, depth + 1) ? MASK.down : 0) |
      (this.solidAt(col - 1, depth) ? MASK.left : 0)
    );
  }

  /** Redraw one tile's tunnel background (only if its chunk is loaded; otherwise it's drawn on load). */
  private refreshBack(col: number, depth: number) {
    if (col < 0 || col >= WORLD_COLS || depth < 0 || depth >= MAX_DEPTH) return;
    if (!this.filledChunks.has(Math.floor(depth / CHUNK_ROWS))) return;
    if (this.solidAt(col, depth)) return;
    this.back.putTileAt(TILE.back(layerIndexAt(depth), this.backMask(col, depth)), col, SKY_ROWS + depth);
  }

  /** Pushing into a Boulder: it won't drill, so rattle, spark and say so (not every frame). */
  private bumpBoulder(tc: number, tr: number, dx: number, dy: number) {
    this.sideHoldMs = 0;
    const x = tc * T + T / 2 - dx * (T / 2);
    const y = tr * T + T / 2 - dy * (T / 2);
    this.sparks.explode(6, x, y);
    sfx.boulder();
    if (this.time.now - this.boulderWarnedAt > 4000) {
      this.boulderWarnedAt = this.time.now;
      this.cameras.main.shake(90, 0.004);
      this.toast("Boulder! Can't drill it — go around.", '#c8d2e0');
    }
  }

  private spawnPoint() {
    return { x: SPAWN_COL * T + T / 2, y: SKY_ROWS * T - RIG_TEX / 2 - 1 };
  }

  private drawSky(worldW: number) {
    const g = this.add.graphics();
    const h = SKY_ROWS * T;
    g.fillGradientStyle(0x4a1a0c, 0x4a1a0c, 0xe39a64, 0xe39a64, 1);
    g.fillRect(0, 0, worldW, h);
    // a pale sun and two moons
    g.fillStyle(0xf8d9b0, 0.95);
    g.fillCircle(worldW - 150, 150, 40);
    g.fillStyle(0xd9c1a8, 0.7);
    g.fillCircle(worldW - 330, 90, 10);
    g.fillCircle(420, 120, 6);
    // two ranges of hills, far (pale) and near (darker)
    const ridge = (base: number, amp: number, color: number, seed: number) => {
      g.fillStyle(color, 1);
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= worldW; x += 24) {
        const y = base - amp * (0.5 + 0.3 * Math.sin(x * 0.006 + seed) + 0.2 * Math.sin(x * 0.019 + seed * 2));
        g.lineTo(x, y);
      }
      g.lineTo(worldW, h);
      g.closePath();
      g.fillPath();
    };
    ridge(h - 60, 120, 0xc97a52, 1);
    ridge(h - 10, 80, 0xa4512f, 4);
  }

  private drawDepot() {
    const g = this.add.graphics();
    const baseY = SKY_ROWS * T;
    const w = PAD_COLS * T;
    g.fillStyle(0xd9d4cc, 1);
    g.fillRect(8, baseY - 150, w - 16, 150);
    g.fillStyle(0x9aa3ad, 1);
    g.fillRect(8, baseY - 166, w - 16, 18);
    g.fillStyle(0x39c6ff, 1);
    for (let i = 0; i < 3; i++) g.fillRect(28 + i * 56, baseY - 128, 36, 28);
    g.fillStyle(0xff7a1a, 1);
    g.fillRect(8, baseY - 80, w - 16, 10);
    g.lineStyle(4, 0x9aa3ad, 1);
    g.lineBetween(w - 40, baseY - 166, w - 40, baseY - 230);
    g.fillStyle(0xff3b1a, 1);
    g.fillTriangle(w - 40, baseY - 230, w - 40, baseY - 206, w - 8, baseY - 218);
    this.add
      .text(w / 2, baseY - 92, 'DEPOT', { fontFamily: 'Arial Black, Arial, sans-serif', fontSize: '22px', color: '#3a1408' })
      .setOrigin(0.5);
  }

  /** Count something towards Missions and Milestones; the UI announces anything new. */
  private track(e: MissionEvent) {
    const news = trackProgress(this.profile, e);
    if (hasNews(news)) this.game.events.emit(EVENTS.progress, news);
  }

  private toast(message: string, color = '#ffffff') {
    this.game.events.emit(EVENTS.toast, message, color);
  }

  private persist() {
    this.saveTimer = 0;
    saveProfile(window.localStorage, this.profile);
  }
}
