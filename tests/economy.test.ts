import { describe, expect, it } from 'vitest';
import { FREE_FUEL_FLOOR, FUEL_PRICE, UPGRADES } from '../src/config';
import {
  buyUpgrade, cargoValue, refuel, refuelQuote, repair, rigStats, sellAll, upgradePrice,
} from '../src/systems/economy';
import { freshProfile } from '../src/systems/profile';

describe('economy', () => {
  it('sells every Gem for its value and empties the cargo', () => {
    const p = freshProfile(1);
    p.cargo = { rustQuartz: 2, iceSapphire: 1 };
    const value = cargoValue(p.cargo);
    expect(value).toBe(2 * 15 + 80);
    expect(sellAll(p)).toBe(value);
    expect(p.hypeCoin).toBe(value);
    expect(p.cargo).toEqual({});
  });

  it('fills the tank when the Astronaut can afford it', () => {
    const p = freshProfile(1);
    const stats = rigStats(p.upgrades);
    p.fuel = 40;
    p.hypeCoin = 1000;
    const q = refuel(p, stats);
    expect(p.fuel).toBe(stats.maxFuel);
    expect(q.cost).toBe(Math.ceil(60 * FUEL_PRICE));
    expect(p.hypeCoin).toBe(1000 - q.cost);
  });

  it('only buys what the Astronaut can afford', () => {
    const p = freshProfile(1);
    const stats = rigStats(p.upgrades);
    p.fuel = 40;
    p.hypeCoin = 30; // 50 Fuel
    refuel(p, stats);
    expect(p.fuel).toBe(90);
    expect(p.hypeCoin).toBe(0);
  });

  it('gives free Fuel up to the floor when the Astronaut is broke', () => {
    const p = freshProfile(1);
    const stats = rigStats(p.upgrades);
    p.fuel = 0;
    p.hypeCoin = 0;
    expect(refuelQuote(p, stats)).toEqual({ amount: FREE_FUEL_FLOOR, cost: 0 });
    refuel(p, stats);
    expect(p.fuel).toBe(FREE_FUEL_FLOOR);
  });

  it('repairs the Hull for HypeCoin', () => {
    const p = freshProfile(1);
    const stats = rigStats(p.upgrades);
    p.hull = 70;
    p.hypeCoin = 100;
    repair(p, stats);
    expect(p.hull).toBe(stats.maxHull);
    expect(p.hypeCoin).toBe(70);
  });

  it('buys Upgrades at rising prices until max level', () => {
    const p = freshProfile(1);
    p.hypeCoin = 1e9;
    const def = UPGRADES.find((u) => u.id === 'drill')!;
    const prices: number[] = [];
    while (true) {
      const price = upgradePrice('drill', p.upgrades.drill);
      if (price === null) break;
      prices.push(price);
      expect(buyUpgrade(p, 'drill')).toBe(true);
    }
    expect(p.upgrades.drill).toBe(def.levels.length - 1);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(buyUpgrade(p, 'drill')).toBe(false);
  });

  it("refuses an Upgrade the Astronaut can't afford", () => {
    const p = freshProfile(1);
    p.hypeCoin = 10;
    expect(buyUpgrade(p, 'cargo')).toBe(false);
    expect(p.upgrades.cargo).toBe(0);
    expect(p.hypeCoin).toBe(10);
  });

  it('adds the extra capacity when the Fuel Tank or Hull is upgraded', () => {
    const p = freshProfile(1);
    p.hypeCoin = 1e6;
    const before = rigStats(p.upgrades);
    buyUpgrade(p, 'fuel');
    buyUpgrade(p, 'hull');
    const after = rigStats(p.upgrades);
    expect(p.fuel).toBe(before.maxFuel + (after.maxFuel - before.maxFuel));
    expect(p.hull).toBe(after.maxHull);
  });

  it('sells Jets, which raise the climb speed', () => {
    const p = freshProfile(1);
    p.hypeCoin = 1e6;
    const before = rigStats(p.upgrades).maxRise;
    expect(buyUpgrade(p, 'jets')).toBe(true);
    expect(p.upgrades.jets).toBe(1);
    expect(rigStats(p.upgrades).maxRise).toBeGreaterThan(before);
  });
});
