import Phaser from 'phaser';
import {
  DEPOT_CLOSE_LOCK_MS, ESCAPE_BORE_ARM_MS, ESCAPE_BORE_PRICE, ESCAPE_BORE_RISE, ESCAPE_BORE_UNLOCK_DEPTH, GAME_HEIGHT, GAME_WIDTH, MAX_DEPTH, RENDER_SCALE, QUAKE_WARN_RUNS, SAFE_MARGIN, TILE_SIZE, UPGRADES, BRACE_STEP, type GemId, type UpgradeId,
} from '../config';
import { EVENTS, REG } from '../events';
import {
  buyUpgrade, cargoCount, cargoValue, gemDef, refuel, refuelQuote, repair, repairQuote, rigStats,
  sellAll, upgradePrice,
} from '../systems/economy';
import { bossLine, type BossMoment } from '../systems/boss';
import { buyEscapeBore, escapeBoreUnlocked } from '../systems/escapeBore';
import { pumpFloods, pumpQuote } from '../systems/flood';
import type { Profile } from '../systems/profile';
import { bracePrice, buyBrace } from '../systems/quake';
import { cargoWeight } from '../systems/run';
import { saveProfile } from '../systems/save';
import { Button } from '../ui/Button';
import { sfx } from '../audio/sfx';
import { loadSettings, nextSoundMode, saveSettings, type SoundMode } from '../systems/settings';
import { DPad } from '../ui/DPad';
import { GoalsPanel } from '../ui/GoalsPanel';
import { claimableCount, refreshMissions, missionText } from '../systems/missions';
import { hasNews, trackProgress, type ProgressNews } from '../systems/progress';
import { ensureRigTexture } from '../entities/rigTexture';

import { UI_FONT as FONT } from '../config';
const W = GAME_WIDTH;
const H = GAME_HEIGHT;

interface Bar {
  fill: Phaser.GameObjects.Rectangle;
  width: number;
}

/** The HUD, D-pad, toasts and the Surface panel. Runs in parallel with Game so the camera never moves it. */
export class UIScene extends Phaser.Scene {
  private profile!: Profile;
  private dpad!: DPad;
  private fuelBar!: Bar;
  private hullBar!: Bar;
  private cargoText!: Phaser.GameObjects.Text;
  private depthText!: Phaser.GameObjects.Text;
  private coinText!: Phaser.GameObjects.Text;
  private shopButton!: Button;
  private bossText!: Phaser.GameObjects.Text;
  private boreButton!: Button;
  private boreArmedUntil = 0;
  private shop!: Phaser.GameObjects.Container;
  private upgradesView!: Phaser.GameObjects.Container;
  private digButton!: Button;
  private goalsButton!: Button;
  private goals!: GoalsPanel;
  private closeLockedUntil = 0;
  private shopRefresh: Array<() => void> = [];
  private toastY = 0;

  constructor() {
    super('UI');
  }

