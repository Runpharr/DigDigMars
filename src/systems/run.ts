// The rules of a Run: Fuel, Hull, cargo and the Emergency Recall. Pure logic: no Phaser.
import {
  BASE_DRILL_MS, BROKEN_HULL_REPAIR_BILL, CARGO_FUEL_FACTOR, CARGO_THRUST_PENALTY,
  FUEL_PER_HARDNESS, IMPACT_DAMAGE_PER_SPEED, IMPACT_SAFE_SPEED, RESCUE_FEE,
  BASE_RISE_SPEED, THRUST_ACCEL, THRUST_FUEL_PER_SEC, type GemId,
} from '../config';
import { cargoCount, gemDef, type RigStats } from './economy';
import type { Cargo, Profile } from './profile';

export function drillFuel(hardness: number): number {
  return hardness * FUEL_PER_HARDNESS;
}

export function drillTimeMs(hardness: number, drillSpeed: number): number {
  return (BASE_DRILL_MS * hardness) / drillSpeed;
}

export function cargoWeight(cargo: Cargo): number {
  let total = 0;
  for (const [id, count] of Object.entries(cargo)) total += gemDef(id as GemId).weight * (count ?? 0);
  return total;
}

/** Fuel burned by thrusting for dtSec seconds. Heavier cargo burns more. */
export function thrustFuel(dtSec: number, weight: number): number {
  return THRUST_FUEL_PER_SEC * dtSec * (1 + weight * CARGO_FUEL_FACTOR);
}

/** Upward thrust acceleration. Heavier cargo makes flying harder; stronger Jets (a higher top speed) push harder. */
export function thrustAccel(weight: number, maxRise: number): number {
  return (THRUST_ACCEL * (maxRise / BASE_RISE_SPEED)) / (1 + weight * CARGO_THRUST_PENALTY);
}

/** Hull damage from landing at this downward speed. */
export function impactDamage(speed: number): number {
  return speed <= IMPACT_SAFE_SPEED ? 0 : (speed - IMPACT_SAFE_SPEED) * IMPACT_DAMAGE_PER_SPEED;
}

export function burnFuel(profile: Profile, amount: number): void {
  profile.fuel = Math.max(0, profile.fuel - amount);
}

export function damageHull(profile: Profile, amount: number): void {
  profile.hull = Math.max(0, profile.hull - amount);
}

/** Put a Gem in cargo if it fits under the capacity. Returns false when it doesn't. */
export function tryAddGem(profile: Profile, gem: GemId, stats: RigStats): boolean {
  if (cargoWeight(profile.cargo) + gemDef(gem).weight > stats.cargoCapacity) return false;
  profile.cargo[gem] = (profile.cargo[gem] ?? 0) + 1;
  profile.lifetimeMined += gemDef(gem).value;
  profile.gemsFound[gem] = (profile.gemsFound[gem] ?? 0) + 1;
  return true;
}

export function needsRecall(profile: Profile, underground: boolean): boolean {
  return profile.hull <= 0 || (underground && profile.fuel <= 0);
}

export interface RecallResult {
  gemsLost: number;
  rescueFee: number;
  repairBill: number;
  charged: number; // what was actually taken; never more than the Astronaut has
}

/**
 * The Boss's rescue: all Gems in cargo are lost and a rescue fee is charged,
 * plus a repair bill if the Hull broke (which also restores the Hull).
 * HypeCoin never goes below zero.
 */
export function emergencyRecall(profile: Profile, stats: RigStats): RecallResult {
  const gemsLost = cargoCount(profile.cargo);
  const hullBroke = profile.hull <= 0;
  const repairBill = hullBroke ? BROKEN_HULL_REPAIR_BILL : 0;
  const charged = Math.min(profile.hypeCoin, RESCUE_FEE + repairBill);
  profile.cargo = {};
  profile.hypeCoin -= charged;
  if (hullBroke) profile.hull = stats.maxHull;
  return { gemsLost, rescueFee: RESCUE_FEE, repairBill, charged };
}
