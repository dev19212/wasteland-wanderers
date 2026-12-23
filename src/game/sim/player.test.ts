import { describe, expect, it } from "vitest";
import { emptyInput } from "./types";
import { createPlayer, isBlockedByStaticProps, stepPlayer } from "./player";
import { CHUNK_SIZE, VoxelWorld, terrainHeight } from "./world";
import { Block } from "./types";
import { BARREL_PLACEMENTS, FENCE_PLACEMENTS, PICKUP_PLACEMENTS } from "./staticProps";

describe("first-person movement", () => {
  it("moves W toward where the camera faces", () => {
    const world = new VoxelWorld();
    const player = createPlayer(world);
    player.grounded = true;
    const startZ = player.position.z;
    const input = { ...emptyInput(), forward: 1 };
    for (let i = 0; i < 30; i += 1) stepPlayer(player, input, world, 1 / 60);
    expect(player.position.z).toBeLessThan(startZ - 1);
  });

  it("keeps diagonal movement at the same speed", () => {
    const world = new VoxelWorld();
    const straight = createPlayer(world);
    const diagonal = createPlayer(world);
    straight.grounded = true;
    diagonal.grounded = true;
    const start = { ...straight.position };
    for (let i = 0; i < 20; i += 1) {
      stepPlayer(straight, { ...emptyInput(), forward: 1 }, world, 1 / 60);
      stepPlayer(diagonal, { ...emptyInput(), forward: 1, strafe: 1 }, world, 1 / 60);
    }
    const straightDistance = Math.hypot(straight.position.x - start.x, straight.position.z - start.z);
    const diagonalDistance = Math.hypot(diagonal.position.x - start.x, diagonal.position.z - start.z);
    expect(Math.abs(straightDistance - diagonalDistance)).toBeLessThan(0.001);
  });

  it("does not fall through the ground", () => {
    const world = new VoxelWorld();
    const player = createPlayer(world);
    for (let i = 0; i < 180; i += 1) stepPlayer(player, emptyInput(), world, 1 / 60);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeGreaterThan(5);
  });

  it("blocks capsule-sized actors from the 3D pickup, fences and barrels", () => {
    const world = new VoxelWorld();
    const truckY = world.surfaceY(23, 32);
    const fenceY = world.surfaceY(27, 12);
    const barrelY = world.surfaceY(29, 29);

    expect(isBlockedByStaticProps(world, { x: 23, y: truckY, z: 32 })).toBe(true);
    expect(isBlockedByStaticProps(world, { x: 27, y: fenceY, z: 12 }, 0.34, 1.9)).toBe(true);
    expect(isBlockedByStaticProps(world, { x: 29, y: barrelY, z: 29 })).toBe(true);
    expect(isBlockedByStaticProps(world, { x: 18, y: truckY, z: 32 })).toBe(false);
  });
  it("blocks actors from every citywide 3D prop placement", () => {
    const world = new VoxelWorld();

    for (const { x, z } of PICKUP_PLACEMENTS) {
      expect(isBlockedByStaticProps(world, { x, y: world.surfaceY(x, z), z })).toBe(true);
    }
    for (const { x, z } of FENCE_PLACEMENTS) {
      expect(isBlockedByStaticProps(world, { x, y: world.surfaceY(x, z), z }, 0.34, 1.9)).toBe(true);
    }
    for (const { x, z } of BARREL_PLACEMENTS) {
      expect(isBlockedByStaticProps(world, { x, y: world.surfaceY(x, z), z })).toBe(true);
    }
  });

  it("generates matching terrain in distant and negative chunks", () => {
    const first = new VoxelWorld(1234);
    const second = new VoxelWorld(1234);
    const y = terrainHeight(160, -96, 1234);
    expect(first.get(160, y, -96)).toBe(Block.Ash);
    expect(second.get(160, y, -96)).toBe(first.get(160, y, -96));
    const negativeY = terrainHeight(-CHUNK_SIZE, 0, 1234);
    expect(first.get(-CHUNK_SIZE, negativeY, 0)).toBe(Block.Ash);
  });

  it("keeps player edits in distant chunks", () => {
    const world = new VoxelWorld(42);
    world.set(-35, 12, 81, Block.Wood);
    expect(world.get(-35, 12, 81)).toBe(Block.Wood);
    expect(world.getChunkVersion(-3, 5)).toBeGreaterThan(0);
  });
});
