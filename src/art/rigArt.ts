// Draws the CyberRig so it visibly changes with each Upgrade. No Phaser; plain Canvas 2D.
// The texture is RIG_TEX square; the physics body is the lower-middle RIG_SIZE square of it.
import type { Upgrades } from '../systems/profile';

export const RIG_TEX = 64;

/** Drill bit colours by Drill Speed level: steel, bronze, gold, diamond, plasma. */
const BIT = [
  { fill: '#9aa3ad', dark: '#5b636b', glow: null },
  { fill: '#c98a3a', dark: '#7a4f1c', glow: null },
  { fill: '#ffd23f', dark: '#a07a10', glow: null },
  { fill: '#7ff3ff', dark: '#1f8fa8', glow: '#7ff3ff' },
  { fill: '#ff5ce1', dark: '#8a1c7a', glow: '#ff5ce1' },
];

/** Hull plating by Hull level: white, riveted grey, orange armour, titanium, black and gold. */
const HULL = [
  { body: '#f2f2ee', trim: '#ff7a1a', line: '#2b2b2b', rivets: false, plates: false },
  { body: '#d4d8dc', trim: '#ff7a1a', line: '#2b2b2b', rivets: true, plates: false },
  { body: '#ff9b3d', trim: '#fff1d6', line: '#3a1c08', rivets: true, plates: true },
  { body: '#7d8894', trim: '#39c6ff', line: '#1b1f24', rivets: true, plates: true },
  { body: '#26262b', trim: '#ffd23f', line: '#000000', rivets: true, plates: true },
];

/** Upgrades run to 50 levels; the art has 5 looks (0-4). The first buy shows a change, then every 12 levels. */
const tier = (level: number) => (level <= 0 ? 0 : Math.min(4, 1 + Math.floor((level - 1) / 12)));
const looks = (u: Upgrades): Upgrades => ({
  drill: tier(u.drill), fuel: tier(u.fuel), cargo: tier(u.cargo), hull: tier(u.hull), jets: tier(u.jets),
});

/** A stable texture key for a set of Upgrade levels (one per look, not per level). */
export function rigTextureKey(levels: Upgrades): string {
  const u = looks(levels);
  return `rig-${u.drill}${u.fuel}${u.cargo}${u.hull}${u.jets}`;
}

