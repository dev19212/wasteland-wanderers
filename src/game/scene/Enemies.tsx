import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BoxGeometry, InstancedMesh, MeshStandardMaterial, Object3D } from "three";
import type { AfterfallGame } from "../sim/AfterfallGame";

type Part = { position: [number, number, number]; scale: [number, number, number] };
const PARTS: Record<string, Part[]> = {
  cloth: [
    { position: [0, 1.12, 0], scale: [0.62, 0.72, 0.34] },
    { position: [-0.17, 0.42, 0], scale: [0.23, 0.76, 0.28] },
    { position: [0.17, 0.42, 0], scale: [0.23, 0.76, 0.28] },
  ],
  skin: [{ position: [0, 1.73, 0], scale: [0.48, 0.48, 0.46] }],
  rag: [
    { position: [-0.43, 1.1, 0], scale: [0.2, 0.78, 0.22] },
    { position: [0.43, 1.1, 0], scale: [0.2, 0.78, 0.22] },
  ],
  eye: [{ position: [0, 1.77, 0.238], scale: [0.28, 0.055, 0.018] }],
};

export function Enemies({ game }: { game: AfterfallGame }) {
  const meshes = useRef<Record<string, InstancedMesh | null>>({});
  const parent = useMemo(() => new Object3D(), []);
  const dummy = useMemo(() => new Object3D(), []);
  const box = useMemo(() => new BoxGeometry(1, 1, 1), []);
  const materials = useMemo(() => ({
    skin: new MeshStandardMaterial({ color: "#999b76", roughness: 1 }),
    cloth: new MeshStandardMaterial({ color: "#555f4c", roughness: 1 }),
    rag: new MeshStandardMaterial({ color: "#87725a", roughness: 1 }),
    eye: new MeshStandardMaterial({ color: "#d8a04c", emissive: "#d8a04c", emissiveIntensity: 1.4 }),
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
        parent.position.set(enemy.position.x, enemy.position.y, enemy.position.z);
        parent.rotation.set(0, enemy.yaw, Math.sin(game.elapsed * 6 + enemy.id) * 0.045);
        parent.scale.setScalar(enemy.alive ? 1 : 0);
        parent.updateMatrix();
        for (const part of parts) {
          dummy.position.set(...part.position);
          dummy.scale.set(...part.scale);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          dummy.matrix.premultiply(parent.matrix);
          mesh.setMatrixAt(index++, dummy.matrix);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return <group>{Object.entries(PARTS).map(([name, parts]) => (
    <instancedMesh key={name} ref={(node) => { meshes.current[name] = node; }}
      args={[box, materials[name as keyof typeof materials], game.enemies.length * parts.length]}
      castShadow={name !== "eye"} frustumCulled={false} />
  ))}</group>;
}
