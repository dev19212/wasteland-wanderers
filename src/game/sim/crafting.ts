import type { Inventory, ItemId } from "./types";

export type Recipe = {
  id: "wrench" | "bandage" | "armor";
  name: string;
  description: string;
  cost: Partial<Record<ItemId, number>>;
};

export const RECIPES: Recipe[] = [
  { id: "wrench", name: "Pipe wrench", description: "A heavy tool. Doubles melee damage and mines faster.", cost: { scrap: 4, wood: 2 } },
  { id: "bandage", name: "Field dressing", description: "Restores 40 health. Select slot 6 or press Q to use.", cost: { fiber: 3 } },
  { id: "armor", name: "Scrap armor", description: "Bolted plates reduce incoming damage by half.", cost: { scrap: 8, fiber: 4 } },
];

export function canCraft(recipe: Recipe, inventory: Inventory): boolean {
  return Object.entries(recipe.cost).every(([item, amount]) => inventory[item as ItemId] >= (amount ?? 0));
}

export function spendRecipe(recipe: Recipe, inventory: Inventory): boolean {
  if (!canCraft(recipe, inventory)) return false;
  for (const [item, amount] of Object.entries(recipe.cost)) {
    inventory[item as ItemId] -= amount ?? 0;
  }
  return true;
}
