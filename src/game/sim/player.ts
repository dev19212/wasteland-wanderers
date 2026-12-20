import { isSolid } from "./blocks";
import type { InputState, PlayerState, Vec3 } from "./types";
import type { VoxelWorld } from "./world";

export const PLAYER_SPEED = 4.8;
export const SPRINT_SPEED = 7;
export const GRAVITY = 22;
export const JUMP_SPEED = 8.2;
const HEIGHT = 1.75;
const RADIUS = 0.29;

export function createPlayer(world: VoxelWorld): PlayerState {
  return {
    position: { x: 32.5, y: world.surfaceY(32, 38) + 0.02, z: 38.5 },
    velocityY: 0,
    yaw: 0,
    pitch: -0.08,
    grounded: false,
    health: 100,
  };
}

export function collides(world: VoxelWorld, position: Vec3): boolean {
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

function moveAxis(world: VoxelWorld, position: Vec3, axis: "x" | "y" | "z", amount: number): boolean {
  position[axis] += amount;
  if (!collides(world, position)) return false;
  position[axis] -= amount;
  return true;
}

export function stepPlayer(player: PlayerState, input: InputState, world: VoxelWorld, dt: number): void {
  player.yaw -= input.yawDelta * 0.0022;
  player.pitch = Math.max(-Math.PI / 2 + 0.02, Math.min(Math.PI / 2 - 0.02, player.pitch - input.pitchDelta * 0.0022));

  const length = Math.hypot(input.forward, input.strafe) || 1;
  const forward = input.forward / Math.max(1, length);
  const strafe = input.strafe / Math.max(1, length);
  const speed = input.sprint ? SPRINT_SPEED : PLAYER_SPEED;
  const dx = (-Math.sin(player.yaw) * forward + Math.cos(player.yaw) * strafe) * speed * dt;
  const dz = (-Math.cos(player.yaw) * forward - Math.sin(player.yaw) * strafe) * speed * dt;
  moveAxis(world, player.position, "x", dx);
  moveAxis(world, player.position, "z", dz);

  if (input.jump && player.grounded) {
    player.velocityY = JUMP_SPEED;
    player.grounded = false;
  }
  player.velocityY = Math.max(-28, player.velocityY - GRAVITY * dt);
  player.grounded = false;
  const hit = moveAxis(world, player.position, "y", player.velocityY * dt);
  if (hit) {
    if (player.velocityY < 0) player.grounded = true;
    player.velocityY = 0;
  }
  player.position.x = Math.max(0.4, Math.min(world.size - 0.4, player.position.x));
  player.position.z = Math.max(0.4, Math.min(world.size - 0.4, player.position.z));
}
