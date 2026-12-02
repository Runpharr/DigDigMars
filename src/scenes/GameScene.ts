import Phaser from 'phaser';
import {
  AIR_CONTROL, AUTOSAVE_MS, CHUNK_ROWS, GEMS, IMPACT_SAFE_SPEED, MAX_DEPTH, MAX_FALL_SPEED,
  MAX_RISE_SPEED, MOVE_SPEED, PAD_COLS, SIDE_DRILL_DELAY_MS, SKY_ROWS, SPAWN_COL, TILE_SIZE,
  WORLD_COLS,
} from '../config';
import { EVENTS, REG, type Stick } from '../events';
import { rigStats } from '../systems/economy';
import type { Profile } from '../systems/profile';
import {
  burnFuel, cargoWeight, damageHull, drillFuel, drillTimeMs, emergencyRecall, impactDamage,
  needsRecall, thrustAccel, thrustFuel, tryAddGem,
} from '../systems/run';
import { saveProfile } from '../systems/save';
import { gemIndex, generateChunk, layerAt } from '../systems/terrain';
import { TILE } from './PreloadScene';

const T = TILE_SIZE;

/** The dig itself: terrain, the CyberRig, drilling, flying, Fuel/Hull and the Emergency Recall. */
export class GameScene extends Phaser.Scene {
  private profile!: Profile;
  private rig!: Phaser.Physics.Arcade.Sprite;
  private back!: Phaser.Tilemaps.TilemapLayer;
  private ground!: Phaser.Tilemaps.TilemapLayer;
  private gems!: Phaser.Tilemaps.TilemapLayer;
  private collider!: Phaser.Physics.Arcade.Collider;
  private flame!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;

  private dug = new Set<number>();
  private filledChunks = new Set<number>();
  private busy = false; // drilling or being recalled: player input is ignored
  private sideHoldMs = 0;
  private prevVy = 0;
  private wasOnGround = true;
  private cameFromBelow = false;
  private lowFuelWarned = false;
  private saveTimer = 0;
  private padWarnedAt = -Infinity;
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
    this.filledChunks.clear();
    this.busy = false;
    this.drill = null;

    const worldW = WORLD_COLS * T;
    const worldH = (SKY_ROWS + MAX_DEPTH) * T;

