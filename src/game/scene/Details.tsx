import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { BufferAttribute, BufferGeometry, InstancedMesh, Matrix4, Object3D, Points, PointsMaterial } from "three";
import { BARREL_PLACEMENTS, FENCE_PLACEMENTS, PICKUP_PLACEMENTS } from "../sim/staticProps";
import { Block } from "../sim/types";
import type { VoxelWorld } from "../sim/world";
import type { PlayerState } from "../sim/types";

function random(index: number, salt: number): number {
  const n = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function RustedPickup({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Every truck component is parented to this root, so the complete vehicle moves as one model. */}
      <group name="pickup-chassis">
        <mesh position={[0, 0.84, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.0, 0.52, 1.82]} />
          <meshStandardMaterial color="#75432d" roughness={0.92} metalness={0.28} />
        </mesh>
        <mesh position={[2.02, 1.13, 0]} castShadow>
          <boxGeometry args={[1.95, 0.32, 1.82]} />
          <meshStandardMaterial color="#925638" roughness={0.9} metalness={0.22} />
        </mesh>
        <mesh position={[-2.02, 1.12, 0]} castShadow>
          <boxGeometry args={[1.78, 0.12, 1.56]} />
          <meshStandardMaterial color="#3c3028" roughness={1} />
        </mesh>
        {/* Bed side panels join the bed floor and rear body. */}
        {[-0.82, 0.82].map((z) => (
          <mesh key={z} position={[-2.02, 1.38, z]} castShadow>
            <boxGeometry args={[1.82, 0.48, 0.1]} />
            <meshStandardMaterial color="#68412e" metalness={0.25} roughness={0.9} />
          </mesh>
        ))}
        <mesh position={[-2.91, 1.36, 0]} castShadow>
          <boxGeometry args={[0.1, 0.45, 1.65]} />
          <meshStandardMaterial color="#68412e" metalness={0.25} roughness={0.9} />
        </mesh>
        {/* Cab: sill, pillars, roof and glass are all connected to the chassis. */}
        <mesh position={[0.18, 1.48, 0]} castShadow>
          <boxGeometry args={[2.48, 0.16, 1.82]} />
          <meshStandardMaterial color="#633c2b" roughness={0.95} metalness={0.25} />
        </mesh>
        {[-1.02, 1.38].map((x) => (
          <group key={x} position={[x, 1.98, 0]}>
            {[-0.84, 0.84].map((z) => (
              <mesh key={z} position={[0, 0, z]} castShadow>
                <boxGeometry args={[0.13, 0.98, 0.13]} />
                <meshStandardMaterial color="#633c2b" roughness={0.9} metalness={0.25} />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[0.18, 2.49, 0]} rotation={[0, 0, -0.035]} castShadow>
          <boxGeometry args={[2.5, 0.16, 1.9]} />
          <meshStandardMaterial color="#4c3429" roughness={1} />
        </mesh>
        {/* Windshield and rear window sit between the cab pillars rather than floating outside them. */}
        <mesh position={[1.32, 1.99, 0]} rotation={[0, 0, -0.12]}>
          <boxGeometry args={[0.035, 0.78, 1.52]} />
          <meshStandardMaterial color="#28383a" transparent opacity={0.5} roughness={0.2} metalness={0.25} />
        </mesh>
        <mesh position={[-1.0, 1.99, 0]} rotation={[0, 0, 0.08]}>
          <boxGeometry args={[0.035, 0.78, 1.48]} />
          <meshStandardMaterial color="#28383a" transparent opacity={0.38} roughness={0.2} metalness={0.25} />
        </mesh>
        {/* Doors and lower side rails visually connect the cab to the body. */}
        {[-0.92, 0.92].map((z) => (
          <mesh key={z} position={[0.18, 1.72, z]}>
            <boxGeometry args={[1.72, 0.38, 0.07]} />
            <meshStandardMaterial color="#75432d" roughness={0.95} metalness={0.2} />
          </mesh>
        ))}
        <mesh position={[0, 0.58, 0]}>
          <boxGeometry args={[4.65, 0.12, 1.5]} />
          <meshStandardMaterial color="#51483d" metalness={0.6} roughness={0.85} />
        </mesh>
      </group>
      {/* Wheels are mounted against the body with matching hubs and axles. */}
      <group name="pickup-wheels">
        {[-2.02, 2.02].flatMap((x) => [-0.98, 0.98].map((z) => (
          <group key={`${x}-${z}`} position={[x, 0.48, z]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.46, 0.46, 0.28, 16]} />
              <meshStandardMaterial color="#171918" roughness={1} />
            </mesh>
            <mesh position={[0, z > 0 ? 0.151 : -0.151, 0]}>
              <cylinderGeometry args={[0.23, 0.23, 0.04, 12]} />
              <meshStandardMaterial color="#8a755e" metalness={0.65} roughness={0.65} />
            </mesh>
          </group>
        )))}
      </group>
      <group name="pickup-bumpers-and-lights">
        {[-1, 1].map((end) => (
          <mesh key={end} position={[end * 3.08, 0.78, 0]}>
            <boxGeometry args={[0.18, 0.2, 2.02]} />
            <meshStandardMaterial color="#554b40" metalness={0.7} roughness={0.8} />
          </mesh>
        ))}
        <mesh position={[3.13, 1.12, 0]}>
          <boxGeometry args={[0.08, 0.22, 0.62]} />
          <meshStandardMaterial color="#393b37" metalness={0.55} roughness={0.8} />
        </mesh>
        {[-0.62, 0.62].map((z) => (
          <mesh key={z} position={[3.16, 1.22, z]}>
            <boxGeometry args={[0.08, 0.22, 0.3]} />
            <meshStandardMaterial color="#b58b4b" emissive="#6e3d1e" emissiveIntensity={0.2} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function IndustrialFence({ position, length = 8, rotation = 0 }: { position: [number, number, number]; length?: number; rotation?: number }) {
  const posts = Math.max(1, Math.ceil(length / 2));
  return (
    <group position={position} rotation={[0, rotation, 0]} name="industrial-fence">
      {/* Rails terminate at the posts; all pieces share one fence root transform. */}
      {[...Array(posts + 1)].map((_, i) => (
        <mesh key={i} position={[-length / 2 + (length / posts) * i, 0.95, 0]} castShadow>
          <boxGeometry args={[0.14, 1.9, 0.14]} />
          <meshStandardMaterial color="#4a4941" metalness={0.72} roughness={0.82} />
        </mesh>
      ))}
      {[0.48, 1.28].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[length + 0.02, 0.1, 0.1]} />
          <meshStandardMaterial color="#655344" metalness={0.7} roughness={0.9} />
        </mesh>
      ))}
      {[-length * 0.25, length * 0.25].map((x) => (
        <mesh key={x} position={[x, 1.58, 0.055]} rotation={[0, 0, x < 0 ? -0.22 : 0.22]}>
          <boxGeometry args={[0.08, 0.7, 0.08]} />
          <meshStandardMaterial color="#57483a" metalness={0.75} roughness={0.9} />
        </mesh>
      ))}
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
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.385, 0.035, 5, 12]} />
          <meshStandardMaterial color="#3f4140" metalness={0.8} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

export function Details({ world, player }: { world: VoxelWorld; player: PlayerState }) {
  const [center, setCenter] = useState(() => ({ x: player.position.x, z: player.position.z }));
  const rubble = useRef<InstancedMesh>(null);
  const scrub = useRef<InstancedMesh>(null);
  const dust = useRef<Points>(null);
  const rubbleCount = 220;
  const scrubCount = 160;
  const dummy = useMemo(() => new Object3D(), []);
  useFrame(() => {
    const x = player.position.x;
    const z = player.position.z;
    setCenter((current) => Math.abs(current.x - x) < 8 && Math.abs(current.z - z) < 8 ? current : { x, z });
  });
  const dustGeometry = useMemo(() => {
    const geometry = new BufferGeometry();
    const positions = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i += 1) {
      positions[i * 3] = random(i, 1) * 64;
      const x = positions[i * 3];
      const z = random(i, 3) * 64;
      positions[i * 3 + 1] = Math.abs(x - center.x) <= 25 && Math.abs(z - center.z) <= 25 ? 7 + random(i, 2) * 12 : -100;
      positions[i * 3 + 2] = z;
    }
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    return geometry;
  }, [center]);
  const dustMaterial = useMemo(() => new PointsMaterial({ color: "#dbc598", size: 0.055, transparent: true, opacity: 0.42, depthWrite: false }), []);

  useLayoutEffect(() => {
    for (let i = 0; i < rubbleCount; i += 1) {
      const x = 2 + random(i, 7) * 60;
      const z = 2 + random(i, 8) * 60;
      const y = world.surfaceY(Math.floor(x), Math.floor(z));
      const nearby = Math.abs(x - center.x) <= 25 && Math.abs(z - center.z) <= 25;
      dummy.position.set(x, y + 0.07, z);
      dummy.rotation.set(random(i, 9), random(i, 10) * Math.PI, random(i, 11));
      const scale = 0.08 + random(i, 12) * 0.2;
      dummy.scale.set(nearby ? scale * 1.5 : 0, nearby ? scale : 0, nearby ? scale : 0);
      dummy.updateMatrix();
      rubble.current?.setMatrixAt(i, dummy.matrix);
    }
    if (rubble.current) rubble.current.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < scrubCount; i += 1) {
      const x = 2 + random(i, 17) * 60;
      const z = 2 + random(i, 18) * 60;
      const y = world.surfaceY(Math.floor(x), Math.floor(z));
      const nearby = Math.abs(x - center.x) <= 25 && Math.abs(z - center.z) <= 25;
      dummy.position.set(x, y + 0.2, z);
      dummy.rotation.set(0, random(i, 19) * Math.PI, (random(i, 20) - 0.5) * 0.25);
      const scale = 0.5 + random(i, 21) * 0.7;
      dummy.scale.set(nearby ? scale : 0, nearby ? scale : 0, nearby ? scale : 0);
      dummy.updateMatrix();
      scrub.current?.setMatrixAt(i, dummy.matrix);
    }
    if (scrub.current) scrub.current.instanceMatrix.needsUpdate = true;
  }, [world, dummy, center]);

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
      {PICKUP_PLACEMENTS.filter(({ x, z }) => Math.abs(x - center.x) <= 25 && Math.abs(z - center.z) <= 25).map(({ x, z }) => (
        <RustedPickup key={`pickup-${x}-${z}`} position={[x, world.surfaceY(x, z), z]} />
      ))}
      {FENCE_PLACEMENTS.filter(({ x, z }) => Math.abs(x - center.x) <= 25 && Math.abs(z - center.z) <= 25).map(({ x, z, length, rotation }) => (
        <IndustrialFence
          key={`fence-${x}-${z}`}
          position={[x, world.surfaceY(x, z), z]}
          length={length}
          rotation={rotation}
        />
      ))}
      {BARREL_PLACEMENTS.filter(({ x, z }) => Math.abs(x - center.x) <= 25 && Math.abs(z - center.z) <= 25).map(({ x, z, rotation }) => (
        <RustedBarrel
          key={`barrel-${x}-${z}`}
          position={[x, world.surfaceY(x, z) + 0.48, z]}
          rotation={rotation}
        />
      ))}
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
