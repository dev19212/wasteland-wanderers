export type PickupPlacement = { x: number; z: number };
export type FencePlacement = { x: number; z: number; length: number; rotation: number };
export type BarrelPlacement = { x: number; z: number; rotation: number };

// Shared by rendering and collision so every visible prop has a matching collider.
export const PICKUP_PLACEMENTS: PickupPlacement[] = [
  { x: 23, z: 32 },
  { x: 9, z: 32 },
  { x: 53, z: 32 },
];

export const FENCE_PLACEMENTS: FencePlacement[] = [
  { x: 27, z: 12, length: 8, rotation: Math.PI / 2 },
  { x: 37, z: 48, length: 7, rotation: Math.PI / 2 },
  { x: 12, z: 25, length: 8, rotation: 0 },
  { x: 49, z: 25, length: 8, rotation: 0 },
  { x: 25, z: 49, length: 7, rotation: Math.PI / 2 },
  { x: 39, z: 15, length: 7, rotation: Math.PI / 2 },
];

export const BARREL_PLACEMENTS: BarrelPlacement[] = [
  { x: 29, z: 29, rotation: 0.08 },
  { x: 35, z: 36, rotation: -0.12 },
  { x: 8, z: 25, rotation: 0.18 },
  { x: 18, z: 36, rotation: -0.2 },
  { x: 45, z: 26, rotation: 0.12 },
  { x: 56, z: 38, rotation: -0.16 },
  { x: 28, z: 53, rotation: 0.1 },
  { x: 39, z: 9, rotation: -0.14 },
];
