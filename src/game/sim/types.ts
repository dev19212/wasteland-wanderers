export type Vec3 = { x: number; y: number; z: number };

export const Block = {
  Air: 0,
  Ash: 1,
  Dirt: 2,
  Concrete: 3,
  Scrap: 4,
  Wood: 5,
  Crate: 6,
  Fiber: 7,
  Bedrock: 8,
} as const;

export type BlockId = (typeof Block)[keyof typeof Block];
export type ItemId = "ash" | "concrete" | "scrap" | "wood" | "fiber" | "bandages";
export type GameMode = "menu" | "playing" | "paused" | "dead";

export type Inventory = Record<ItemId, number>;

export type PlayerState = {
  position: Vec3;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  jumpBufferTime: number;
  coyoteTime: number;
  yaw: number;
  pitch: number;
  grounded: boolean;
  health: number;
};

export type EnemyState = {
  id: number;
  position: Vec3;
  health: number;
  alive: boolean;
  yaw: number;
  attackCooldown: number;
  hitFlash: number;
};

export type BlockTarget = {
  x: number;
  y: number;
  z: number;
  placeX: number;
  placeY: number;
  placeZ: number;
  block: BlockId;
  key: string;
};

export type InputState = {
  forward: number;
  strafe: number;
  sprint: boolean;
  jump: boolean;
  primaryHeld: boolean;
  primaryPressed: boolean;
  secondaryPressed: boolean;
  yawDelta: number;
  pitchDelta: number;
};

export type GameStats = {
  blocksMined: number;
  blocksPlaced: number;
  enemiesDefeated: number;
  scrapSalvaged: number;
};

export type GameSnapshot = {
  mode: GameMode;
  crafting: boolean;
  health: number;
  inventory: Inventory;
  selectedSlot: number;
  hasWrench: boolean;
  hasArmor: boolean;
  targetName: string;
  miningProgress: number;
  message: string;
  elapsed: number;
  yaw: number;
  stats: GameStats;
  nearbyEnemies: number;
};

export type GameEvent =
  | { type: "mine" | "place" | "hit" | "hurt" | "craft" | "heal" }
  | { type: "defeat"; position: Vec3 };

export const emptyInput = (): InputState => ({
  forward: 0,
  strafe: 0,
  sprint: false,
  jump: false,
  primaryHeld: false,
  primaryPressed: false,
  secondaryPressed: false,
  yawDelta: 0,
  pitchDelta: 0,
});
