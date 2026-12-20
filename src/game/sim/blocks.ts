import { Block, type BlockId, type ItemId } from "./types";

export type BlockDefinition = {
  name: string;
  item?: ItemId;
  hardness: number;
  color: string;
};

const DEFINITIONS: Record<number, BlockDefinition> = {
  [Block.Air]: { name: "Air", hardness: 0, color: "#000000" },
  [Block.Ash]: { name: "Ash soil", item: "ash", hardness: 0.35, color: "#777165" },
  [Block.Dirt]: { name: "Packed earth", item: "ash", hardness: 0.45, color: "#62564a" },
  [Block.Concrete]: { name: "Ruined concrete", item: "concrete", hardness: 0.85, color: "#8b8980" },
  [Block.Scrap]: { name: "Rusted scrap", item: "scrap", hardness: 0.7, color: "#87513b" },
  [Block.Wood]: { name: "Dead timber", item: "wood", hardness: 0.55, color: "#5d4b39" },
  [Block.Crate]: { name: "Supply cache", hardness: 0.3, color: "#a47a3c" },
  [Block.Fiber]: { name: "Brittlebrush", item: "fiber", hardness: 0.2, color: "#7c7848" },
  [Block.Bedrock]: { name: "Old foundation", hardness: Number.POSITIVE_INFINITY, color: "#292b28" },
};

export function blockDefinition(id: BlockId): BlockDefinition {
  return DEFINITIONS[id] ?? DEFINITIONS[Block.Air]!;
}

export function isSolid(id: BlockId): boolean {
  return id !== Block.Air && id !== Block.Fiber;
}

export const HOTBAR: Array<{ label: string; item?: ItemId; block?: BlockId; color: string }> = [
  { label: "Salvage tool", color: "#b8b1a1" },
  { label: "Concrete", item: "concrete", block: Block.Concrete, color: "#8b8980" },
  { label: "Scrap wall", item: "scrap", block: Block.Scrap, color: "#87513b" },
  { label: "Timber", item: "wood", block: Block.Wood, color: "#5d4b39" },
  { label: "Ash block", item: "ash", block: Block.Ash, color: "#777165" },
  { label: "Bandage", item: "bandages", color: "#c8bfa6" },
];
