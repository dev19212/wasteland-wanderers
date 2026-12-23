import { useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { MeshStandardMaterial, Texture } from "three";
import { CHUNK_SIZE, VoxelWorld as World } from "../sim/world";
import type { PlayerState } from "../sim/types";
import { buildChunkGeometry } from "./voxelGeometry";

// Five 10x10 chunks form a 50x50 block loading window.
const VIEW_DISTANCE_CHUNKS = 2;

function Chunk({ world, chunkX, chunkZ, material }: { world: World; chunkX: number; chunkZ: number; material: MeshStandardMaterial }) {
  const version = world.getChunkVersion(chunkX, chunkZ);
  const geometry = useMemo(() => buildChunkGeometry(world, chunkX, chunkZ), [world, chunkX, chunkZ, version]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} receiveShadow />;
}

export function VoxelWorld({ world, material, player }: { world: World; material: MeshStandardMaterial; player: PlayerState }) {
  const [center, setCenter] = useState(() => ({
    x: Math.floor(player.position.x / CHUNK_SIZE),
    z: Math.floor(player.position.z / CHUNK_SIZE),
  }));

  // Only update the visible chunk list when the player crosses a chunk boundary.
  useFrame(() => {
    const x = Math.floor(player.position.x / CHUNK_SIZE);
    const z = Math.floor(player.position.z / CHUNK_SIZE);
    setCenter((current) => current.x === x && current.z === z ? current : { x, z });
  });

  const chunks = useMemo(() => {
    const visible = [];
    for (let z = center.z - VIEW_DISTANCE_CHUNKS; z <= center.z + VIEW_DISTANCE_CHUNKS; z += 1) {
      for (let x = center.x - VIEW_DISTANCE_CHUNKS; x <= center.x + VIEW_DISTANCE_CHUNKS; x += 1) {
        visible.push({ x, z });
      }
    }
    return visible;
  }, [center]);

  return (
    <group>
      {chunks.map((chunk) => (
        <Chunk key={`${chunk.x},${chunk.z}`} world={world} chunkX={chunk.x} chunkZ={chunk.z} material={material} />
      ))}
    </group>
  );
}

export function disposeTexture(texture: Texture): void {
  texture.dispose();
}
