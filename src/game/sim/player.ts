import { isSolid } from "./blocks";
import type { InputState, PlayerState, Vec3 } from "./types";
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

function overlapsPlayer(position: Vec3, collider: StaticCollider): boolean {
  return position.x + RADIUS > collider.minX
    && position.x - RADIUS < collider.maxX
    && position.y + HEIGHT > collider.minY
    && position.y < collider.maxY
    && position.z + RADIUS > collider.minZ
    && position.z - RADIUS < collider.maxZ;
}

const staticColliderCache = new WeakMap<VoxelWorld, StaticCollider[]>();

function collidesWithStaticProps(world: VoxelWorld, position: Vec3): boolean {
  let colliders = staticColliderCache.get(world);
  if (!colliders) {
    const truckY = world.surfaceY(23, 32);
    const fenceOneY = world.surfaceY(27, 12);
    const fenceTwoY = world.surfaceY(37, 48);
    const barrelOneY = world.surfaceY(29, 29);
    const barrelTwoY = world.surfaceY(35, 36);
    colliders = [
    // Pickup: approximately 6.5 long, 2.2 wide and 2.5 high.
    { minX: 19.75, maxX: 26.25, minY: truckY, maxY: truckY + 2.75, minZ: 30.9, maxZ: 33.1 },
    // Fence panels are short 8- and 7-unit sections, aligned along the Z axis.
    { minX: 26.82, maxX: 27.18, minY: fenceOneY, maxY: fenceOneY + 1.9, minZ: 7.9, maxZ: 16.1 },
    { minX: 36.82, maxX: 37.18, minY: fenceTwoY, maxY: fenceTwoY + 1.9, minZ: 44.4, maxZ: 51.6 },
    // Rusted barrels.
    { minX: 28.58, maxX: 29.42, minY: barrelOneY, maxY: barrelOneY + 0.96, minZ: 28.58, maxZ: 29.42 },
    { minX: 34.58, maxX: 35.42, minY: barrelTwoY, maxY: barrelTwoY + 0.96, minZ: 35.58, maxZ: 36.42 },
    ];
    staticColliderCache.set(world, colliders);
  }
  return colliders.some((collider) => overlapsPlayer(position, collider));
}

export function collides(world: VoxelWorld, position: Vec3): boolean {
  if (collidesWithStaticProps(world, position)) return true;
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
