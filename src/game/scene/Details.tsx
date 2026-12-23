import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, InstancedMesh, Matrix4, Object3D, Points, PointsMaterial } from "three";
import { Block } from "../sim/types";
import type { VoxelWorld } from "../sim/world";

function random(index: number, salt: number): number {
  const n = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function RustedPickup({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Chassis and rusted body */}
      <mesh position={[0, 0.82, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.1, 0.62, 1.9]} />
        <meshStandardMaterial color="#75432d" roughness={0.92} metalness={0.28} />
      </mesh>
      <mesh position={[2.05, 1.18, 0]} castShadow>
        <boxGeometry args={[1.85, 0.34, 1.86]} />
        <meshStandardMaterial color="#925638" roughness={0.9} metalness={0.22} />
      </mesh>
      {/* Open, battered pickup bed */}
      <mesh position={[-2.05, 1.22, 0]} castShadow>
        <boxGeometry args={[1.75, 0.12, 1.55]} />
        <meshStandardMaterial color="#3c3028" roughness={1} />
      </mesh>
      {[-2.9, -1.2].map((x) => (
        <group key={x} position={[x, 1.52, 0]}>
          <mesh position={[0, 0, -0.82]} castShadow>
            <boxGeometry args={[0.12, 0.62, 0.12]} />
            <meshStandardMaterial color="#68412e" metalness={0.35} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0, 0.82]} castShadow>
            <boxGeometry args={[0.12, 0.62, 0.12]} />
            <meshStandardMaterial color="#68412e" metalness={0.35} roughness={0.9} />
          </mesh>
        </group>
      ))}
      {/* Cab shell, with missing and broken glass */}
      <mesh position={[0.15, 1.82, 0]} castShadow>
        <boxGeometry args={[2.45, 0.14, 1.9]} />
        <meshStandardMaterial color="#633c2b" roughness={0.95} metalness={0.25} />
      </mesh>
      {[-0.98, 1.28].map((x) => (
        <group key={x} position={[x, 1.83, 0]}>
          <mesh position={[0, 0.48, -0.88]} castShadow>
            <boxGeometry args={[0.13, 1.05, 0.13]} />
            <meshStandardMaterial color="#633c2b" roughness={0.9} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.48, 0.88]} castShadow>
            <boxGeometry args={[0.13, 1.05, 0.13]} />
            <meshStandardMaterial color="#633c2b" roughness={0.9} metalness={0.25} />
          </mesh>
        </group>
      ))}
      <mesh position={[0.15, 2.34, 0]} rotation={[0, 0, -0.08]} castShadow>
        <boxGeometry args={[2.35, 0.12, 1.9]} />
        <meshStandardMaterial color="#4c3429" roughness={1} />
      </mesh>
      <mesh position={[1.35, 2.05, 0]} rotation={[0, 0, -0.28]}>
        <boxGeometry args={[0.07, 0.72, 1.45]} />
        <meshStandardMaterial color="#28383a" transparent opacity={0.48} roughness={0.2} metalness={0.25} />
      </mesh>
      <mesh position={[-0.98, 1.9, -0.48]} rotation={[0, 0, 0.12]}>
        <boxGeometry args={[0.75, 0.68, 0.045]} />
        <meshStandardMaterial color="#26383a" transparent opacity={0.35} />
      </mesh>
      {/* Four detailed tyres, hubs and rusted bumpers */}
      {[-2.05, 2.05].flatMap((x) => [-0.98, 0.98].map((z) => (
        <group key={`${x}-${z}`} position={[x, 0.48, z]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.48, 0.48, 0.28, 12]} />
            <meshStandardMaterial color="#171918" roughness={1} />
          </mesh>
          <mesh position={[0, 0, z > 0 ? 0.15 : -0.15]}>
            <cylinderGeometry args={[0.23, 0.23, 0.035, 10]} />
            <meshStandardMaterial color="#8a755e" metalness={0.65} roughness={0.65} />
          </mesh>
        </group>
      )))}
      <mesh position={[3.12, 0.75, 0]}>
        <boxGeometry args={[0.18, 0.18, 2.05]} />
        <meshStandardMaterial color="#554b40" metalness={0.7} roughness={0.8} />
      </mesh>
      <mesh position={[-3.12, 0.75, 0]}>
        <boxGeometry args={[0.18, 0.18, 2.05]} />
        <meshStandardMaterial color="#554b40" metalness={0.7} roughness={0.8} />
      </mesh>
      <mesh position={[3.16, 1.22, -0.62]}>
        <boxGeometry args={[0.08, 0.22, 0.3]} />
        <meshStandardMaterial color="#b58b4b" emissive="#6e3d1e" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[3.16, 1.22, 0.62]}>
        <boxGeometry args={[0.08, 0.22, 0.3]} />
        <meshStandardMaterial color="#b58b4b" emissive="#6e3d1e" emissiveIntensity={0.2} />
      </mesh>
    </group>
  );
}

function IndustrialFence({ position, length = 8, rotation = 0 }: { position: [number, number, number]; length?: number; rotation?: number }) {
  const posts = Math.floor(length / 2);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {[...Array(posts + 1)].map((_, i) => (
        <mesh key={i} position={[-length / 2 + (length / posts) * i, 0.95, 0]} castShadow>
          <boxGeometry args={[0.12, 1.9, 0.12]} />
          <meshStandardMaterial color="#4a4941" metalness={0.72} roughness={0.82} />
        </mesh>
      ))}
      {[0.45, 1.25].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[length, 0.09, 0.08]} />
          <meshStandardMaterial color="#655344" metalness={0.7} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[-length * 0.18, 1.85, 0.02]} rotation={[0, 0, 0.38]}>
        <boxGeometry args={[length * 0.32, 0.08, 0.08]} />
        <meshStandardMaterial color="#57483a" metalness={0.75} roughness={0.9} />
      </mesh>
    </group>
  );
}

function RustedBarrel({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, 0, rotation]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.38, 0.38, 0.95, 12]} />
        <meshStandardMaterial color="#70432f" roughness={0.86} metalness={0.48} />
      </mesh>
      {[ -0.25, 0.25 ].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <torusGeometry args={[0.385, 0.035, 5, 12]} />
          <meshStandardMaterial color="#3f4140" metalness={0.8} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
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
      <RustedPickup position={[23, world.surfaceY(23, 32), 32]} />
      <IndustrialFence position={[27, world.surfaceY(27, 12), 12]} length={18} rotation={Math.PI / 2} />
      <IndustrialFence position={[37, world.surfaceY(37, 48), 48]} length={16} rotation={Math.PI / 2} />
      <RustedBarrel position={[29, world.surfaceY(29, 29) + 0.48, 29]} rotation={0.08} />
      <RustedBarrel position={[35, world.surfaceY(35, 36) + 0.48, 36]} rotation={-0.12} />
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