  create() {
    this.cameras.main.setZoom(RENDER_SCALE).setOrigin(0, 0);
    this.profile = this.registry.get(REG.profile) as Profile;
    this.registry.set(REG.shopOpen, false);
    this.shopRefresh = [];

    this.makeHud();

    const size = 150;
    const px = SAFE_MARGIN + size;
    const py = H - SAFE_MARGIN - size;
    this.dpad = new DPad(this, px, py, size, new Phaser.Geom.Rectangle(0, H * 0.5, W * 0.6, H * 0.5));
    this.registry.set(REG.stick, this.dpad.vector);

    this.shopButton = new Button(this, W - SAFE_MARGIN - 120, H - SAFE_MARGIN - 70, 230, 110, 'DEPOT', () =>
      this.openShop(),
    );
    // Underground only, while carrying one. Tap to arm, tap again to fire, so a stray tap can't waste it.
    this.boreButton = new Button(this, W - SAFE_MARGIN - 120, H - SAFE_MARGIN - 70, 230, 110, 'BORE', () => this.tapBore(), {
      fill: 0x8e44ad,
      fontSize: 34,
    });
    this.makeShop();

    const onToast = (msg: string, color?: string) => this.toast(msg, color);
    const onArrived = (moment?: BossMoment) => {
      this.openShop(true);
      const brandNew = this.profile.lifetimeMined === 0 && (!moment || moment.kind === 'returned');
      this.say(brandNew ? { kind: 'firstHello' } : (moment ?? { kind: 'hello' }));
      if (this.handOutMissions() && moment?.kind !== 'recalled') this.say({ kind: 'newMissions' });
    };
    const onProgress = (news: ProgressNews) => this.announce(news);
    this.game.events.on(EVENTS.progress, onProgress);
    this.game.events.on(EVENTS.toast, onToast);
    this.game.events.on(EVENTS.arrivedSurface, onArrived);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(EVENTS.toast, onToast);
      this.game.events.off(EVENTS.arrivedSurface, onArrived);
      this.game.events.off(EVENTS.progress, onProgress);
    });

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (this.shop.visible) this.closeShop();
      else if (this.registry.get(REG.atSurface)) this.openShop();
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.goals.visible) this.goals.hide();
      else this.closeShop();
    });
    this.input.keyboard?.on('keydown-B', () => {
      if (this.boreButton.visible) this.tapBore();
    });
  }

  private tapBore() {
    if (this.time.now < this.boreArmedUntil) {
      this.boreArmedUntil = 0;
      this.game.events.emit(EVENTS.fireBore);
    } else {
      this.boreArmedUntil = this.time.now + ESCAPE_BORE_ARM_MS;
      sfx.boreArm();
    }
  }

  update() {
    const p = this.profile;
    const stats = rigStats(p.upgrades);
    this.setBar(this.fuelBar, p.fuel / stats.maxFuel, p.fuel < stats.maxFuel * 0.2 ? 0xff4d4d : 0xffc400);
    this.setBar(this.hullBar, p.hull / stats.maxHull, p.hull < stats.maxHull * 0.3 ? 0xff4d4d : 0x52d273);
    this.cargoText.setText(`Cargo ${cargoWeight(p.cargo)}/${stats.cargoCapacity}`);
    this.depthText.setText(`${this.registry.get(REG.depth) ?? 0} m`);
    this.coinText.setText(`${Math.floor(p.hypeCoin)} HC`);
    this.shopButton.setVisible(!this.shop.visible && !!this.registry.get(REG.atSurface));
    const canBore = p.escapeBore && (this.registry.get(REG.depth) ?? 0) > 0 && !this.shop.visible && !this.registry.get(REG.boring);
    this.boreButton.setVisible(canBore);
    if (!canBore) this.boreArmedUntil = 0;
    this.boreButton.setText(this.time.now < this.boreArmedUntil ? 'FIRE!' : 'BORE');
  }

  // ---------- HUD ----------

  private makeHud() {
    const top = SAFE_MARGIN;
    this.add.rectangle(W / 2, top + 70, W - 40, 140, 0x000000, 0.5).setStrokeStyle(2, 0xffffff, 0.15);
    const label = (x: number, y: number, text: string) =>
      this.add.text(x, y, text, { fontFamily: FONT, fontStyle: 'bold', fontSize: '24px', color: '#ffe2c4' }).setOrigin(0, 0.5);

    label(40, top + 36, 'FUEL');
    this.fuelBar = this.makeBar(125, top + 36, 200);
    label(355, top + 36, 'HULL');
    this.hullBar = this.makeBar(440, top + 36, 240);

    const stat = (x: number) =>
      this.add.text(x, top + 100, '', { fontFamily: FONT, fontStyle: 'bold', fontSize: '30px', color: '#ffffff' }).setOrigin(0, 0.5);
    this.cargoText = stat(40);
    this.depthText = stat(290);
    this.coinText = stat(420);

    // Sound: tap to cycle all on → effects only → off. Remembered between visits.
    const labels: Record<SoundMode, string> = { all: '♪ ON', sfx: 'SFX', off: 'MUTE' };
    let mode = loadSettings(window.localStorage).sound;
    const soundButton: Button = new Button(this, W - 78, top + 100, 104, 60, labels[mode], () => {
      mode = nextSoundMode(mode);
      sfx.setMode(mode);
      saveSettings(window.localStorage, { sound: mode });
      soundButton.setText(labels[mode]);
    }, { fill: 0x3a2a24, fontSize: 22 });
  }

  private makeBar(x: number, y: number, width: number): Bar {
    this.add.rectangle(x, y, width, 28, 0x000000, 0.6).setOrigin(0, 0.5).setStrokeStyle(2, 0xffffff, 0.4);
    const fill = this.add.rectangle(x + 2, y, width - 4, 22, 0xffc400).setOrigin(0, 0.5);
    return { fill, width: width - 4 };
  }

  private setBar(bar: Bar, ratio: number, color: number) {
    bar.fill.setSize(Math.max(0, Math.min(1, ratio)) * bar.width, 22);
    bar.fill.setFillStyle(color);
  }

  // ---------- Toasts ----------

  private toast(message: string, color = '#ffffff') {
    const y = 330 + this.toastY * 52;
    this.toastY = (this.toastY + 1) % 4;
    const t = this.add
      .text(W / 2, y, message, {
        fontFamily: FONT, fontStyle: 'bold',
        fontSize: '32px',
        color,
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(50);
    this.tweens.add({
      targets: t,
      y: y - 60,
      alpha: 0,
      delay: 900,
      duration: 700,
      onComplete: () => t.destroy(),
    });
  }

  // ---------- Surface panel ----------

  private makeShop() {
    const items: Phaser.GameObjects.GameObject[] = [];
    const upItems: Phaser.GameObjects.GameObject[] = []; // the Upgrades page
    let into = items; // which page new parts go on
    const save = () => saveProfile(window.localStorage, this.profile);
    const after = (msg?: string) => {
      save();
      this.refreshShop();
      if (msg) this.toast(msg, '#ffe066');
    };

    items.push(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.7).setInteractive()); // blocks taps behind
    items.push(this.add.rectangle(W / 2, H / 2, W - 40, H - SAFE_MARGIN * 2, 0x2a130b, 0.97).setStrokeStyle(4, 0xff7a1a));

    const text = (x: number, y: number, size: number, color = '#ffe2c4', origin = 0.5) => {
      const t = this.add.text(x, y, '', { fontFamily: FONT, fontStyle: 'bold', fontSize: `${size}px`, color, align: 'center' });
      t.setOrigin(origin, 0.5);
      into.push(t);
      return t;
    };

    // The Boss runs the Depot, and has opinions.
    items.push(this.add.image(92, 128, 'boss-portrait').setScale(1 / RENDER_SCALE));
    const bubble = this.add.graphics();
    bubble.fillStyle(0xffe9cf, 1);
    bubble.fillRoundedRect(162, 60, W - 162 - 150, 128, 18);
    bubble.fillTriangle(164, 112, 164, 144, 146, 136);
    items.push(bubble);
    this.bossText = this.add.text(180, 124, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '23px',
      fontStyle: 'bold',
      color: '#2a130b',
      wordWrap: { width: W - 162 - 150 - 34 },
      lineSpacing: 2,
    }).setOrigin(0, 0.5);
    items.push(this.bossText);
    // Your CyberRig as it looks now; it changes as you buy Upgrades.
    const preview = this.add.image(W - 95, 112, ensureRigTexture(this, this.profile.upgrades)).setScale(1.5 / RENDER_SCALE);
    items.push(preview);
    const coins = text(W / 2, 216, 24, '#ffe066');
    const cargoLine = text(W / 2, 248, 20, '#ffd0a8');
    cargoLine.setWordWrapWidth(W - 100);

    const wide = (y: number, onClick: () => void, x = W / 2, width = W - 120, fontSize = 28, fill?: number) => {
      const b = new Button(this, x, y, width, 96, '', onClick, { fontSize, fill });
      into.push(b);
      return b;
    };
    const half = (W - 120 - 20) / 2;

    const sell = wide(330, () => {
      const earned = sellAll(this.profile);
      after(`Sold for ${earned} HypeCoin!`);
      this.say({ kind: 'sold', earned });
      sfx.sell();
      this.track(trackProgress(this.profile, { type: 'sell', value: earned }));
    });
    const fuel = wide(450, () => {
      const q = refuel(this.profile, rigStats(this.profile.upgrades));
      after(q.cost === 0 && q.amount > 0 ? 'The Boss spotted you some Fuel.' : undefined);
    }, 60 + half / 2, half, 24);
    const fix = wide(450, () => {
      repair(this.profile, rigStats(this.profile.upgrades));
      after();
    }, W - 60 - half / 2, half, 24);
    const pump = wide(570, () => {
      const cost = pumpFloods(this.profile);
      if (cost === null) return;
      this.game.events.emit(EVENTS.pumped);
      after(`Floods pumped out! -${cost} HC`);
      this.say({ kind: 'pumped', cost });
      sfx.pump();
    }, 60 + half / 2, half, 22, 0x2f6fa8);
    const brace = wide(570, () => {
      const cost = buyBrace(this.profile);
      if (cost === null) return;
      this.game.events.emit(EVENTS.braced);
      after(`Shaft braced to ${this.profile.bracedTo} m! -${cost} HC`);
      this.say({ kind: 'braced', to: this.profile.bracedTo });
      sfx.brace();
    }, W - 60 - half / 2, half, 22, 0x8a6514);

    const quakeLine = text(W / 2, 660, 22, '#ffd0a8');
    const upgradesButton = wide(780, () => upView.setVisible(true), W / 2, W - 120, 32, 0x2e8b57);
    upgradesButton.setText('UPGRADES');

    // ---- The Upgrades page: five Upgrades and the Escape Bore, with room to breathe ----
    into = upItems;
    upItems.push(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.01).setInteractive()); // blocks taps behind
    upItems.push(this.add.rectangle(W / 2, H / 2, W - 40, H - SAFE_MARGIN * 2, 0x2a130b, 1).setStrokeStyle(4, 0xff7a1a));
    text(W / 2, 110, 40, '#ffffff').setText('UPGRADES');
    const upCoins = text(W / 2, 165, 26, '#ffe066');
    const ROW_TOP = 270;
    const ROW_STEP = 135;
    const ROW_BUTTON_H = 100;
    const upgradeRows = UPGRADES.map((def, i) => {
      const y = ROW_TOP + i * ROW_STEP;
      const name = text(70, y - 16, 28, '#ffffff', 0);
      const detail = text(70, y + 20, 22, '#ffd0a8', 0);
      const buy = new Button(this, W - 190, y, 240, ROW_BUTTON_H, '', () => {
        if (buyUpgrade(this.profile, def.id)) {
          this.game.events.emit(EVENTS.upgraded);
          after(`${def.name} upgraded!`);
          this.say({ kind: 'upgraded', name: def.name });
          sfx.upgrade();
        }
      }, { fill: 0x2e8b57, fontSize: 28 });
      upItems.push(buy);
      return { def, name, detail, buy };
    });

    // The Escape Bore: a one-use item, not an Upgrade
    const boreY = ROW_TOP + UPGRADES.length * ROW_STEP;
    const boreName = text(70, boreY - 16, 28, '#e0b3ff', 0);
    const boreDetail = text(70, boreY + 20, 22, '#ffd0a8', 0);
    const boreBuy = new Button(this, W - 190, boreY, 240, ROW_BUTTON_H, '', () => {
      if (buyEscapeBore(this.profile)) {
        after('Escape Bore loaded!');
        this.say({ kind: 'boreBought' });
        sfx.upgrade();
      }
    }, { fill: 0x8e44ad, fontSize: 28 });
    upItems.push(boreBuy);
    upItems.push(new Button(this, W / 2, H - SAFE_MARGIN - 80, W - 120, 110, 'BACK', () => upView.setVisible(false), { fill: 0x6b5a50, fontSize: 36 }));
    const upView = this.add.container(0, 0, upItems).setDepth(101).setVisible(false);
    this.upgradesView = upView;
    into = items;

    // GOALS (Missions and Milestones) beside DIG!
    this.goalsButton = new Button(this, 60 + 105, H - SAFE_MARGIN - 80, 210, 110, 'GOALS', () => this.goals.show(), {
      fill: 0x8e44ad,
      fontSize: 30,
    });
    items.push(this.goalsButton);
    const dig = new Button(this, 290 + (W - 60 - 290) / 2, H - SAFE_MARGIN - 80, W - 60 - 290, 110, 'DIG!', () => this.closeShop(), {
      fontSize: 44,
    });
    items.push(dig);
    this.digButton = dig;

    this.shop = this.add.container(0, 0, items).setDepth(100).setVisible(false);

    this.goals = new GoalsPanel(this, () => this.profile, (reward) => {
      sfx.sell();
      this.toast(`Mission reward +${reward} HC`, '#ffe066');
      this.say({ kind: 'missionClaimed', reward });
      save();
      this.refreshShop();
    });

    this.shopRefresh = [
      () => {
        const p = this.profile;
        const ready = claimableCount(p);
        this.goalsButton.setText(ready > 0 ? `GOALS
${ready} ready!` : 'GOALS');
        const stats = rigStats(p.upgrades);
        preview.setTexture(ensureRigTexture(this, p.upgrades));
        upCoins.setText(`${Math.floor(p.hypeCoin)} HC to spend`);
        coins.setText(`${Math.floor(p.hypeCoin)} HC  ·  Deepest ${p.deepest} m  ·  Mined ${Math.floor(p.lifetimeMined)} HC`);
        cargoLine.setText(this.describeCargo());

        const value = cargoValue(p.cargo);
        sell.setText(value > 0 ? `SELL ${cargoCount(p.cargo)} GEMS  +${value} HC` : 'NO GEMS TO SELL').setEnabled(value > 0);

        const fq = refuelQuote(p, stats);
        const fuelFull = p.fuel >= stats.maxFuel - 0.5;
        fuel
          .setText(fuelFull ? 'FUEL FULL' : fq.amount === 0 ? 'REFUEL\n(need HC)' : fq.cost === 0 ? `FREE FUEL\n+${fq.amount}` : `REFUEL +${fq.amount}\n${fq.cost} HC`)
          .setEnabled(!fuelFull && fq.amount > 0);

        const rq = repairQuote(p, stats);
        const hullFull = p.hull >= stats.maxHull - 0.5;
        fix
          .setText(hullFull ? 'HULL OK' : rq.amount === 0 ? 'REPAIR\n(need HC)' : `REPAIR +${rq.amount}\n${rq.cost} HC`)
          .setEnabled(!hullFull && rq.amount > 0);

        const pq = pumpQuote(p);
        pump
          .setText(pq === 0 ? 'NO FLOODS\nTO PUMP' : `PUMP ${p.water.length} FLOOD\nTILES  ${pq} HC`)
          .setEnabled(pq > 0 && p.hypeCoin >= pq);

        const bq = bracePrice(p);
        brace
          .setText(bq === null
            ? (p.bracedTo > 0 ? `BRACED TO ${p.bracedTo} m\n(dig deeper)` : 'BRACE SHAFT\n(dig first)')
            : `BRACE TO ${p.bracedTo + BRACE_STEP} m\n${bq} HC`)
          .setEnabled(bq !== null && p.hypeCoin >= bq);
        quakeLine
          .setText(p.quakeIn <= 1 ? 'Earthquake after next Run!' : `Earthquake in ${p.quakeIn} Runs`)
          .setColor(p.quakeIn <= QUAKE_WARN_RUNS ? '#ffb347' : '#ffd0a8');

        for (const row of upgradeRows) {
          const level = p.upgrades[row.def.id];
          const price = upgradePrice(row.def.id, level);
          const now = this.formatStat(row.def.id, row.def.levels[level]);
          row.name.setText(`${row.def.name}  Lv ${level + 1}/${row.def.levels.length}`);
          row.detail.setText(price === null ? `${now} (max)` : `${now} → ${this.formatStat(row.def.id, row.def.levels[level + 1])}`);
          row.buy.setText(price === null ? 'MAX' : `${price} HC`).setEnabled(price !== null && p.hypeCoin >= price);
        }

        const open = escapeBoreUnlocked(p);
        boreName.setText(p.escapeBore ? 'Escape Bore  (carrying 1)' : 'Escape Bore');
        boreDetail.setText(open ? (ESCAPE_BORE_RISE >= MAX_DEPTH ? 'Bores you home, Gems and all' : `Up ${ESCAPE_BORE_RISE} m with your Gems`) : `Reach ${ESCAPE_BORE_UNLOCK_DEPTH} m to unlock`);
        boreBuy
          .setText(p.escapeBore ? 'LOADED' : open ? `${ESCAPE_BORE_PRICE} HC` : 'LOCKED')
          .setEnabled(open && !p.escapeBore && p.hypeCoin >= ESCAPE_BORE_PRICE);
      },
    ];
  }

  private formatStat(id: UpgradeId, value: number) {
    return id === 'drill' ? `${value}x speed` : id === 'jets' ? `${(value / TILE_SIZE).toFixed(1)} m/s` : id === 'fuel' ? `${value} Fuel` : id === 'cargo' ? `${value} cargo` : `${value} Hull`;
  }

  private describeCargo() {
    const entries = Object.entries(this.profile.cargo).filter(([, n]) => (n ?? 0) > 0);
    if (entries.length === 0) return 'Cargo hold empty';
    return entries.map(([id, n]) => `${n} ${gemDef(id as GemId).name}`).join(' · ');
  }

  /** New day or week? Put the Boss's new Missions on the board. Returns true if there were new ones. */
  private handOutMissions() {
    const fresh = refreshMissions(this.profile, new Date());
    if (fresh) saveProfile(window.localStorage, this.profile);
    this.refreshShop();
    return fresh;
  }

  /** Progress from the Depot itself (selling): announce it and save. */
  private track(news: ProgressNews) {
    if (hasNews(news)) this.announce(news);
    this.refreshShop();
  }

  /** Celebrate Milestones and finished Missions, wherever the Astronaut is. */
  private announce(news: ProgressNews) {
    for (const m of news.milestones) {
      this.toast(`Milestone: ${m.name}! +${m.reward} HC`, '#e0b3ff');
      if (m.unlocks) this.toast(`${m.unlocks} unlocked at the Depot!`, '#ffe066');
      sfx.upgrade();
    }
    for (const m of news.missions) {
      this.toast(`Mission done: ${missionText(m)}`, '#8fe39a');
      sfx.gem(5);
    }
    if (news.missions.length) this.toast('Claim it in GOALS at the Depot', '#ffe2c4');
    if (this.shop.visible) this.refreshShop();
    if (this.goals.visible) this.goals.refresh();
  }

  private refreshShop() {
    for (const fn of this.shopRefresh) fn();
  }

  /** `landed`: opened by itself on arrival, so closing waits DEPOT_CLOSE_LOCK_MS in case a thumb is still on the D-pad. */
  private say(moment: BossMoment) {
    this.bossText.setText(bossLine(moment, Math.random()));
    sfx.bossTalk();
  }

  private openShop(landed = false) {
    if (this.shop.visible) return;
    this.refreshShop();
    if (!landed) {
      this.say(this.profile.lifetimeMined === 0 ? { kind: 'firstHello' } : { kind: 'hello' });
      if (this.handOutMissions()) this.say({ kind: 'newMissions' });
    }
    if (landed) {
      this.closeLockedUntil = this.time.now + DEPOT_CLOSE_LOCK_MS;
      this.digButton.setEnabled(false);
      this.time.delayedCall(DEPOT_CLOSE_LOCK_MS, () => this.digButton.setEnabled(true));
    }
    this.shop.setVisible(true);
    this.dpad.setVisible(false);
    this.dpad.enabled = false;
    this.registry.set(REG.shopOpen, true);
  }

  private closeShop() {
    if (!this.shop.visible || this.time.now < this.closeLockedUntil) return;
    this.goals.hide();
    this.upgradesView.setVisible(false);
    this.shop.setVisible(false);
    this.dpad.setVisible(true);
    this.dpad.enabled = true;
    this.registry.set(REG.shopOpen, false);
  }
}
