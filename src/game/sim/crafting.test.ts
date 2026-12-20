import { describe, expect, it } from "vitest";
import { canCraft, RECIPES, spendRecipe } from "./crafting";
import type { Inventory } from "./types";

const inventory = (): Inventory => ({ ash: 0, concrete: 0, scrap: 4, wood: 2, fiber: 3, bandages: 0 });

describe("crafting", () => {
  it("spends exactly the listed salvage", () => {
    const items = inventory();
    const recipe = RECIPES.find((entry) => entry.id === "wrench")!;
    expect(canCraft(recipe, items)).toBe(true);
    expect(spendRecipe(recipe, items)).toBe(true);
    expect(items.scrap).toBe(0);
    expect(items.wood).toBe(0);
    expect(items.fiber).toBe(3);
  });

  it("never consumes materials for an unaffordable recipe", () => {
    const items = inventory();
    const recipe = RECIPES.find((entry) => entry.id === "armor")!;
    expect(spendRecipe(recipe, items)).toBe(false);
    expect(items).toEqual(inventory());
  });
});
