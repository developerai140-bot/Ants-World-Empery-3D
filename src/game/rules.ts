import {
  BUILDING_BLUEPRINTS,
  COLONY_TIERS,
  NEST_CORE_RADIUS,
  NEST_X,
  NEST_Z,
  WEATHER_ORDER,
  WORLD_PLAY_RADIUS,
  type BuildingInstance,
  type BuildingType,
  type ColonyTier,
  type Resources,
  type SaveData,
  type WeatherType,
} from './types';
import { isWaterAt, slopeAt } from './terrain';

export function createInitialResources(): Resources {
  return {
    food: 65,
    leaf: 45,
    resin: 22,
    clay: 42,
    water: 35,
  };
}

export function canAfford(resources: Resources, cost: Partial<Resources>): boolean {
  if (cost.food && resources.food < cost.food) return false;
  if (cost.leaf && resources.leaf < cost.leaf) return false;
  if (cost.resin && resources.resin < cost.resin) return false;
  if (cost.clay && resources.clay < cost.clay) return false;
  if (cost.water && resources.water < cost.water) return false;
  return true;
}

export function deductCost(resources: Resources, cost: Partial<Resources>): Resources {
  return {
    food: Math.max(0, resources.food - (cost.food ?? 0)),
    leaf: Math.max(0, resources.leaf - (cost.leaf ?? 0)),
    resin: Math.max(0, resources.resin - (cost.resin ?? 0)),
    clay: Math.max(0, resources.clay - (cost.clay ?? 0)),
    water: Math.max(0, resources.water - (cost.water ?? 0)),
  };
}

export function computeStorageCap(buildings: Pick<BuildingInstance, 'type'>[]): number {
  let cap = 200;
  for (const b of buildings) {
    cap += BUILDING_BLUEPRINTS[b.type].storageBonus;
  }
  return cap;
}

export function computePopCap(buildings: Pick<BuildingInstance, 'type'>[]): number {
  let cap = 12;
  for (const b of buildings) {
    cap += BUILDING_BLUEPRINTS[b.type].popBonus;
  }
  return cap;
}

export function addResourceClamped(
  resources: Resources,
  key: keyof Resources,
  amount: number,
  storageCap: number,
): Resources {
  return {
    ...resources,
    [key]: Math.min(storageCap, Math.max(0, resources[key] + amount)),
  };
}

export interface PlacementCheck {
  valid: boolean;
  reason: string;
}

export function validateBuildingPlacement(
  type: BuildingType,
  x: number,
  z: number,
  resources: Resources,
  existing: Pick<BuildingInstance, 'type' | 'x' | 'z'>[],
): PlacementCheck {
  const bp = BUILDING_BLUEPRINTS[type];

  if (!canAfford(resources, bp.cost)) {
    return { valid: false, reason: 'Недостаточно ресурсов' };
  }

  const distFromNest = Math.hypot(x - NEST_X, z - NEST_Z);
  if (distFromNest < Math.max(bp.minNestDist, NEST_CORE_RADIUS + bp.radius)) {
    return { valid: false, reason: 'Слишком близко к центру муравейника' };
  }
  if (distFromNest > Math.min(bp.maxNestDist, WORLD_PLAY_RADIUS - 14)) {
    return { valid: false, reason: 'Слишком далеко от территории колонии' };
  }

  if (isWaterAt(x, z)) {
    return { valid: false, reason: 'Нельзя строить в воде' };
  }

  const slope = slopeAt(x, z);
  if (slope > bp.maxSlope) {
    return { valid: false, reason: 'Слишком крутой склон' };
  }

  for (const b of existing) {
    const otherBp = BUILDING_BLUEPRINTS[b.type];
    const minDist = bp.radius + otherBp.radius + 1.2;
    if (Math.hypot(x - b.x, z - b.z) < minDist) {
      return { valid: false, reason: 'Пересечение с другой постройкой' };
    }
  }

  return { valid: true, reason: 'Готово к строительству' };
}

