import { isSolid } from "./blocks";
import type { InputState, PlayerState, Vec3 } from "./types";
import { BARREL_PLACEMENTS, FENCE_PLACEMENTS, PICKUP_PLACEMENTS } from "./staticProps";
import type { VoxelWorld } from "./world";

export const PLAYER_SPEED = 4.8;
export const SPRINT_SPEED = 7;
export const GRAVITY = 22;
export const JUMP_SPEED = 8.2;
const HEIGHT = 1.75;
const RADIUS = 0.29;
const GROUND_ACCELERATION = 28;
const AIR_ACCELERATION = 10;
const GROUND_FRICTION = 22;
const MAX_COLLISION_STEP = 0.2;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER_TIME = 0.14;

export function createPlayer(world: VoxelWorld): PlayerState {
  return {
    position: { x: 32.5, y: world.surfaceY(32, 38) + 0.02, z: 38.5 },
    velocityX: 0,
    velocityY: 0,
    velocityZ: 0,
    jumpBufferTime: 0,
    coyoteTime: 0,
    yaw: 0,
    pitch: -0.08,
    grounded: false,
    health: 100,
  };
}

type StaticCollider = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };

function overlapsCapsule(position: Vec3, radius: number, height: number, collider: StaticCollider): boolean {
  const closestX = Math.max(collider.minX, Math.min(position.x, collider.maxX));
  const closestZ = Math.max(collider.minZ, Math.min(position.z, collider.maxZ));
  const dx = position.x - closestX;
  const dz = position.z - closestZ;
  return dx * dx + dz * dz < radius * radius
    && position.y + height > collider.minY
    && position.y < collider.maxY;
}

const staticColliderCache = new WeakMap<VoxelWorld, StaticCollider[]>();

function getStaticPropColliders(world: VoxelWorld): StaticCollider[] {
  const cached = staticColliderCache.get(world);
  if (cached) return cached;

  const colliders: StaticCollider[] = [
    ...PICKUP_PLACEMENTS.map(({ x, z }) => {
      const groundY = world.surfaceY(x, z);
      return {
        minX: x - 3.25, maxX: x + 3.25,
        minY: groundY, maxY: groundY + 2.7,
        minZ: z - 1.15, maxZ: z + 1.15,
      };
    }),
    ...FENCE_PLACEMENTS.map(({ x, z, length, rotation }) => {
      const groundY = world.surfaceY(x, z);
      const runsAlongZ = Math.abs(Math.sin(rotation)) > 0.5;
      const halfX = runsAlongZ ? 0.22 : length / 2 + 0.12;
      const halfZ = runsAlongZ ? length / 2 + 0.12 : 0.22;
      return {
        minX: x - halfX, maxX: x + halfX,
        minY: groundY, maxY: groundY + 1.9,
        minZ: z - halfZ, maxZ: z + halfZ,
      };
    }),
    ...BARREL_PLACEMENTS.map(({ x, z }) => {
      const groundY = world.surfaceY(x, z);
      return {
        minX: x - 0.42, maxX: x + 0.42,
        minY: groundY, maxY: groundY + 0.96,
        minZ: z - 0.42, maxZ: z + 0.42,
      };
    }),
  ];
  staticColliderCache.set(world, colliders);
  return colliders;
}

/** Shared collision test for the player and AI, using a horizontal capsule approximation. */
export function isBlockedByStaticProps(
  world: VoxelWorld,
  position: Vec3,
  radius = RADIUS,
  height = HEIGHT,
): boolean {
  return getStaticPropColliders(world).some((collider) => overlapsCapsule(position, radius, height, collider));
}
export function collides(world: VoxelWorld, position: Vec3): boolean {
  if (isBlockedByStaticProps(world, position)) return true;
  const minX = Math.floor(position.x - RADIUS);
  const maxX = Math.floor(position.x + RADIUS);
  const minY = Math.floor(position.y + 0.02);
  const maxY = Math.floor(position.y + HEIGHT - 0.02);
  const minZ = Math.floor(position.z - RADIUS);
  const maxZ = Math.floor(position.z + RADIUS);
  for (let y = minY; y <= maxY; y += 1) {
    for (let z = minZ; z <= maxZ; z += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        if (isSolid(world.get(x, y, z))) return true;
      }
    }
  }
  return false;
}

