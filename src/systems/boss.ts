// What the Boss says. He's a never-named billionaire who loves hype; no real names or companies.
// Pure logic: no Phaser.

export const BOSS_LINE_MAX = 90; // characters; fits three lines in the Depot panel's speech bubble

export type BossMoment =
  | { kind: 'firstHello' } // the very first visit to the Depot
  | { kind: 'hello' } // the Depot opened with nothing new to react to
  | { kind: 'returned'; haul: number; record: number | null } // back from a Run; record = new deepest m
  | { kind: 'recalled'; charged: number } // after an Emergency Recall
  | { kind: 'bored'; haul: number } // an Escape Bore brought the CyberRig home
  | { kind: 'sold'; earned: number }
  | { kind: 'upgraded'; name: string }
  | { kind: 'boreBought' }
  | { kind: 'newMissions' } // a new day's (or week's) Missions are on the board
  | { kind: 'missionClaimed'; reward: number }
  | { kind: 'pumped'; cost: number } // the Depot pumped the Floods out
  | { kind: 'quake'; filled: number } // an Earthquake just hit; filled = tiles turned to Rubble
  | { kind: 'quakeSoon'; runs: number } // an Earthquake comes after this many more Runs
  | { kind: 'braced'; to: number }; // Shaft Supports now reach this many m

const pick = (lines: string[], roll: number) => lines[Math.min(lines.length - 1, Math.floor(roll * lines.length))];

/** The Boss's line for a moment. `roll` in [0, 1) picks between variants. */
export function bossLine(m: BossMoment, roll: number): string {
  switch (m.kind) {
    case 'firstHello':
      return 'Welcome to Mars, contractor! Dig up Gems, fly them back, sell them to me. Easy.';
    case 'hello':
      return pick([
        "Mars needs Gems. And I need Mars to need Gems. Dig!",
        'Every Gem you dig makes my stock go up. No pressure.',
        "I'm not your boss. I'm your visionary. Now dig.",
      ], roll);
    case 'returned':
      if (m.record !== null) {
        return pick([
          `${m.record} m deep! A new record. I'll be taking the credit.`,
          `${m.record} m! I'm naming that hole after myself.`,
        ], roll);
      }
      if (m.haul <= 0) {
        return pick([
          'Back with an empty hold? Bold. Very disruptive.',
          "Nothing? I'll call it a test flight. For the investors.",
        ], roll);
      }
      return pick([
        `Ooh, shiny! ${m.haul} HC of Gems. Sell before I change the price.`,
        `${m.haul} HC of Gems? Not bad. I'd have done it faster, obviously.`,
        `A ${m.haul} HC haul! Somewhere, a yacht just got a bigger yacht.`,
      ], roll);
    case 'recalled':
      if (m.charged <= 0) return "I rescued you for free. Don't tell the shareholders.";
      return pick([
        `I saved you. You're welcome. That'll be ${m.charged} HC.`,
        `Rescue complete! The Gems? Gone. The fee? ${m.charged} HC. Business!`,
      ], roll);
    case 'bored':
      return m.haul > 0
        ? `My Escape Bore got you and ${m.haul} HC of Gems out. Patent pending.`
        : 'My Escape Bore works! Patent pending.';
    case 'sold':
      return pick([
        `+${m.earned} HC! Money printer goes brrr.`,
        `Pleasure doing business. ${m.earned} HC of pleasure. Mostly mine.`,
      ], roll);
    case 'upgraded':
      return `${m.name} upgraded! Go deeper. Deeper means more hype.`;
    case 'boreBought':
      return 'One Escape Bore. Tap BORE twice underground. Results not guaranteed.';
    case 'newMissions':
      return pick([
        'Fresh jobs on the board! Check GOALS. Synergy!',
        'New Missions are up in GOALS. Do them and I pay. Allegedly.',
      ], roll);
    case 'pumped':
      return pick([
        `Pumped dry for ${m.cost} HC. Water on Mars! Don't tell the press.`,
        `${m.cost} HC to pump out water. On Mars. I'd have bottled it.`,
      ], roll);
    case 'quake':
      if (m.filled === 0) return "Earthquake! Your Supports held. Money well spent. My money, eventually.";
      return pick([
        "Earthquake! Your Shaft's full of Rubble. Soft digging, fresh Gems. You're welcome.",
        'The ground moved. Not my fault. Rubble digs easy and hides new Gems. Go!',
      ], roll);
    case 'quakeSoon':
      return m.runs <= 1
        ? 'Earthquake after your next Run! Brace your Shaft here, or dig it out again.'
        : `Earthquake in ${m.runs} Runs. Supports are on sale. Everything's on sale.`;
    case 'braced':
      return `Shaft braced to ${m.to} m. Built to last. Probably.`;
    case 'missionClaimed':
      return pick([
        `Mission complete! Here's ${m.reward} HC. Don't spend it all on Fuel.`,
        `${m.reward} HC for a job well done. I'll expense it.`,
      ], roll);
  }
}
