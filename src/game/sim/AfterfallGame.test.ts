import { describe, expect, it } from "vitest";
import { AfterfallGame } from "./AfterfallGame";
import { Block, emptyInput } from "./types";

describe("relaxed survival", () => {
  it("places building blocks with no material cost", () => {
    const game = new AfterfallGame();
    game.start();
    game.selectSlot(1);
    game.world.set(32, 7, 35, Block.Concrete);
    game.updateAim({ x: 32.5, y: 7.5, z: 38.5 }, { x: 0, y: 0, z: -1 });
    const target = game.target!;
    expect(target).not.toBeNull();
    const inventory = { ...game.inventory };
    game.tick(1 / 60, { ...emptyInput(), secondaryPressed: true });
    expect(game.world.get(target.placeX, target.placeY, target.placeZ)).toBe(Block.Concrete);
    expect(game.inventory).toEqual(inventory);
    expect(game.stats.blocksPlaced).toBe(1);
  });

  it("mines salvage caches and awards gear materials", () => {
    const game = new AfterfallGame();
    game.start();
    game.world.set(32, 8, 36, Block.Crate);
    game.updateAim({ x: 32.5, y: 8.5, z: 38.5 }, { x: 0, y: 0, z: -1 });
    for (let i = 0; i < 22; i++) game.tick(1 / 60, { ...emptyInput(), primaryHeld: true });
    expect(game.world.get(32, 8, 36)).toBe(Block.Air);
    expect(game.inventory.scrap).toBeGreaterThan(0);
    expect(game.inventory.fiber).toBe(2);
  });

  it("retains player construction after respawning", () => {
    const game = new AfterfallGame();
    game.world.set(30, 9, 38, Block.Wood);
    game.mode = "dead";
    game.player.health = 0;
    game.respawn();
    expect(game.world.get(30, 9, 38)).toBe(Block.Wood);
    expect(game.player.health).toBe(100);
    expect(game.mode).toBe("playing");
  });

  it("can heal and combat still deals damage", () => {
    const game = new AfterfallGame();
    game.start();
    game.player.health = 60;
    game.useBandage();
    expect(game.player.health).toBe(100);
    expect(game.inventory.bandages).toBe(0);
    const enemy = game.enemies[0]!;
    enemy.position = { ...game.player.position };
    game.tick(1 / 60, emptyInput());
    expect(game.player.health).toBe(92);
  });
});
