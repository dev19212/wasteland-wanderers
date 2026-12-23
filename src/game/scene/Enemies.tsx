import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BoxGeometry, InstancedMesh, MeshStandardMaterial, Object3D } from "three";
import type { AfterfallGame } from "../sim/AfterfallGame";

type Part = {
  position: [number, number, number];
  scale: [number, number, number];
  rotation?: [number, number, number];
};

// A chunkier, more readable wasteland zombie built from voxel-style pieces.
const PARTS: Record<string, Part[]> = {
  cloth: [
    // Torn jacket and shoulder panels
    { position: [0, 1.08, 0], scale: [0.62, 0.72, 0.36] },
    { position: [-0.29, 1.31, 0], scale: [0.22, 0.25, 0.4], rotation: [0, 0, -0.12] },
    { position: [0.29, 1.31, 0], scale: [0.22, 0.25, 0.4], rotation: [0, 0, 0.12] },
    // Uneven, ragged trouser legs
    { position: [-0.17, 0.43, 0], scale: [0.24, 0.76, 0.29], rotation: [0, 0, -0.035] },
    { position: [0.17, 0.43, 0], scale: [0.24, 0.76, 0.29], rotation: [0, 0, 0.035] },
  ],
  skin: [
    // Neck, oversized head and exposed hands
    { position: [0, 1.48, 0], scale: [0.24, 0.25, 0.25] },
    { position: [0, 1.78, 0], scale: [0.48, 0.49, 0.44] },
    { position: [-0.49, 0.69, 0.015], scale: [0.2, 0.22, 0.2] },
    { position: [0.49, 0.69, 0.015], scale: [0.2, 0.22, 0.2] },
  ],
  rag: [
    // Long, slightly crooked sleeves and lower arms
    { position: [-0.43, 1.13, 0], scale: [0.22, 0.62, 0.25], rotation: [0, 0, -0.2] },
    { position: [0.43, 1.13, 0], scale: [0.22, 0.62, 0.25], rotation: [0, 0, 0.2] },
    { position: [-0.43, 0.84, 0.015], scale: [0.19, 0.3, 0.22], rotation: [0, 0, -0.1] },
    { position: [0.43, 0.84, 0.015], scale: [0.19, 0.3, 0.22], rotation: [0, 0, 0.1] },
  ],
  bone: [
    // A few pale, exposed details break up the silhouette
    { position: [-0.23, 1.13, 0.19], scale: [0.12, 0.1, 0.035], rotation: [0, 0, -0.3] },
    { position: [0.25, 0.99, 0.19], scale: [0.1, 0.14, 0.035], rotation: [0, 0, 0.25] },
  ],
  wound: [
    { position: [0.12, 1.17, 0.187], scale: [0.19, 0.12, 0.025], rotation: [0, 0, -0.25] },
    { position: [-0.13, 1.76, 0.224], scale: [0.1, 0.07, 0.025] },
  ],
  mouth: [
    { position: [0, 1.62, 0.222], scale: [0.2, 0.07, 0.025] },
  ],
  eye: [
    { position: [-0.12, 1.82, 0.224], scale: [0.075, 0.055, 0.025] },
    { position: [0.12, 1.82, 0.224], scale: [0.075, 0.055, 0.025] },
  ],
};

export function Enemies({ game }: { game: AfterfallGame }) {
  const meshes = useRef<Record<string, InstancedMesh | null>>({});
  const parent = useMemo(() => new Object3D(), []);
  const dummy = useMemo(() => new Object3D(), []);
  const box = useMemo(() => new BoxGeometry(1, 1, 1), []);
  const materials = useMemo(() => ({
    skin: new MeshStandardMaterial({ color: "#858b68", roughness: 1 }),
    cloth: new MeshStandardMaterial({ color: "#424d3d", roughness: 1 }),
    rag: new MeshStandardMaterial({ color: "#76634e", roughness: 1 }),
    bone: new MeshStandardMaterial({ color: "#b4aa88", roughness: 1 }),
    wound: new MeshStandardMaterial({ color: "#633b35", roughness: 1 }),
    mouth: new MeshStandardMaterial({ color: "#211b19", roughness: 1 }),
    eye: new MeshStandardMaterial({
      color: "#e5a343",
      emissive: "#e5a343",
      emissiveIntensity: 1.8,
      roughness: 0.35,
    }),
  }), []);

  useEffect(() => () => {
    box.dispose();
    Object.values(materials).forEach((material) => material.dispose());
  }, [box, materials]);

  useFrame(() => {
    for (const [name, parts] of Object.entries(PARTS)) {
      const mesh = meshes.current[name];
      if (!mesh) continue;

      let index = 0;
      for (const enemy of game.enemies) {
        const sway = Math.sin(game.elapsed * 5 + enemy.id) * 0.035;
        parent.position.set(enemy.position.x, enemy.position.y, enemy.position.z);
        parent.rotation.set(0, enemy.yaw, sway);
        parent.scale.setScalar(enemy.alive ? 1 : 0);
        parent.updateMatrix();

        for (const part of parts) {
          dummy.position.set(...part.position);
          dummy.scale.set(...part.scale);
          dummy.rotation.set(...(part.rotation ?? [0, 0, 0]));
          dummy.updateMatrix();
          dummy.matrix.premultiply(parent.matrix);
          mesh.setMatrixAt(index++, dummy.matrix);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {Object.entries(PARTS).map(([name, parts]) => (
        <instancedMesh
          key={name}
          ref={(node) => { meshes.current[name] = node; }}
          args={[box, materials[name as keyof typeof materials], game.enemies.length * parts.length]}
          castShadow={name !== "eye"}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
