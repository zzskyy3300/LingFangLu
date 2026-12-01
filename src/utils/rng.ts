let currentSeed = 20261124;

export function seedFrom(n: number) {
  currentSeed = n >>> 0 || 1;
}

export function getSeed() {
  return currentSeed;
}

/** 可复现随机数 LCG，返回 [0,1) */
export function rng(): number {
  currentSeed = (Math.imul(currentSeed, 1664525) + 1013904223) >>> 0;
  return currentSeed / 4294967296;
}

export function randInt(min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function pick<T>(arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}
