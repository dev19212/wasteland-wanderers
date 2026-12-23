import { BufferAttribute, BufferGeometry } from "three";
import { isSolid } from "../sim/blocks";
import { Block } from "../sim/types";
import { CHUNK_SIZE, VoxelWorld } from "../sim/world";

const FACES = [
  { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], shade: 0.9 },
  { n: [-1, 0, 0], v: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], shade: 0.82 },
  { n: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1 },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.62 },
  { n: [0, 0, 1], v: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], shade: 0.88 },
  { n: [0, 0, -1], v: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], shade: 0.76 },
] as const;
const UVS = [[0, 0], [0, 1], [1, 1], [1, 0]] as const;

function variation(x: number, y: number, z: number): number {
  const value = Math.sin(x * 17.17 + y * 53.31 + z * 91.73) * 9321.37;
  return 0.9 + (value - Math.floor(value)) * 0.1;
}

export function buildChunkGeometry(world: VoxelWorld, chunkX: number, chunkZ: number): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const startX = chunkX * CHUNK_SIZE;
  const startZ = chunkZ * CHUNK_SIZE;

  for (let z = startZ; z < startZ + CHUNK_SIZE; z += 1) {
    for (let x = startX; x < startX + CHUNK_SIZE; x += 1) {
      for (let y = 0; y < world.height; y += 1) {
        const block = world.get(x, y, z);
        if (block === Block.Air || world.isArchitecturalCell(x, y, z)) continue;
        for (const face of FACES) {
          const nx = face.n[0];
          const ny = face.n[1];
          const nz = face.n[2];
          const neighbourX = x + nx;
          const neighbourY = y + ny;
          const neighbourZ = z + nz;
          const neighbour = world.get(neighbourX, neighbourY, neighbourZ);

          // Hidden voxel cells are replaced by separate 3D building meshes.
          // They must not hide the exposed faces of ordinary terrain beside them.
          if (isSolid(neighbour) && !world.isArchitecturalCell(neighbourX, neighbourY, neighbourZ)) continue;

          const base = positions.length / 3;
          const tile = block;
          const tileX = tile % 4;
          const tileY = Math.floor(tile / 4);
          const inset = 0.025;
          const shade = face.shade * variation(x, y, z);
          for (let vertex = 0; vertex < 4; vertex += 1) {
            const point = face.v[vertex] ?? face.v[0];
            positions.push(x + point[0], y + point[1], z + point[2]);
            normals.push(nx, ny, nz);
            const uv = UVS[vertex] ?? UVS[0];
            const u = (tileX + inset + uv[0] * (1 - inset * 2)) / 4;
            const v = 1 - (tileY + inset + uv[1] * (1 - inset * 2)) / 4;
            uvs.push(u, v);
            colors.push(shade, shade, shade);
          }
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
