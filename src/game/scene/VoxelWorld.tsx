import { useEffect, useMemo } from "react";
import type { MeshStandardMaterial, Texture } from "three";
import { CHUNK_SIZE, VoxelWorld as World } from "../sim/world";
import { buildChunkGeometry } from "./voxelGeometry";

function Chunk({ world, chunkX, chunkZ, material }: { world: World; chunkX: number; chunkZ: number; material: MeshStandardMaterial }) {
  const chunksPerSide = world.size / CHUNK_SIZE;
  const version = world.chunkVersions[chunkX + chunkZ * chunksPerSide] ?? 0;
  const geometry = useMemo(() => buildChunkGeometry(world, chunkX, chunkZ), [world, chunkX, chunkZ, version]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
}

export function VoxelWorld({ world, material }: { world: World; material: MeshStandardMaterial }) {
  const chunksPerSide = world.size / CHUNK_SIZE;
  const chunks = Array.from({ length: chunksPerSide * chunksPerSide }, (_, index) => ({
    x: index % chunksPerSide,
    z: Math.floor(index / chunksPerSide),
  }));
  return (
    <group>
      {chunks.map((chunk) => <Chunk key={`${chunk.x}-${chunk.z}`} world={world} chunkX={chunk.x} chunkZ={chunk.z} material={material} />)}
    </group>
  );
}

export function disposeTexture(texture: Texture): void {
  texture.dispose();
}
