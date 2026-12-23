import { Block, type BlockId, type BlockTarget, type Vec3 } from "./types";
import { isSolid } from "./blocks";

export const WORLD_SIZE = 64;
export const WORLD_HEIGHT = 28;
export const CHUNK_SIZE = 16;
export const DEFAULT_WORLD_SEED = 73129;

function hash(x: number, z: number, seed = 0): number {
  const value = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

type CityLot = { centerX: number; centerZ: number; width: number; depth: number; height: number; seed: number };
const cityLotCache = new Map<string, CityLot>();

// A connected street grid: a three-block-wide avenue through each district,
// plus streets along district edges so neighbouring districts connect cleanly.
function isCityRoad(x: number, z: number): boolean {
  const localX = ((x % 64) + 64) % 64;
  const localZ = ((z % 64) + 64) % 64;
  const streetX = localX <= 2 || (localX >= 28 && localX <= 35) || localX >= 61;
  const streetZ = localZ <= 2 || (localZ >= 28 && localZ <= 35) || localZ >= 61;
  return streetX || streetZ;
}

function abandonedVehicleBlock(x: number, y: number, z: number, worldSeed: number): BlockId | null {
  const districtX = Math.floor(x / 64);
  const districtZ = Math.floor(z / 64);
  if (districtX === 0 && districtZ === 0) return null;

  // A chunky abandoned pickup: rusted body, dark wheel blocks and a raised cab.
  const centerX = districtX * 64 + 15 + Math.floor(hash(districtX, districtZ, worldSeed + 511) * 34);
  const centerZ = districtZ * 64 + 32;
  const dx = x - centerX;
  const dz = z - centerZ;
  if (Math.abs(dx) > 3 || Math.abs(dz) > 1) return null;

  if (y === 6 && Math.abs(dx) >= 2 && Math.abs(dx) <= 3) return Block.Bedrock;
  if (y === 7 && !(Math.abs(dx) === 3 && Math.abs(dz) === 1)) return Block.Scrap;
  if (y === 8 && Math.abs(dx) <= 1 && dz === 0) return Block.Scrap;
  if (y === 8 && Math.abs(dx) <= 1 && Math.abs(dz) === 1) return Block.Bedrock;
  return null;
}

function abandonedFenceBlock(x: number, y: number, z: number, worldSeed: number): BlockId | null {
  const localX = ((x % 64) + 64) % 64;
  const localZ = ((z % 64) + 64) % 64;
  const alongX = localX === 27 || localX === 36;
  const alongZ = localZ === 27 || localZ === 36;
  if (!alongX && !alongZ) return null;
  if (alongX && (localZ >= 28 && localZ <= 35)) return null;
  if (alongZ && (localX >= 28 && localX <= 35)) return null;
  const along = alongX ? z : x;
  // Broken, intermittent fence sections with gaps between collapsed panels.
  if (hash(Math.floor(along / 8), alongX ? localX : localZ, worldSeed + 619) < 0.28) return null;
  if (y === 7 || (y === 8 && Math.floor(along / 4) % 3 !== 1)) return Block.Scrap;
  return null;
}

function cityLotAt(x: number, z: number, worldSeed: number): CityLot | null {
  // Each 64x64 district gets four deterministic building plots around its roads.
  const districtX = Math.floor(x / 64);
  const districtZ = Math.floor(z / 64);
  const localX = ((x % 64) + 64) % 64;
  const localZ = ((z % 64) + 64) % 64;
  const centerX = districtX * 64 + (localX < 32 ? 15 : 47);
  const centerZ = districtZ * 64 + (localZ < 32 ? 15 : 47);
  if (x >= 0 && z >= 0 && x < WORLD_SIZE && z < WORLD_SIZE) return null;

  const cacheKey = `${worldSeed}:${centerX}:${centerZ}`;
  let lot = cityLotCache.get(cacheKey);
  if (!lot) {
    const lotSeed = Math.floor(hash(centerX, centerZ, worldSeed + 301) * 100000);
    lot = {
      centerX, centerZ,
      width: 15 + Math.floor(hash(centerX, centerZ, lotSeed + 1) * 8),
      depth: 15 + Math.floor(hash(centerX, centerZ, lotSeed + 2) * 8),
      height: 8 + Math.floor(hash(centerX, centerZ, lotSeed + 3) * 7),
      seed: lotSeed,
    };
    cityLotCache.set(cacheKey, lot);
  }
  const minX = centerX - Math.floor(lot.width / 2);
  const minZ = centerZ - Math.floor(lot.depth / 2);
  if (x < minX || x >= minX + lot.width || z < minZ || z >= minZ + lot.depth) return null;
  return lot;
}

/** The original terrain formula is retained so the starting region stays familiar. */
export function terrainHeight(x: number, z: number, seed = 0): number {
  const broad = Math.sin(x * 0.16) * 1.2 + Math.cos(z * 0.13) * 1.1;
  const detail = Math.sin((x + z) * 0.39) * 0.55
    + (hash(Math.floor(x / 3), Math.floor(z / 3), seed) - 0.5) * 1.3;
  const inStartingRegion = x >= 0 && z >= 0 && x < WORLD_SIZE && z < WORLD_SIZE;
  const spawnFlatten = inStartingRegion ? Math.max(0, 1 - Math.hypot(x - 32, z - 38) / 8) : 0;
  const road = isCityRoad(x, z);
  if (road || spawnFlatten > 0.55 || cityLotAt(x, z, seed) !== null) return 6;
  return Math.max(3, Math.min(10, Math.round(6 + broad + detail)));
}

export class VoxelWorld {
  /** Infinite worlds have no outer X/Z boundary. */
  readonly size = Number.POSITIVE_INFINITY;
  readonly height = WORLD_HEIGHT;
  /** The original 64x64 starting area is kept intact. */
  readonly data = new Uint8Array(WORLD_SIZE * WORLD_HEIGHT * WORLD_SIZE);
  /** Chunk versions are keyed by their world-space chunk coordinates. */
  readonly chunkVersions = new Map<string, number>();
  readonly seed: number;
  version = 0;

  private readonly edits = new Map<string, BlockId>();

  constructor(seed = DEFAULT_WORLD_SEED) {
    this.seed = seed;
    this.generateStartingArea();
  }

  private index(x: number, y: number, z: number): number {
    return x + WORLD_SIZE * (z + WORLD_SIZE * y);
  }

  private blockKey(x: number, y: number, z: number): string {
    return `${x},${y},${z}`;
  }

  getChunkVersion(chunkX: number, chunkZ: number): number {
    return this.chunkVersions.get(`${chunkX},${chunkZ}`) ?? 0;
  }

  get(x: number, y: number, z: number): BlockId {
    if (y >= WORLD_HEIGHT) return Block.Air;
    if (y < 0) return Block.Bedrock;

    const key = this.blockKey(x, y, z);
    const edited = this.edits.get(key);
    if (edited !== undefined) return edited;

    if (x >= 0 && z >= 0 && x < WORLD_SIZE && z < WORLD_SIZE) {
      return (this.data[this.index(x, y, z)] ?? Block.Air) as BlockId;
    }

    return this.generateBlock(x, y, z);
  }

  private generateBlock(x: number, y: number, z: number): BlockId {
    const top = terrainHeight(x, z, this.seed);
    if (y === 0) return Block.Bedrock;

    const vehicleBlock = abandonedVehicleBlock(x, y, z, this.seed);
    if (vehicleBlock !== null) return vehicleBlock;
    const fenceBlock = abandonedFenceBlock(x, y, z, this.seed);
    if (fenceBlock !== null) return fenceBlock;

    const lot = cityLotAt(x, z, this.seed);
    if (lot) {
      const base = 6;
      if (y < base - 1) return y === top ? Block.Ash : Block.Dirt;
      if (y === base - 1) return Block.Concrete;
      if (y >= base && y < base + lot.height) {
        const localX = x - (lot.centerX - Math.floor(lot.width / 2));
        const localZ = z - (lot.centerZ - Math.floor(lot.depth / 2));
        const edge = localX === 0 || localX === lot.width - 1 || localZ === 0 || localZ === lot.depth - 1;
        const door = localZ === lot.depth - 1 && Math.abs(x - lot.centerX) <= 1 && y < base + 3;
        const windowLevel = (y - base) % 4 === 1 || (y - base) % 4 === 2;
        const window = windowLevel && (localX % 4 !== 0 || localZ % 4 !== 0);
        const damaged = hash(x + lot.seed, y, z + lot.seed * 3) > 0.91 + (y - base) * 0.003;
        if (edge && !door && !window && !damaged) {
          return hash(x, y + lot.seed, z) > 0.94 ? Block.Scrap : Block.Concrete;
        }
        if (!edge && y > base && (y - base) % 4 === 0 && hash(x + lot.seed, z, y) > 0.22) {
          return Block.Concrete;
        }
        return Block.Air;
      }
      if (y === base + lot.height) {
        const edge = x === lot.centerX - Math.floor(lot.width / 2)
          || x === lot.centerX - Math.floor(lot.width / 2) + lot.width - 1
          || z === lot.centerZ - Math.floor(lot.depth / 2)
          || z === lot.centerZ - Math.floor(lot.depth / 2) + lot.depth - 1;
        if ((edge && hash(x + lot.seed, z, 55) > 0.24)
          || (!edge && hash(x, z + lot.seed, 57) > 0.91)) {
          return hash(x, z + lot.seed, 56) > 0.82 ? Block.Scrap : Block.Concrete;
        }
      }
      return Block.Air;
    }

    if (y <= top) {
      const road = isCityRoad(x, z);
      if (y === top && road) return Block.Concrete;
      return y === top ? Block.Ash : Block.Dirt;
    }

    // Sparse, deterministic salvage and dead scrub make distant chunks feel varied.
    const roll = hash(x, z, this.seed + 41);
    if (y === top + 1) {
      if (roll > 0.994) return Block.Crate;
      if (roll > 0.975) return Block.Scrap;
      if (roll > 0.935) return Block.Fiber;
      if (roll > 0.895) return Block.Wood;
    }
    if (y === top + 2 && roll > 0.895 && roll <= 0.935) return Block.Wood;
    if (y === top + 3 && roll > 0.895 && roll <= 0.915) return Block.Wood;
    return Block.Air;
  }

  set(x: number, y: number, z: number, block: BlockId): void {
    if (y < 0 || y >= WORLD_HEIGHT) return;

    const key = this.blockKey(x, y, z);
    if (x >= 0 && z >= 0 && x < WORLD_SIZE && z < WORLD_SIZE) {
      this.data[this.index(x, y, z)] = block;
      this.edits.delete(key);
    } else {
      this.edits.set(key, block);
    }

    this.version += 1;
    const chunkX = Math.floor(x / CHUNK_SIZE);
    const chunkZ = Math.floor(z / CHUNK_SIZE);
    this.bumpChunk(chunkX, chunkZ);

    const localX = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const localZ = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    if (localX === 0) this.bumpChunk(chunkX - 1, chunkZ);
    if (localX === CHUNK_SIZE - 1) this.bumpChunk(chunkX + 1, chunkZ);
    if (localZ === 0) this.bumpChunk(chunkX, chunkZ - 1);
    if (localZ === CHUNK_SIZE - 1) this.bumpChunk(chunkX, chunkZ + 1);
  }

  private bumpChunk(x: number, z: number): void {
    const key = `${x},${z}`;
    this.chunkVersions.set(key, (this.chunkVersions.get(key) ?? 0) + 1);
  }

  surfaceY(x: number, z: number): number {
    for (let y = WORLD_HEIGHT - 1; y >= 0; y -= 1) {
      if (isSolid(this.get(x, y, z))) return y + 1;
    }
    return 1;
  }

  raycast(origin: Vec3, direction: Vec3, distance = 6): BlockTarget | null {
    let previous = { x: Math.floor(origin.x), y: Math.floor(origin.y), z: Math.floor(origin.z) };
    for (let travelled = 0.08; travelled <= distance; travelled += 0.06) {
      const x = Math.floor(origin.x + direction.x * travelled);
      const y = Math.floor(origin.y + direction.y * travelled);
      const z = Math.floor(origin.z + direction.z * travelled);
      if (x === previous.x && y === previous.y && z === previous.z) continue;
      const block = this.get(x, y, z);
      if (block !== Block.Air) {
        return { x, y, z, placeX: previous.x, placeY: previous.y, placeZ: previous.z, block, key: `${x},${y},${z}` };
      }
      previous = { x, y, z };
    }
    return null;
  }

  private generateStartingArea(): void {
    for (let z = 0; z < WORLD_SIZE; z += 1) {
      for (let x = 0; x < WORLD_SIZE; x += 1) {
        const top = terrainHeight(x, z);
        for (let y = 0; y <= top; y += 1) {
          let block: BlockId = y === 0 ? Block.Bedrock : y === top ? Block.Ash : Block.Dirt;
          const road = isCityRoad(x, z);
          if (road && y === top && hash(x, z, 8) > 0.14) block = Block.Concrete;
          this.data[this.index(x, y, z)] = block;
        }
      }
    }

    // A ruined urban district surrounds the safe, open spawn crossroads.
    this.buildCityBuilding(12, 13, 15, 13, 11, 1);
    this.buildCityBuilding(45, 13, 16, 13, 14, 2);
    this.buildCityBuilding(13, 46, 14, 15, 9, 3);
    this.buildCityBuilding(45, 45, 15, 14, 12, 4);
    this.buildTower(50, 29);
    this.buildStreetDebris();
    this.buildAbandonedVehicle(23, 32);
    this.buildStreetFences();

    for (let i = 0; i < 30; i += 1) {
      const x = 4 + Math.floor(hash(i, 4, 2) * 56);
      const z = 4 + Math.floor(hash(i, 9, 3) * 56);
      if (Math.hypot(x - 32, z - 38) < 7 || Math.abs(x - 32) < 3 || Math.abs(z - 32) < 3) continue;
      const y = this.surfaceY(x, z);
      if (hash(i, 2, 9) > 0.45) {
        const trunk = 2 + Math.floor(hash(i, 8, 1) * 3);
        for (let h = 0; h < trunk; h += 1) this.data[this.index(x, y + h, z)] = Block.Wood;
        if (x + 1 < WORLD_SIZE) this.data[this.index(x + 1, y + trunk - 1, z)] = Block.Wood;
        if (z + 1 < WORLD_SIZE) this.data[this.index(x, y + trunk - 2, z + 1)] = Block.Wood;
      } else {
        this.data[this.index(x, y, z)] = Block.Fiber;
      }
    }

    for (let i = 0; i < 16; i += 1) {
      const x = 5 + Math.floor(hash(i, 17, 12) * 54);
      const z = 5 + Math.floor(hash(i, 23, 14) * 54);
      if (Math.hypot(x - 32, z - 38) < 5) continue;
      this.data[this.index(x, this.surfaceY(x, z), z)] = Block.Crate;
    }

    for (let i = 0; i < 90; i += 1) {
      const x = 2 + Math.floor(hash(i, 31, 4) * 60);
      const z = 2 + Math.floor(hash(i, 37, 5) * 60);
      if (hash(i, 41, 7) > 0.62) this.data[this.index(x, this.surfaceY(x, z), z)] = Block.Scrap;
    }

    this.version += 1;
    for (let z = 0; z < WORLD_SIZE / CHUNK_SIZE; z += 1) {
      for (let x = 0; x < WORLD_SIZE / CHUNK_SIZE; x += 1) {
        this.chunkVersions.set(`${x},${z}`, 1);
      }
    }
  }


  private buildCityBuilding(cx: number, cz: number, width: number, depth: number, height: number, seed: number): void {
    const minX = cx - Math.floor(width / 2);
    const maxX = minX + width - 1;
    const minZ = cz - Math.floor(depth / 2);
    const maxZ = minZ + depth - 1;
    const base = 7;

    // Concrete ground floor and occasional upper floor slabs.
    for (let z = minZ; z <= maxZ; z += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        this.data[this.index(x, base - 1, z)] = Block.Concrete;
        for (let y = base; y < base + height + 1; y += 1) {
          this.data[this.index(x, y, z)] = Block.Air;
        }
      }
    }

    for (let y = base; y < base + height; y += 1) {
      const floorLevel = (y - base) % 4 === 0;
      for (let x = minX; x <= maxX; x += 1) {
        for (const z of [minZ, maxZ]) {
          const isDoor = z === maxZ && Math.abs(x - cx) <= 1 && y < base + 3;
          const windowLevel = (y - base) % 4 === 1 || (y - base) % 4 === 2;
          const window = windowLevel && (x - minX) % 4 !== 0 && !isDoor;
          const damaged = hash(x + seed * 13, y, z + seed * 7) > 0.91 + (y - base) * 0.004;
          if (!isDoor && !window && !damaged) {
            this.data[this.index(x, y, z)] =
              hash(x, y + seed, z) > 0.94 ? Block.Scrap : Block.Concrete;
          }
        }
      }
      for (let z = minZ + 1; z < maxZ; z += 1) {
        for (const x of [minX, maxX]) {
          const windowLevel = (y - base) % 4 === 1 || (y - base) % 4 === 2;
          const window = windowLevel && (z - minZ) % 4 !== 0;
          const damaged = hash(x + seed * 5, y, z + seed * 11) > 0.9 + (y - base) * 0.005;
          if (!window && !damaged) {
            this.data[this.index(x, y, z)] =
              hash(x, y + z, seed + 17) > 0.95 ? Block.Scrap : Block.Concrete;
          }
        }
      }

      // Broken internal floors make the buildings look hollow and abandoned.
      if (floorLevel && y > base) {
        for (let z = minZ + 1; z < maxZ; z += 1) {
          for (let x = minX + 1; x < maxX; x += 1) {
            if (hash(x + seed, z, y) > 0.18) this.data[this.index(x, y, z)] = Block.Concrete;
          }
        }
      }
    }

    // Leave an uneven, partly collapsed roof instead of a perfect box.
    const roofY = base + height;
    for (let z = minZ; z <= maxZ; z += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const edge = x === minX || x === maxX || z === minZ || z === maxZ;
        if (edge && hash(x + seed * 3, z, 55) > 0.24) {
          this.data[this.index(x, roofY, z)] = hash(x, z + seed, 56) > 0.82 ? Block.Scrap : Block.Concrete;
        } else if (!edge && hash(x, z + seed * 2, 57) > 0.91) {
          this.data[this.index(x, roofY, z)] = Block.Concrete;
        }
      }
    }

    // A few fallen chunks at the entrance.
    for (let i = 0; i < 7; i += 1) {
      const x = cx - 3 + Math.floor(hash(i, seed, 61) * 7);
      const z = maxZ + 1 + Math.floor(hash(i, seed, 62) * 2);
      const y = this.surfaceY(x, z);
      if (x > 1 && x < WORLD_SIZE - 1 && z > 1 && z < WORLD_SIZE - 1) {
        this.data[this.index(x, y, z)] = i % 3 === 0 ? Block.Scrap : Block.Concrete;
      }
    }
  }

  private buildAbandonedVehicle(cx: number, cz: number): void {
    const base = 7;
    // A more readable pickup silhouette with dark wheel blocks and a raised cab.
    for (let dx = -3; dx <= 3; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        if (Math.abs(dx) === 3 && Math.abs(dz) === 1) continue;
        this.data[this.index(cx + dx, base, cz + dz)] = Block.Scrap;
      }
    }
    for (const dx of [-3, -2, 2, 3]) {
      for (const dz of [-1, 1]) this.data[this.index(cx + dx, base - 1, cz + dz)] = Block.Bedrock;
    }
    for (let dx = -1; dx <= 1; dx += 1) {
      this.data[this.index(cx + dx, base + 1, cz)] = Block.Scrap;
      this.data[this.index(cx + dx, base + 1, cz - 1)] = Block.Bedrock;
    }
    // Missing panels leave the cab visibly broken open.
    this.data[this.index(cx - 1, base + 1, cz - 1)] = Block.Air;
    this.data[this.index(cx + 1, base + 1, cz - 1)] = Block.Air;
  }

  private buildStreetFences(): void {
    // Short, broken industrial fence runs beside the main roads.
    for (let along = 4; along < 60; along += 1) {
      for (const side of [27, 36]) {
        if (hash(along, side, 619) < 0.28) continue;
        const post = along % 4 === 0;
        const y = this.surfaceY(side, along);
        if (y + 1 < WORLD_HEIGHT) this.data[this.index(side, y, along)] = Block.Scrap;
        if (post && y + 2 < WORLD_HEIGHT) this.data[this.index(side, y + 1, along)] = Block.Scrap;
      }
      for (const side of [27, 36]) {
        if (hash(along, side, 620) < 0.28) continue;
        const post = along % 4 === 0;
        const y = this.surfaceY(along, side);
        if (y + 1 < WORLD_HEIGHT) this.data[this.index(along, y, side)] = Block.Scrap;
        if (post && y + 2 < WORLD_HEIGHT) this.data[this.index(along, y + 1, side)] = Block.Scrap;
      }
    }
  }

  private buildStreetDebris(): void {
    // Scattered wreckage along the two main roads, without blocking the spawn.
    for (let i = 0; i < 34; i += 1) {
      const alongX = i % 2 === 0;
      const offset = 4 + Math.floor(hash(i, 71, 72) * 56);
      const side = hash(i, 73, 74) > 0.5 ? 4 : -4;
      const x = alongX ? offset : 32 + side;
      const z = alongX ? 32 + side : offset;
      if (Math.hypot(x - 32, z - 38) < 9) continue;
      const y = this.surfaceY(x, z);
      if (hash(i, 75, 76) > 0.68) {
        this.data[this.index(x, y, z)] = Block.Crate;
      } else {
        this.data[this.index(x, y, z)] = Block.Scrap;
        if (hash(i, 77, 78) > 0.72 && y + 1 < WORLD_HEIGHT) {
          this.data[this.index(x, y + 1, z)] = Block.Scrap;
        }
      }
    }
  }

  private buildRuin(cx: number, cz: number, width: number, depth: number, height: number): void {
    const base = 7;
    const minX = cx - Math.floor(width / 2);
    const minZ = cz - Math.floor(depth / 2);
    for (let z = minZ; z < minZ + depth; z += 1) {
      for (let x = minX; x < minX + width; x += 1) {
        for (let y = 1; y < base; y += 1) if (this.get(x, y, z) === Block.Air) this.data[this.index(x, y, z)] = Block.Dirt;
        this.data[this.index(x, base - 1, z)] = Block.Concrete;
        for (let y = base; y < base + height + 2; y += 1) this.data[this.index(x, y, z)] = Block.Air;
      }
    }
    for (let y = base; y < base + height; y += 1) {
      for (let x = minX; x < minX + width; x += 1) {
        for (const z of [minZ, minZ + depth - 1]) {
          const doorway = z === minZ + depth - 1 && Math.abs(x - cx) <= 1 && y < base + 3;
          if (!doorway && hash(x + y, z, 21) > 0.19 + (y - base) * 0.075) {
            this.data[this.index(x, y, z)] = hash(x, y + z, 22) > 0.86 ? Block.Scrap : Block.Concrete;
          }
        }
      }
      for (let z = minZ + 1; z < minZ + depth - 1; z += 1) {
        for (const x of [minX, minX + width - 1]) {
          if (hash(x + y, z, 24) > 0.22 + (y - base) * 0.08) {
            this.data[this.index(x, y, z)] = hash(x, y + z, 26) > 0.88 ? Block.Scrap : Block.Concrete;
          }
        }
      }
    }
  }

  private buildTower(cx: number, cz: number): void {
    const base = this.surfaceY(cx, cz);
    for (let y = base; y < base + 13; y += 1) {
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        if (hash(y, dx + dz, 31) > 0.08 || y < base + 8) this.data[this.index(cx + dx, y, cz + dz)] = Block.Scrap;
      }
      if (y % 4 === 0) {
        for (let dx = -1; dx <= 1; dx += 1) this.data[this.index(cx + dx, y, cz)] = Block.Scrap;
      }
    }
    this.data[this.index(cx, base + 12, cz)] = Block.Crate;
  }
}