export function drawRig(ctx: CanvasRenderingContext2D, levels: Upgrades) {
  const u = looks(levels);
  const S = RIG_TEX;
  const bit = BIT[Math.min(u.drill, BIT.length - 1)];
  const hull = HULL[Math.min(u.hull, HULL.length - 1)];
  ctx.clearRect(0, 0, S, S);
  ctx.lineJoin = 'round';

  // Body box (also the physics body's top area): x 10..54, y 14..42
  const bx = 10;
  const by = 16;
  const bw = 44;
  const bh = 26;

  // ---- Cargo hopper on top: grows with Cargo Hold level ----
  const hopperH = 3 + u.cargo * 2;
  const hopperW = 22 + u.cargo * 4;
  ctx.fillStyle = '#6b737d';
  ctx.strokeStyle = hull.line;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(S / 2 - hopperW / 2, by + 2);
  ctx.lineTo(S / 2 - hopperW / 2 + 3, by - hopperH);
  ctx.lineTo(S / 2 + hopperW / 2 - 3, by - hopperH);
  ctx.lineTo(S / 2 + hopperW / 2, by + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= u.cargo; i++) {
    const y = by - (hopperH * i) / (u.cargo + 1);
    ctx.beginPath();
    ctx.moveTo(S / 2 - hopperW / 2 + 4, y);
    ctx.lineTo(S / 2 + hopperW / 2 - 4, y);
    ctx.stroke();
  }
  // a yellow rim, plus Gem-coloured glints poking out of bigger holds
  if (u.cargo >= 1) {
    ctx.fillStyle = '#ffc400';
    ctx.fillRect(S / 2 - hopperW / 2 + 3, by - hopperH - 1, hopperW - 6, 3);
  }
  const glints = ['#ff8a5c', '#4fc3ff', '#c2185b', '#eafcff'];
  for (let i = 0; i < u.cargo - 1; i++) {
    ctx.fillStyle = glints[i % glints.length];
    const gx = S / 2 - hopperW / 2 + 6 + i * ((hopperW - 12) / Math.max(1, u.cargo - 2));
    ctx.beginPath();
    ctx.moveTo(gx, by - hopperH - 5);
    ctx.lineTo(gx + 3, by - hopperH - 1);
    ctx.lineTo(gx - 3, by - hopperH - 1);
    ctx.closePath();
    ctx.fill();
  }

  // ---- Fuel tanks on the sides: more and bigger with Fuel Tank level ----
  const tank = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#d6332a';
    ctx.strokeStyle = '#4a0f0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, w / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + w * 0.25, y + 3, w * 0.2, h - 6);
    ctx.fillStyle = '#c9ccd1';
    ctx.fillRect(x + 1, y - 2, w - 2, 3);
  };
  if (u.fuel >= 1) {
    const big = u.fuel >= 2;
    const w = big ? 9 : 7;
    const h = big ? 22 : 16;
    tank(bx - w + 2, by + 4, w, h);
    tank(bx + bw - 2, by + 4, w, h);
    if (u.fuel >= 3) {
      // a second pair of tanks hangs below the first, beside the drill
      const w2 = u.fuel >= 4 ? 9 : 8;
      const h2 = u.fuel >= 4 ? 18 : 14;
      tank(bx - 1, by + bh, w2, h2);
      tank(bx + bw - w2 + 1, by + bh, w2, h2);
    }
    if (u.fuel >= 4) {
      // glowing gauges: a full, top-tier tank set
      ctx.save();
      ctx.shadowColor = '#ffb43c';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(bx - w + 4, by + 8, 3, 8);
      ctx.fillRect(bx + bw + 1, by + 8, 3, 8);
      ctx.restore();
    }
  }

  // ---- Jet pods on the upper corners: bigger, striped, then glowing with Jets level ----
  if (u.jets >= 1) {
    const pw = u.jets >= 2 ? 8 : 6;
    const ph = u.jets >= 2 ? 14 : 10;
    const top = by - ph; // the nozzle ends just above the side tanks
    for (const x of [bx - pw - 1, bx + bw + 1]) {
      ctx.fillStyle = '#9aa3ad';
      ctx.strokeStyle = hull.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, top, pw, ph, [pw / 2, pw / 2, 1, 1]);
      ctx.fill();
      ctx.stroke();
      if (u.jets >= 3) {
        ctx.fillStyle = '#ff7a1a';
        ctx.fillRect(x + 1, top + ph * 0.35, pw - 2, 3);
      }
      // the nozzle, flaring out at the bottom
      ctx.save();
      if (u.jets >= 4) {
        ctx.shadowColor = '#39c6ff';
        ctx.shadowBlur = 8;
      }
      ctx.fillStyle = u.jets >= 4 ? '#39c6ff' : '#3a3f45';
      ctx.beginPath();
      ctx.moveTo(x + 1, top + ph);
      ctx.lineTo(x + pw - 1, top + ph);
      ctx.lineTo(x + pw + 1, top + ph + 4);
      ctx.lineTo(x - 1, top + ph + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // ---- Drill bit: longer, more grooves and a new colour with Drill Speed level ----
  const bitTop = by + bh - 2;
  const bitLen = S - bitTop; // reaches the bottom edge, where the body rests
  const bitHalf = 11 + u.drill * 1.5;
  ctx.save();
  if (bit.glow) {
    ctx.shadowColor = bit.glow;
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = bit.fill;
  ctx.beginPath();
  ctx.moveTo(S / 2 - bitHalf, bitTop);
  ctx.lineTo(S / 2 + bitHalf, bitTop);
  ctx.lineTo(S / 2, bitTop + bitLen);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = bit.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  const grooves = 2 + u.drill;
  for (let i = 1; i <= grooves; i++) {
    const t = i / (grooves + 1);
    const y = bitTop + bitLen * t;
    const half = bitHalf * (1 - t);
    ctx.beginPath();
    ctx.moveTo(S / 2 - half, y - 2);
    ctx.lineTo(S / 2 + half, y + 2);
    ctx.stroke();
  }

  // ---- Body, with plating by Hull level ----
  ctx.fillStyle = hull.body;
  ctx.strokeStyle = hull.line;
  ctx.lineWidth = u.hull >= 2 ? 3.5 : 3;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 9);
  ctx.fill();
  ctx.stroke();
  if (hull.plates) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx + 12, by + 2);
    ctx.lineTo(bx + 12, by + bh - 2);
    ctx.moveTo(bx + bw - 12, by + 2);
    ctx.lineTo(bx + bw - 12, by + bh - 2);
    ctx.stroke();
  }
  if (hull.rivets) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    for (const [x, y] of [[bx + 5, by + 5], [bx + bw - 5, by + 5], [bx + 5, by + bh - 5], [bx + bw - 5, by + bh - 5]]) {
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // trim stripe
  ctx.fillStyle = hull.trim;
  ctx.fillRect(bx + 2, by + bh - 9, bw - 4, 4);
  // cockpit
  ctx.fillStyle = '#39c6ff';
  ctx.strokeStyle = hull.line;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(S / 2, by + 10, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(S / 2 - 2.5, by + 7.5, 2, 0, Math.PI * 2);
  ctx.fill();
}
