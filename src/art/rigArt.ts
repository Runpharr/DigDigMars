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
  const bit = BIT[u.drill];
  const hull = HULL[u.hull];
  ctx.clearRect(0, 0, S, S);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Body box (the physics body's top area): x 10..54, y 16..42. Facing right (the sprite flips).
  const bx = 10;
  const by = 16;
  const bw = 44;
  const bh = 26;
  const OUT = 'rgba(15,16,20,0.9)';

  /** A horizontal metal gradient: dark edges, a bright band, for round things seen side-on. */
  const roundShade = (x0: number, x1: number, base: string) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, shade(base, -0.45));
    g.addColorStop(0.35, shade(base, 0.35));
    g.addColorStop(0.55, base);
    g.addColorStop(1, shade(base, -0.5));
    return g;
  };
  /** A vertical gradient: lit from above. */
  const topLit = (y0: number, y1: number, base: string) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, shade(base, 0.4));
    g.addColorStop(0.45, base);
    g.addColorStop(1, shade(base, -0.45));
    return g;
  };

  // ---- Cargo hopper on top: grows with Cargo Hold level ----
  const hopperH = 4 + u.cargo * 2;
  const hopperW = 22 + u.cargo * 4;
  const hl = S / 2 - hopperW / 2;
  ctx.fillStyle = topLit(by - hopperH, by + 2, '#7b848f');
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hl, by + 2);
  ctx.lineTo(hl + 3, by - hopperH);
  ctx.lineTo(hl + hopperW - 3, by - hopperH);
  ctx.lineTo(hl + hopperW, by + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= u.cargo; i++) {
    const y = by - (hopperH * i) / (u.cargo + 1);
    ctx.beginPath();
    ctx.moveTo(hl + 4, y);
    ctx.lineTo(hl + hopperW - 4, y);
    ctx.stroke();
  }
  if (u.cargo >= 1) {
    ctx.fillStyle = '#ffc400';
    ctx.fillRect(hl + 3, by - hopperH - 1, hopperW - 6, 2.5);
  }
  const glints = ['#ff8a5c', '#4fc3ff', '#c2185b', '#eafcff'];
  for (let i = 0; i < u.cargo - 1; i++) {
    ctx.fillStyle = glints[i % glints.length];
    const gx = hl + 6 + i * ((hopperW - 12) / Math.max(1, u.cargo - 2));
    ctx.beginPath();
    ctx.moveTo(gx, by - hopperH - 5);
    ctx.lineTo(gx + 3, by - hopperH - 1);
    ctx.lineTo(gx - 3, by - hopperH - 1);
    ctx.closePath();
    ctx.fill();
  }

  // ---- Fuel tanks on the sides: more and bigger with Fuel Tank level ----
  const tank = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = roundShade(x, x + w, '#d6332a');
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, w / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c9ccd1';
    ctx.fillRect(x + 1, y + h * 0.3, w - 2, 1.5); // strap
    ctx.fillRect(x + 1, y + h * 0.7, w - 2, 1.5);
  };
  if (u.fuel >= 1) {
    const big = u.fuel >= 2;
    const w = big ? 9 : 7;
    const h = big ? 22 : 16;
    tank(bx - w + 2, by + 4, w, h);
    tank(bx + bw - 2, by + 4, w, h);
    if (u.fuel >= 3) {
      const w2 = u.fuel >= 4 ? 9 : 8;
      const h2 = u.fuel >= 4 ? 18 : 14;
      tank(bx - 1, by + bh, w2, h2);
      tank(bx + bw - w2 + 1, by + bh, w2, h2);
    }
    if (u.fuel >= 4) {
      ctx.save();
      ctx.shadowColor = '#ffb43c';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(bx - w + 4.5, by + 9, 2.5, 7);
      ctx.fillRect(bx + bw + 1.5, by + 9, 2.5, 7);
      ctx.restore();
    }
  }

  // ---- Jet pods on the upper corners: bigger, striped, then glowing with Jets level ----
  if (u.jets >= 1) {
    const pw = u.jets >= 2 ? 8 : 6;
    const ph = u.jets >= 2 ? 14 : 10;
    const top = by - ph;
    for (const x of [bx - pw - 1, bx + bw + 1]) {
      ctx.fillStyle = roundShade(x, x + pw, '#a3acb6');
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, top, pw, ph, [pw / 2, pw / 2, 1, 1]);
      ctx.fill();
      ctx.stroke();
      if (u.jets >= 3) {
        ctx.fillStyle = '#ff7a1a';
        ctx.fillRect(x + 1, top + ph * 0.35, pw - 2, 2.5);
      }
      ctx.save();
      if (u.jets >= 4) {
        ctx.shadowColor = '#39c6ff';
        ctx.shadowBlur = 8;
      }
      ctx.fillStyle = u.jets >= 4 ? '#39c6ff' : '#30353b';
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
  const bitTop = by + bh;
  const bitLen = S - bitTop; // reaches the bottom edge, where the rig rests
  const bitHalf = 11 + u.drill * 1.5;
  ctx.save();
  if (bit.glow) {
    ctx.shadowColor = bit.glow;
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = roundShade(S / 2 - bitHalf, S / 2 + bitHalf, bit.fill);
  ctx.beginPath();
  ctx.moveTo(S / 2 - bitHalf, bitTop);
  ctx.lineTo(S / 2 + bitHalf, bitTop);
  ctx.lineTo(S / 2 + 1, S - 1);
  ctx.lineTo(S / 2 - 1, S - 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // spiral flutes: slanted, alternately dark and lit
  ctx.save();
  ctx.clip();
  const grooves = 3 + u.drill;
  for (let i = 0; i < grooves; i++) {
    const t = (i + 0.5) / grooves;
    const y = bitTop + bitLen * t;
    const half = bitHalf * (1 - t) + 2;
    ctx.strokeStyle = bit.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(S / 2 - half, y - 3);
    ctx.lineTo(S / 2 + half, y + 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(S / 2 - half, y - 1.5);
    ctx.lineTo(S / 2 + half, y + 3.5);
    ctx.stroke();
  }
  ctx.restore();
  // the collar where the bit meets the body
  ctx.fillStyle = topLit(bitTop - 3, bitTop + 4, '#5d656e');
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(S / 2 - bitHalf - 2, bitTop - 3, bitHalf * 2 + 4, 6, 2);
  ctx.fill();
  ctx.stroke();

  // ---- Body: metal-shaded, with plating by Hull level ----
  ctx.fillStyle = topLit(by, by + bh, hull.body);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = u.hull >= 2 ? 2.5 : 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 9);
  ctx.fill();
  ctx.stroke();
  // a bright rim along the top edge
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(bx + 8, by + 2.2);
  ctx.lineTo(bx + bw - 8, by + 2.2);
  ctx.stroke();
  if (hull.plates) {
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx + 12, by + 3);
    ctx.lineTo(bx + 12, by + bh - 3);
    ctx.moveTo(bx + bw - 12, by + 3);
    ctx.lineTo(bx + bw - 12, by + bh - 3);
    ctx.stroke();
  }
  if (hull.rivets) {
    for (const [x, y] of [[bx + 5, by + 6], [bx + bw - 5, by + 6], [bx + 5, by + bh - 6], [bx + bw - 5, by + bh - 6]]) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(x - 0.9, y - 1.2, 1, 1);
    }
  }
  // trim stripe, with a darker underside
  ctx.fillStyle = hull.trim;
  ctx.fillRect(bx + 2, by + bh - 9, bw - 4, 3.5);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(bx + 2, by + bh - 5.5, bw - 4, 1);
  // vents on the back
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 3; i++) ctx.fillRect(bx + 4, by + 9 + i * 3, 5, 1.2);

  // headlight on the front, with a soft beam glow
  const lx = bx + bw - 3;
  const ly = by + 12;
  const beam = ctx.createRadialGradient(lx + 2, ly, 0, lx + 2, ly, 9);
  beam.addColorStop(0, 'rgba(255,245,200,0.9)');
  beam.addColorStop(1, 'rgba(255,245,200,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(lx - 7, ly - 9, 18, 18);
  ctx.fillStyle = '#fff6cf';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(lx, ly, 2.2, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // ---- Cockpit: a glass dome with the Astronaut's helmet inside ----
  const cx = S / 2 + 2;
  const cy = by + 11;
  const glass = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 9);
  glass.addColorStop(0, '#bff0ff');
  glass.addColorStop(0.5, '#39b4e6');
  glass.addColorStop(1, '#0d4a6b');
  ctx.fillStyle = glass;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // helmet and visor, looking ahead
  ctx.fillStyle = 'rgba(245,245,240,0.9)';
  ctx.beginPath();
  ctx.arc(cx - 0.5, cy + 1.5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.ellipse(cx + 1.6, cy + 1, 2.2, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // glass reflection
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  // cockpit ring in the trim colour
  ctx.strokeStyle = hull.trim;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 9.2, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

/** Lighten (amount > 0) or darken (amount < 0) a #rrggbb colour. */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
