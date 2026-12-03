import { describe, expect, it } from 'vitest';
import { BROKEN_HULL_REPAIR_BILL, IMPACT_SAFE_SPEED, RESCUE_FEE } from '../src/config';
import { rigStats } from '../src/systems/economy';
import { freshProfile } from '../src/systems/profile';
import {
  burnFuel, cargoWeight, damageHull, drillFuel, drillTimeMs, emergencyRecall,
  impactDamage, needsRecall, thrustAccel, thrustFuel, tryAddGem,
} from '../src/systems/run';

const stats = rigStats({ drill: 0, fuel: 0, cargo: 0, hull: 0, jets: 0 });

describe('run rules', () => {
  it('makes harder rock cost more Fuel and time, and a faster drill take less time', () => {
    expect(drillFuel(2)).toBeGreaterThan(drillFuel(1));
    expect(drillTimeMs(2, 1)).toBeGreaterThan(drillTimeMs(1, 1));
    expect(drillTimeMs(2, 2)).toBeLessThan(drillTimeMs(2, 1));
  });

  it('makes heavy cargo burn more Fuel and fly with less thrust', () => {
    expect(thrustFuel(1, 20)).toBeGreaterThan(thrustFuel(1, 0));
    expect(thrustAccel(20, stats.maxRise)).toBeLessThan(thrustAccel(0, stats.maxRise));
  });

  it('gives stronger Jets a faster climb and more thrust to reach it', () => {
    const jets = rigStats({ drill: 0, fuel: 0, cargo: 0, hull: 0, jets: 2 });
    expect(jets.maxRise).toBeGreaterThan(stats.maxRise);
    expect(thrustAccel(0, jets.maxRise)).toBeGreaterThan(thrustAccel(0, stats.maxRise));
    expect(thrustAccel(0, jets.maxRise) / jets.maxRise).toBeCloseTo(thrustAccel(0, stats.maxRise) / stats.maxRise);
  });

  it('only damages the Hull on hard landings', () => {
    expect(impactDamage(IMPACT_SAFE_SPEED)).toBe(0);
    expect(impactDamage(IMPACT_SAFE_SPEED + 100)).toBeGreaterThan(0);
  });

  it('never lets Fuel or Hull go below zero', () => {
    const p = freshProfile(1);
    burnFuel(p, 1e6);
    damageHull(p, 1e6);
    expect(p.fuel).toBe(0);
    expect(p.hull).toBe(0);
  });

  it('stops adding Gems once the cargo hold is full', () => {
    const p = freshProfile(1);
    let added = 0;
    while (tryAddGem(p, 'rustQuartz', stats)) added++;
    expect(added).toBe(stats.cargoCapacity); // Rust Quartz weighs 1
    expect(cargoWeight(p.cargo)).toBe(stats.cargoCapacity);
    expect(tryAddGem(p, 'magmaRuby', stats)).toBe(false);
  });

  it('calls a Recall when Fuel runs out underground or the Hull breaks anywhere', () => {
    const p = freshProfile(1);
    expect(needsRecall(p, true)).toBe(false);
    p.fuel = 0;
    expect(needsRecall(p, false)).toBe(false);
    expect(needsRecall(p, true)).toBe(true);
    p.fuel = 50;
    p.hull = 0;
    expect(needsRecall(p, false)).toBe(true);
  });

  describe('Emergency Recall', () => {
    it('loses the cargo and charges the rescue fee', () => {
      const p = freshProfile(1);
      p.hypeCoin = 500;
      p.cargo = { rustQuartz: 3, dustOpal: 1 };
      p.fuel = 0;
      const r = emergencyRecall(p, stats);
      expect(r.gemsLost).toBe(4);
      expect(r.repairBill).toBe(0);
      expect(p.cargo).toEqual({});
      expect(p.hypeCoin).toBe(500 - RESCUE_FEE);
    });

    it('adds a repair bill and restores the Hull when it broke', () => {
      const p = freshProfile(1);
      p.hypeCoin = 500;
      p.hull = 0;
      const r = emergencyRecall(p, stats);
      expect(r.repairBill).toBe(BROKEN_HULL_REPAIR_BILL);
      expect(p.hypeCoin).toBe(500 - RESCUE_FEE - BROKEN_HULL_REPAIR_BILL);
      expect(p.hull).toBe(stats.maxHull);
    });

    it('never takes HypeCoin below zero', () => {
      const p = freshProfile(1);
      p.hypeCoin = 10;
      p.hull = 0;
      const r = emergencyRecall(p, stats);
      expect(r.charged).toBe(10);
      expect(p.hypeCoin).toBe(0);
    });
  });
});

describe('lifetime value mined', () => {
  it('adds each Gem dug into the hold, and not Gems lost to a full hold', async () => {
    const { freshProfile } = await import('../src/systems/profile');
    const { rigStats, gemDef } = await import('../src/systems/economy');
    const { tryAddGem } = await import('../src/systems/run');
    const p = freshProfile(1);
    const stats = rigStats(p.upgrades);
    tryAddGem(p, 'rustQuartz', stats);
    tryAddGem(p, 'iceSapphire', stats);
    expect(p.lifetimeMined).toBe(gemDef('rustQuartz').value + gemDef('iceSapphire').value);
    const before = p.lifetimeMined;
    p.cargo = { magmaRuby: 100 };
    expect(tryAddGem(p, 'coreDiamond', stats)).toBe(false);
    expect(p.lifetimeMined).toBe(before);
  });
});
