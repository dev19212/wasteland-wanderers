import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, InstancedMesh, Matrix4, Object3D, Points, PointsMaterial } from "three";
import { Block } from "../sim/types";
import type { VoxelWorld } from "../sim/world";

function random(index: number, salt: number): number {
  const n = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function Details({ world }: { world: VoxelWorld }) {
  const rubble = useRef<InstancedMesh>(null);
  const scrub = useRef<InstancedMesh>(null);
  const dust = useRef<Points>(null);
  const rubbleCount = 220;
  const scrubCount = 160;
  const dummy = useMemo(() => new Object3D(), []);
  const dustGeometry = useMemo(() => {
    const geometry = new BufferGeometry();
    const positions = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i += 1) {
      positions[i * 3] = random(i, 1) * 64;
      positions[i * 3 + 1] = 7 + random(i, 2) * 12;
      positions[i * 3 + 2] = random(i, 3) * 64;
    }
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    return geometry;
  }, []);
  const dustMaterial = useMemo(() => new PointsMaterial({ color: "#dbc598", size: 0.055, transparent: true, opacity: 0.42, depthWrite: false }), []);

  useLayoutEffect(() => {
    for (let i = 0; i < rubbleCount; i += 1) {
      const x = 2 + random(i, 7) * 60;
      const z = 2 + random(i, 8) * 60;
      const y = world.surfaceY(Math.floor(x), Math.floor(z));
      dummy.position.set(x, y + 0.07, z);
      dummy.rotation.set(random(i, 9), random(i, 10) * Math.PI, random(i, 11));
      const scale = 0.08 + random(i, 12) * 0.2;
      dummy.scale.set(scale * 1.5, scale, scale);
      dummy.updateMatrix();
      rubble.current?.setMatrixAt(i, dummy.matrix);
    }
    if (rubble.current) rubble.current.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < scrubCount; i += 1) {
      const x = 2 + random(i, 17) * 60;
      const z = 2 + random(i, 18) * 60;
      const y = world.surfaceY(Math.floor(x), Math.floor(z));
      dummy.position.set(x, y + 0.2, z);
      dummy.rotation.set(0, random(i, 19) * Math.PI, (random(i, 20) - 0.5) * 0.25);
      const scale = 0.5 + random(i, 21) * 0.7;
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      scrub.current?.setMatrixAt(i, dummy.matrix);
    }
    if (scrub.current) scrub.current.instanceMatrix.needsUpdate = true;
  }, [world, dummy]);

  useFrame((_, delta) => {
    if (dust.current) dust.current.rotation.y += Math.min(delta, 0.05) * 0.004;
  });

  return (
    <group>
      <instancedMesh ref={rubble} args={[undefined, undefined, rubbleCount]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#5f5c52" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={scrub} args={[undefined, undefined, scrubCount]}>
        <coneGeometry args={[0.14, 0.55, 3]} />
        <meshStandardMaterial color="#777344" roughness={1} flatShading />
      </instancedMesh>
      <points ref={dust} geometry={dustGeometry} material={dustMaterial} frustumCulled={false} />
      <mesh position={[32.5, 7.02, 32.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4.6, 3.2]} />
        <meshStandardMaterial color="#4e4a3e" roughness={1} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>
      <mesh position={[32.5, world.surfaceY(32, 32) + 0.04, 32.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.5, 0.58, 32]} />
        <meshBasicMaterial color="#c7944e" transparent opacity={0.65} depthWrite={false} />
      </mesh>
      <mesh position={[32.5, world.surfaceY(32, 32) + 0.1, 32.5]}>
        <boxGeometry args={[0.12, 0.12, 0.12]} />
        <meshStandardMaterial color={Block.Crate === 6 ? "#e6ad55" : "#ffffff"} emissive="#b56c28" emissiveIntensity={2} />
      </mesh>
    </group>
  );
}