export function computeColonyTier(
  buildingCount: number,
  totalAnts: number,
  totalFoodGathered: number,
): { tier: ColonyTier; nextProgress: number } {
  let activeTier = COLONY_TIERS[0];
  let nextTier: ColonyTier | null = null;

  for (let i = 0; i < COLONY_TIERS.length; i++) {
    const t = COLONY_TIERS[i];
    if (
      buildingCount >= t.requiredStructures &&
      totalAnts >= t.requiredAnts &&
      totalFoodGathered >= t.requiredFood
    ) {
      activeTier = t;
      nextTier = COLONY_TIERS[i + 1] ?? null;
    } else {
      nextTier = t;
      break;
    }
  }

  if (!nextTier) {
    return { tier: activeTier, nextProgress: 1 };
  }

  const sRatio = nextTier.requiredStructures > 0 ? Math.min(1, buildingCount / nextTier.requiredStructures) : 1;
  const aRatio = nextTier.requiredAnts > 0 ? Math.min(1, totalAnts / nextTier.requiredAnts) : 1;
  const fRatio = nextTier.requiredFood > 0 ? Math.min(1, totalFoodGathered / nextTier.requiredFood) : 1;
  return {
    tier: activeTier,
    nextProgress: (sRatio + aRatio + fRatio) / 3,
  };
}

export function pickNextWeather(current: WeatherType, dayProgress: number, roll: number): WeatherType {
  // Golden hour sunset during dusk transition
  if (dayProgress > 0.72 && dayProgress < 0.88 && roll < 0.65) {
    return 'sunset';
  }
  // Early morning mist chance
  if (dayProgress >= 0.0 && dayProgress < 0.14 && roll < 0.45) {
    return 'fog';
  }

  if (current === 'clear') {
    if (roll < 0.48) return 'cloudy';
    if (roll < 0.75) return 'clear';
    if (roll < 0.9) return 'fog';
    return 'rain';
  }
  if (current === 'cloudy') {
    if (roll < 0.35) return 'rain';
    if (roll < 0.68) return 'clear';
    if (roll < 0.85) return 'fog';
    return 'storm';
  }
  if (current === 'rain') {
    if (roll < 0.3) return 'storm';
    if (roll < 0.7) return 'cloudy';
    return 'fog';
  }
  if (current === 'storm') {
    return roll < 0.72 ? 'rain' : 'cloudy';
  }
  if (current === 'fog') {
    return roll < 0.65 ? 'clear' : 'cloudy';
  }
  if (current === 'sunset') {
    return roll < 0.5 ? 'clear' : 'cloudy';
  }
  return WEATHER_ORDER[Math.floor(roll * WEATHER_ORDER.length) % WEATHER_ORDER.length];
}

export function formatDayTime(dayProgress: number): string {
  const clamped = ((dayProgress % 1) + 1) % 1;
  const totalMinutes = Math.floor((6 * 60 + clamped * 16 * 60) % (24 * 60));
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function computeScore(params: {
  buildings: number;
  workers: number;
  soldiers: number;
  totalGathered: number;
  enemiesDefeated: number;
}): number {
  return Math.round(
    params.buildings * 150 +
      params.workers * 25 +
      params.soldiers * 45 +
      params.totalGathered * 4 +
      params.enemiesDefeated * 120,
  );
}

export function computeTemperatureC(weather: WeatherType, dayProgress: number): number {
  const baseByTime = 17 + Math.sin(dayProgress * Math.PI) * 8;
  const offset =
    weather === 'clear'
      ? 2
      : weather === 'sunset'
      ? -1
      : weather === 'cloudy'
      ? -3
      : weather === 'fog'
      ? -5
      : weather === 'rain'
      ? -6
      : -8;
  return Math.round(baseByTime + offset);
}

export function isValidSaveData(raw: unknown): raw is SaveData {
  if (!raw || typeof raw !== 'object') return false;
  const d = raw as Record<string, unknown>;
  return (
    d.version === 1 &&
    typeof d.resources === 'object' &&
    d.resources !== null &&
    typeof d.workers === 'number' &&
    typeof d.soldiers === 'number' &&
    Array.isArray(d.buildings)
  );
}