    // Sky and the Surface depot
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x6b2a14, 0x6b2a14, 0xe39a64, 0xe39a64, 1);
    sky.fillRect(0, 0, worldW, SKY_ROWS * T);
    sky.fillStyle(0xf3c08e, 0.9);
    sky.fillCircle(worldW - 150, 140, 46);
    this.drawDepot();

    // Terrain: a background wall, the drillable ground, and Gems on top
    const map = this.make.tilemap({ tileWidth: T, tileHeight: T, width: WORLD_COLS, height: SKY_ROWS + MAX_DEPTH });
    const tiles = map.addTilesetImage('tiles', 'tiles', T, T, 0, 0)!;
    this.back = map.createBlankLayer('back', tiles)!;
    this.ground = map.createBlankLayer('ground', tiles)!;
    this.gems = map.createBlankLayer('gems', tiles)!;
    // Register the rock indices first so tiles placed later (as chunks load) collide too.
    this.ground.setCollision([0, 1, 2, 3, 4]);
    this.ensureChunks(0);

    // Landing pad over the depot columns
    const pad = this.add.graphics();
    pad.fillStyle(0x8c96a0, 1);
    pad.fillRect(0, SKY_ROWS * T, PAD_COLS * T, 12);
    pad.fillStyle(0xffc400, 1);
    for (let x = 0; x < PAD_COLS * T; x += 32) pad.fillRect(x, SKY_ROWS * T, 16, 6);

    // The CyberRig
    const spawn = this.spawnPoint();
    this.rig = this.physics.add.sprite(spawn.x, spawn.y, 'rig');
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

    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, worldH);
    cam.startFollow(this.rig, true, 0.15, 0.15);
    cam.setFollowOffset(0, -120);
    cam.setBackgroundColor('#1a0d0a');

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = kb.addKeys({
      up: K.UP, down: K.DOWN, left: K.LEFT, right: K.RIGHT, w: K.W, a: K.A, s: K.S, d: K.D,
    }) as typeof this.keys;

    this.registry.set(REG.atSurface, true);
    this.registry.set(REG.depth, 0);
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
      return;
    }

    const dt = delta / 1000;
    const stats = rigStats(this.profile.upgrades);
    const input = this.readInput();
    const onGround = body.blocked.down;
    const weight = cargoWeight(this.profile.cargo);

    // Hard landings wear down the Hull.
    if (onGround && !this.wasOnGround && this.prevVy > IMPACT_SAFE_SPEED) {
      const dmg = impactDamage(this.prevVy);
      damageHull(this.profile, dmg);
      this.cameras.main.shake(160, 0.006 + Math.min(dmg, 40) / 4000);
      this.toast(`Hard landing! -${Math.ceil(dmg)} Hull`, '#ff8080');
    }
    this.wasOnGround = onGround;

    // Thrust (joystick up)
    const thrusting = input.y < -0.3 && this.profile.fuel > 0;
    if (thrusting) {
      body.setAccelerationY(-thrustAccel(weight) * Math.min(1, -input.y * 1.25));
      burnFuel(this.profile, thrustFuel(dt, weight));
    } else {
      body.setAccelerationY(0);
    }
    if (body.velocity.y < -MAX_RISE_SPEED) body.setVelocityY(-MAX_RISE_SPEED);
    this.flame.emitting = thrusting;

    // Sideways movement
    const ax = Math.abs(input.x);
    const speed = MOVE_SPEED * (onGround ? 1 : AIR_CONTROL);
    body.setVelocityX(ax > 0.25 ? Math.sign(input.x) * speed * Math.min(1, ax * 1.3) : 0);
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
    this.afterMove(stats.maxFuel, onGround);

    this.saveTimer += delta;
    if (this.saveTimer >= AUTOSAVE_MS) this.persist();
  }

  /** Bookkeeping after the CyberRig moves: depth, chunks, Recall, arriving at the Surface. */
  private afterMove(maxFuel: number, onGround: boolean) {
    const row = Math.floor(this.rig.y / T);
    const underground = row >= SKY_ROWS;
    const depth = Math.max(0, row - SKY_ROWS + 1);
    this.registry.set(REG.depth, depth);
    if (depth > this.profile.deepest) this.profile.deepest = depth;
    this.ensureChunks(Math.max(0, row - SKY_ROWS));

    if (underground) {
      this.cameFromBelow = true;
      if (!this.lowFuelWarned && this.profile.fuel < maxFuel * 0.2) {
        this.lowFuelWarned = true;
        this.toast('Fuel low! Head back up.', '#ffcc66');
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
      this.persist();
      this.game.events.emit(EVENTS.arrivedSurface);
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

    const stats = rigStats(this.profile.upgrades);
    const hardness = layerAt(depth).hardness;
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
    burnFuel(this.profile, drillFuel(hardness));
    this.ground.removeTileAt(tc, tr);

    const gemTile = this.gems.getTileAt(tc, tr);
    if (gemTile) {
      const gem = GEMS[gemTile.index - TILE.firstGem];
      this.gems.removeTileAt(tc, tr);
      if (tryAddGem(this.profile, gem.id, stats)) {
        this.toast(`+ ${gem.name}`, '#' + gem.color.toString(16).padStart(6, '0'));
      } else {
        this.toast('Cargo full! Gem lost.', '#ff8080');
      }
    }

    const key = depth * WORLD_COLS + tc;
    if (!this.dug.has(key)) {
      this.dug.add(key);
      this.profile.dug.push(key);
    }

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
      this.cameras.main.fadeIn(450, 0, 0, 0);
      this.busy = false;
      this.toast(`${why} Emergency Recall`, '#ff8080');
      const bills = result.repairBill ? ` + ${result.repairBill} repairs` : '';
      this.toast(`Lost ${result.gemsLost} Gems · Fee ${result.rescueFee}${bills}`, '#ffcc66');
      this.registry.set(REG.atSurface, true);
      this.registry.set(REG.depth, 0);
      this.persist();
      this.game.events.emit(EVENTS.arrivedSurface);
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
      const mapRow = SKY_ROWS + depth;
      row.forEach((cell, c) => {
        this.back.putTileAt(TILE.back(cell.layer), c, mapRow);
        if (!cell.solid || this.dug.has(depth * WORLD_COLS + c)) return;
        this.ground.putTileAt(TILE.rock(cell.layer), c, mapRow);
        if (cell.gem) this.gems.putTileAt(TILE.gem(gemIndex(cell.gem)), c, mapRow);
      });
    });
  }

  private spawnPoint() {
    return { x: SPAWN_COL * T + T / 2, y: SKY_ROWS * T - this.textures.get('rig').source[0].height / 2 - 1 };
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

  private toast(message: string, color = '#ffffff') {
    this.game.events.emit(EVENTS.toast, message, color);
  }

  private persist() {
    this.saveTimer = 0;
    saveProfile(window.localStorage, this.profile);
  }
}