/** Move in small increments so fast movement cannot skip through thin block walls. */
function moveAxis(world: VoxelWorld, position: Vec3, axis: "x" | "y" | "z", amount: number): boolean {
  if (amount === 0) return false;
  const steps = Math.max(1, Math.ceil(Math.abs(amount) / MAX_COLLISION_STEP));
  const increment = amount / steps;
  let collided = false;

  for (let i = 0; i < steps; i += 1) {
    position[axis] += increment;
    if (collides(world, position)) {
      position[axis] -= increment;
      collided = true;
      break;
    }
  }
  return collided;
}

function approach(current: number, target: number, maxChange: number): number {
  if (current < target) return Math.min(current + maxChange, target);
  return Math.max(current - maxChange, target);
}

export function stepPlayer(player: PlayerState, input: InputState, world: VoxelWorld, dt: number): void {
  const step = Math.min(dt, 0.05);
  player.yaw -= input.yawDelta * 0.0022;
  player.pitch = Math.max(-Math.PI / 2 + 0.02, Math.min(Math.PI / 2 - 0.02, player.pitch - input.pitchDelta * 0.0022));

  const length = Math.hypot(input.forward, input.strafe) || 1;
  const forward = input.forward / Math.max(1, length);
  const strafe = input.strafe / Math.max(1, length);
  const speed = input.sprint ? SPRINT_SPEED : PLAYER_SPEED;
  const targetX = (-Math.sin(player.yaw) * forward + Math.cos(player.yaw) * strafe) * speed;
  const targetZ = (-Math.cos(player.yaw) * forward - Math.sin(player.yaw) * strafe) * speed;

  // Ground movement accelerates quickly; air movement has gentler steering.
  if (Math.abs(forward) + Math.abs(strafe) > 0) {
    const acceleration = player.grounded ? GROUND_ACCELERATION : AIR_ACCELERATION;
    player.velocityX = approach(player.velocityX, targetX, acceleration * step);
    player.velocityZ = approach(player.velocityZ, targetZ, acceleration * step);
  } else if (player.grounded) {
    player.velocityX = approach(player.velocityX, 0, GROUND_FRICTION * step);
    player.velocityZ = approach(player.velocityZ, 0, GROUND_FRICTION * step);
  } else {
    // A little air resistance prevents completely uncontrolled drifting.
    player.velocityX = approach(player.velocityX, 0, AIR_ACCELERATION * 0.12 * step);
    player.velocityZ = approach(player.velocityZ, 0, AIR_ACCELERATION * 0.12 * step);
  }

  if (moveAxis(world, player.position, "x", player.velocityX * step)) player.velocityX = 0;
  if (moveAxis(world, player.position, "z", player.velocityZ * step)) player.velocityZ = 0;

  if (player.grounded) player.coyoteTime = COYOTE_TIME;
  else player.coyoteTime = Math.max(0, player.coyoteTime - step);

  if (input.jump) player.jumpBufferTime = JUMP_BUFFER_TIME;
  else player.jumpBufferTime = Math.max(0, player.jumpBufferTime - step);

  if (player.jumpBufferTime > 0 && player.coyoteTime > 0) {
    player.velocityY = JUMP_SPEED;
    player.grounded = false;
    player.coyoteTime = 0;
    player.jumpBufferTime = 0;
  }

  player.velocityY = Math.max(-28, player.velocityY - GRAVITY * step);
  player.grounded = false;
  const hit = moveAxis(world, player.position, "y", player.velocityY * step);
  if (hit) {
    if (player.velocityY < 0) player.grounded = true;
    player.velocityY = 0;
  }
}
