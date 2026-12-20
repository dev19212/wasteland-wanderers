import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, Group, MeshStandardMaterial } from "three";
import type { AfterfallGame } from "../sim/AfterfallGame";

export function Enemies({ game }: { game: AfterfallGame }) {
  const groups = useRef<Array<Group | null>>([]);
  const box = useMemo(() => new BoxGeometry(1, 1, 1), []);
  const materials = useMemo(() => ({
    skin: new MeshStandardMaterial({ color: new Color("#77765b"), roughness: 1 }),
    cloth: new MeshStandardMaterial({ color: new Color("#373d35"), roughness: 1 }),
    rag: new MeshStandardMaterial({ color: new Color("#655444"), roughness: 1 }),
    eye: new MeshStandardMaterial({ color: new Color("#d8a04c"), emissive: new Color("#d8a04c"), emissiveIntensity: 1.4 }),
  }), []);
  useEffect(() => () => {
    box.dispose();
    Object.values(materials).forEach((material) => material.dispose());
  }, [box, materials]);

  useFrame(() => {
    for (const enemy of game.enemies) {
      const group = groups.current[enemy.id];
      if (!group) continue;
      group.visible = enemy.alive;
      group.position.set(enemy.position.x, enemy.position.y, enemy.position.z);
      group.rotation.y = enemy.yaw;
      const stride = Math.sin(game.elapsed * 6 + enemy.id) * 0.045;
      group.rotation.z = stride;
      const pulse = 1 + enemy.hitFlash * 0.7;
      group.scale.set(pulse, 1 / pulse, pulse);
    }
  });

  return (
    <group>
      {game.enemies.map((enemy) => (
        <group key={enemy.id} ref={(node) => { groups.current[enemy.id] = node; }}>
          <mesh geometry={box} material={materials.cloth} position={[0, 1.12, 0]} scale={[0.62, 0.72, 0.34]} castShadow />
          <mesh geometry={box} material={materials.skin} position={[0, 1.73, 0]} scale={[0.48, 0.48, 0.46]} castShadow />
          <mesh geometry={box} material={materials.rag} position={[-0.43, 1.1, 0]} scale={[0.2, 0.78, 0.22]} rotation={[0, 0, -0.12]} castShadow />
          <mesh geometry={box} material={materials.rag} position={[0.43, 1.1, 0]} scale={[0.2, 0.78, 0.22]} rotation={[0, 0, 0.12]} castShadow />
          <mesh geometry={box} material={materials.cloth} position={[-0.17, 0.42, 0]} scale={[0.23, 0.76, 0.28]} castShadow />
          <mesh geometry={box} material={materials.cloth} position={[0.17, 0.42, 0]} scale={[0.23, 0.76, 0.28]} castShadow />
          <mesh geometry={box} material={materials.eye} position={[0, 1.77, 0.238]} scale={[0.28, 0.055, 0.018]} />
        </group>
      ))}
    </group>
  );
}
