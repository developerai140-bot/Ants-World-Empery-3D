import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addResourceClamped,
  canAfford,
  computeColonyTier,
  computePopCap,
  computeScore,
  computeStorageCap,
  deductCost,
  formatDayTime,
  isValidSaveData,
  pickNextWeather,
  validateBuildingPlacement,
} from './rules';
import { groundHeightAt, isWaterAt, slopeAt, WATER_LEVEL } from './terrain';

test('terrain keeps central anthill clearing dry and buildable', () => {
  assert.equal(isWaterAt(0, 0), false);
  assert.equal(isWaterAt(12, 0), false);
  assert.ok(groundHeightAt(0, 0) > WATER_LEVEL);
  assert.ok(slopeAt(0, 0) < 0.25);
});

test('terrain creates a submerged natural pond in the southeast', () => {
  assert.equal(isWaterAt(34, -22), true);
  assert.ok(groundHeightAt(34, -22) < WATER_LEVEL);
});

test('building placement rejects overlap, water, too close to nest, and insufficient funds', () => {
  const rich = { food: 200, leaf: 200, resin: 200, clay: 200, water: 200 };
  const poor = { food: 0, leaf: 0, resin: 0, clay: 0, water: 0 };

  assert.equal(validateBuildingPlacement('chamber', 14, 0, poor, []).valid, false);
  assert.equal(validateBuildingPlacement('chamber', 2, 2, rich, []).valid, false);
  assert.equal(validateBuildingPlacement('chamber', 34, -22, rich, []).valid, false);

  const validCheck = validateBuildingPlacement('chamber', -14, 4, rich, []);
  assert.equal(validCheck.valid, true);

  const overlapCheck = validateBuildingPlacement('granary', -15, 4, rich, [
    { type: 'chamber', x: -14, z: 4 },
  ]);
  assert.equal(overlapCheck.valid, false);
});

test('resource clamping, deduction, and capacity scale with structures', () => {
  const res = { food: 50, leaf: 40, resin: 20, clay: 30, water: 25 };
  assert.equal(canAfford(res, { clay: 20, leaf: 10 }), true);
  assert.equal(canAfford(res, { resin: 99 }), false);

  const after = deductCost(res, { clay: 18, leaf: 10 });
  assert.equal(after.clay, 12);
  assert.equal(after.leaf, 30);

  const buildings = [{ type: 'chamber' as const }, { type: 'granary' as const }];
  const storageCap = computeStorageCap(buildings);
  assert.equal(storageCap, 200 + 120 + 260);
  assert.equal(computePopCap(buildings), 12 + 6 + 2);

  const clamped = addResourceClamped(after, 'food', 9999, storageCap);
  assert.equal(clamped.food, storageCap);
});

test('colony tier progression unlocks Empire tier 5 when goals are met', () => {
  const t1 = computeColonyTier(0, 6, 10);
  assert.equal(t1.tier.level, 1);

  const t3 = computeColonyTier(4, 20, 160);
  assert.equal(t3.tier.level, 3);

  const t5 = computeColonyTier(8, 36, 500);
  assert.equal(t5.tier.level, 5);
  assert.equal(t5.nextProgress, 1);
});

test('weather transitions follow realistic progressions and day formatting works', () => {
  assert.equal(pickNextWeather('storm', 0.4, 0.2), 'rain');
  assert.equal(pickNextWeather('clear', 0.8, 0.3), 'sunset');
  assert.equal(pickNextWeather('clear', 0.05, 0.2), 'fog');
  assert.equal(formatDayTime(0), '06:00');
  assert.equal(formatDayTime(0.5), '14:00');
});

test('score calculation and save validation behave accurately', () => {
  const score = computeScore({
    buildings: 3,
    workers: 10,
    soldiers: 2,
    totalGathered: 100,
    enemiesDefeated: 2,
  });
  assert.equal(score, 3 * 150 + 10 * 25 + 2 * 45 + 100 * 4 + 2 * 120);

  assert.equal(isValidSaveData(null), false);
  assert.equal(
    isValidSaveData({
      version: 1,
      resources: { food: 1, leaf: 1, resin: 1, clay: 1, water: 1 },
      workers: 5,
      soldiers: 1,
      buildings: [],
    }),
    true,
  );
});
