import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SAFE_MARGIN } from '../config';
import { milestoneReached, MILESTONES } from '../systems/milestones';
import { claimMission, hoursUntilNewDay, missionDone, missionText, type Mission } from '../systems/missions';
import type { Profile } from '../systems/profile';
import { Button } from './Button';

const W = GAME_WIDTH;
const H = GAME_HEIGHT;
import { UI_FONT as FONT } from '../config';
const BAR_W = 380;

interface MissionRow {
  text: Phaser.GameObjects.Text;
  barFill: Phaser.GameObjects.Rectangle;
  count: Phaser.GameObjects.Text;
  button: Button;
  mission: Mission | null;
}

/** The Goals screen, opened from the Depot: the Boss's Missions (claim rewards here) and Milestones. */
export class GoalsPanel {
  readonly container: Phaser.GameObjects.Container;
  private daily: MissionRow[] = [];
  private weekly: MissionRow[] = [];
  private dailyHeader: Phaser.GameObjects.Text;
  private milestoneHeader: Phaser.GameObjects.Text;
  private milestoneRows: Phaser.GameObjects.Text[] = [];

  constructor(
    scene: Phaser.Scene,
    private profile: () => Profile,
    private onClaim: (reward: number) => void,
  ) {
    const items: Phaser.GameObjects.GameObject[] = [];
    items.push(scene.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.75).setInteractive()); // blocks taps behind
    items.push(scene.add.rectangle(W / 2, H / 2, W - 40, H - SAFE_MARGIN * 2, 0x1f1030, 0.98).setStrokeStyle(4, 0xb06bff));

    const text = (x: number, y: number, size: number, color: string, originX = 0) => {
      const t = scene.add.text(x, y, '', { fontFamily: FONT, fontStyle: 'bold', fontSize: `${size}px`, color }).setOrigin(originX, 0.5);
      items.push(t);
      return t;
    };

    text(W / 2, 98, 40, '#ffe2c4', 0.5).setText("BOSS'S MISSIONS");
    this.dailyHeader = text(W / 2, 145, 22, '#c9a7ff', 0.5);

    const row = (y: number): MissionRow => {
      const t = text(60, y - 22, 25, '#ffffff');
      items.push(scene.add.rectangle(60, y + 16, BAR_W, 20, 0x000000, 0.6).setOrigin(0, 0.5).setStrokeStyle(2, 0xffffff, 0.3));
      const barFill = scene.add.rectangle(62, y + 16, BAR_W - 4, 14, 0xb06bff).setOrigin(0, 0.5);
      items.push(barFill);
      const count = text(60 + BAR_W / 2, y + 16, 16, '#ffffff', 0.5);
      const r: MissionRow = { text: t, barFill, count, button: null as unknown as Button, mission: null };
      r.button = new Button(scene, W - 145, y, 200, 84, '', () => {
        if (!r.mission) return;
        const paid = claimMission(this.profile(), r.mission.id);
        if (paid > 0) {
          this.onClaim(paid);
          this.refresh();
        }
      }, { fill: 0x2e8b57, fontSize: 24 });
      items.push(r.button);
      return r;
    };

    for (let i = 0; i < 3; i++) this.daily.push(row(215 + i * 96));
    text(W / 2, 498, 22, '#c9a7ff', 0.5).setText('WEEKLY · new every Monday');
    this.weekly.push(row(560));

    this.milestoneHeader = text(W / 2, 648, 30, '#ffe2c4', 0.5);
    MILESTONES.forEach((_, i) => {
      const t = scene.add.text(60, 690 + i * 28, '', { fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '19px', color: '#ffffff' });
      items.push(t.setOrigin(0, 0.5));
      this.milestoneRows.push(t);
    });

    items.push(new Button(scene, W / 2, H - SAFE_MARGIN - 56, W - 120, 88, 'BACK', () => this.hide(), { fontSize: 36 }));

    this.container = scene.add.container(0, 0, items).setDepth(110).setVisible(false);
  }

  get visible() {
    return this.container.visible;
  }

  show() {
    this.refresh();
    this.container.setVisible(true);
  }

  hide() {
    this.container.setVisible(false);
  }

  refresh() {
    const p = this.profile();
    this.dailyHeader.setText(`DAILY · new ones in ${hoursUntilNewDay(new Date())}h`);
    const fill = (rows: MissionRow[], missions: Mission[]) => {
      rows.forEach((r, i) => {
        const m = missions[i] ?? null;
        r.mission = m;
        r.text.setVisible(!!m);
        r.count.setVisible(!!m);
        r.barFill.setVisible(!!m);
        r.button.setVisible(!!m);
        if (!m) return;
        const shown = Math.min(Math.floor(m.progress), m.target);
        r.text.setText(missionText(m)).setColor(m.claimed ? '#8fd18f' : '#ffffff');
        r.barFill.setSize(Math.max(0.001, shown / m.target) * (BAR_W - 4), 14).setFillStyle(missionDone(m) ? 0x52d273 : 0xb06bff);
        r.count.setText(`${shown} / ${m.target}`);
        r.button
          .setText(m.claimed ? 'DONE ✓' : missionDone(m) ? `CLAIM\n+${m.reward} HC` : `+${m.reward} HC`)
          .setEnabled(missionDone(m) && !m.claimed);
      });
    };
    fill(this.daily, p.missions.daily);
    fill(this.weekly, p.missions.weekly);

    this.milestoneHeader.setText(`MILESTONES  ${p.milestones.length} / ${MILESTONES.length}`);
    MILESTONES.forEach((m, i) => {
      const reached = p.milestones.includes(m.id) || milestoneReached(p, m);
      const [current, target] = m.progress(p);
      const extra = m.unlocks ? ` (unlocks ${m.unlocks})` : '';
      const progress = reached || target === 1 ? '' : `  (${Math.floor(Math.min(current, target)).toLocaleString('en-US')}/${target.toLocaleString('en-US')})`;
      this.milestoneRows[i]
        .setText(`${reached ? '✓' : '○'} ${m.name}: ${m.goal}${extra}  +${m.reward}${progress}`)
        .setColor(reached ? '#8fd18f' : '#d8c8e8');
    });
  }
}
