import { useFrame } from "@react-three/fiber";
import { useMemo, useState } from "react";
import { getCityLotsInBounds, type CityLot, VoxelWorld } from "../sim/world";
import type { PlayerState } from "../sim/types";

function sample(a: number, b: number, seed: number): number {
  const value = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

function Concrete({ position, size, color = "#77766e" }: {
  position: [number, number, number];
  size: [number, number, number];
  color?: string;
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.96} metalness={0.04} />
    </mesh>
  );
}

function RuinedBuilding({ lot }: { lot: CityLot }) {
  const minX = lot.centerX - lot.width / 2;
  const minZ = lot.centerZ - lot.depth / 2;
  const floors = Math.max(2, Math.ceil(lot.height / 4));
  const colors = ["#77766e", "#696a64", "#858078"];
  const pieces = useMemo(() => {
    const result: Array<{ p: [number, number, number]; s: [number, number, number]; c: string }> = [];
    const baseY = 7;
    // Concrete floor plates and the structural columns remain visible inside the ruined shell.
    for (let floor = 0; floor < floors; floor += 1) {
      const y = baseY + floor * 4;
      const floorHeight = Math.min(4, lot.height - floor * 4);
      result.push({ p: [lot.centerX, y + 0.12, lot.centerZ], s: [lot.width, 0.24, lot.depth], c: "#575850" });
      const top = y + floorHeight - 0.25;
      const columnHeight = Math.max(0.55, floorHeight - 0.5);
      const columnCenter = y + columnHeight / 2;
      for (let x = 0; x <= lot.width; x += 3) {
        const px = minX + Math.min(x, lot.width);
        if (sample(px, floor, lot.seed) > 0.18) {
          result.push({ p: [px, columnCenter, minZ], s: [0.24, columnHeight, 0.3], c: colors[Math.floor(sample(px, floor, lot.seed + 2) * colors.length)] });
        }
        if (sample(px, floor, lot.seed + 4) > 0.2) {
          result.push({ p: [px, columnCenter, minZ + lot.depth], s: [0.24, columnHeight, 0.3], c: colors[Math.floor(sample(px, floor, lot.seed + 5) * colors.length)] });
        }
      }
      for (let z = 0; z <= lot.depth; z += 3) {
        const pz = minZ + Math.min(z, lot.depth);
        if (sample(pz, floor, lot.seed + 6) > 0.2) {
          result.push({ p: [minX, columnCenter, pz], s: [0.3, columnHeight, 0.24], c: "#73736b" });
        }
        if (sample(pz, floor, lot.seed + 7) > 0.2) {
          result.push({ p: [minX + lot.width, columnCenter, pz], s: [0.3, columnHeight, 0.24], c: "#666860" });
        }
      }
      // Broken horizontal lintels create irregular window openings rather than solid cube walls.
      for (let x = minX + 1.5; x < minX + lot.width - 1; x += 3) {
        if (sample(x, floor, lot.seed + 8) > 0.16) {
          result.push({ p: [x, top, minZ], s: [2.7, 0.28, 0.34], c: "#8a887e" });
        }
        if (sample(x, floor, lot.seed + 9) > 0.16) {
          result.push({ p: [x, top, minZ + lot.depth], s: [2.7, 0.28, 0.34], c: "#77766e" });
        }
      }
      for (let z = minZ + 1.5; z < minZ + lot.depth - 1; z += 3) {
        result.push({ p: [minX, top, z], s: [0.34, 0.28, 2.7], c: "#77766e" });
        result.push({ p: [minX + lot.width, top, z], s: [0.34, 0.28, 2.7], c: "#858078" });
      }
    }
    // Collapsed roof fragments, kept sparse so the buildings stay open and explorable.
    const roofY = baseY + lot.height;
    for (let i = 0; i < 9; i += 1) {
      if (sample(i, lot.seed, 13) > 0.36) {
        const x = minX + 1 + sample(i, lot.seed, 14) * (lot.width - 2);
        const z = minZ + 1 + sample(i, lot.seed, 15) * (lot.depth - 2);
        result.push({
          p: [x, roofY + sample(i, lot.seed, 16) * 0.7, z],
          s: [1.2 + sample(i, lot.seed, 17) * 2.4, 0.22, 1.2 + sample(i, lot.seed, 18) * 2.2],
          c: "#66665f",
        });
      }
    }
    return result;
  }, [lot, floors, minX, minZ]);
  return (
    <group>
      {pieces.map((piece, index) => (
        <Concrete key={index} position={piece.p} size={piece.s} color={piece.c} />
      ))}
      {/* Dark recessed window glass makes each facade read as a real building. */}
      {Array.from({ length: floors }, (_, floor) =>
        Array.from({ length: Math.max(1, Math.floor(lot.width / 4) - 1) }, (_, index) => {
          if (floor * 4 + 2 >= lot.height) return null;
          const x = minX + 3 + index * 4;
          const y = 7.7 + floor * 4;
          return sample(x, floor, lot.seed + 30) > 0.28 ? (
            <mesh key={`front-${floor}-${index}`} position={[x, y, minZ - 0.035]}>
              <boxGeometry args={[1.25, 1.35, 0.06]} />
              <meshStandardMaterial color="#253438" roughness={0.24} metalness={0.3} />
            </mesh>
          ) : null;
        })
      )}
      {Array.from({ length: floors }, (_, floor) =>
        Array.from({ length: Math.max(1, Math.floor(lot.depth / 4) - 1) }, (_, index) => {
          if (floor * 4 + 2 >= lot.height) return null;
          const z = minZ + 3 + index * 4;
          const y = 7.7 + floor * 4;
          return sample(z, floor, lot.seed + 40) > 0.34 ? (
            <mesh key={`side-${floor}-${index}`} position={[minX - 0.035, y, z]}>
              <boxGeometry args={[0.06, 1.35, 1.25]} />
              <meshStandardMaterial color="#263539" roughness={0.24} metalness={0.3} />
            </mesh>
          ) : null;
        })
      )}
    </group>
  );
}

function StartingBuildings() {
  const lots: CityLot[] = [
    { centerX: 12, centerZ: 13, width: 15, depth: 13, height: 11, seed: 1 },
    { centerX: 45, centerZ: 13, width: 16, depth: 13, height: 14, seed: 2 },
    { centerX: 13, centerZ: 46, width: 14, depth: 15, height: 9, seed: 3 },
    { centerX: 45, centerZ: 45, width: 15, depth: 14, height: 12, seed: 4 },
  ];
  return (
    <>
      {lots.map((lot) => <RuinedBuilding key={lot.seed} lot={lot} />)}
      <group position={[50, 7, 29]}>
        {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
          <Concrete key={`${x}-${z}`} position={[x, 6.2, z]} size={[0.38, 12.4, 0.38]} color="#514f49" />
        )))}
        <Concrete position={[0, 4, 0]} size={[3.2, 0.32, 0.32]} color="#665f54" />
        <Concrete position={[0, 8, 0]} size={[3.2, 0.32, 0.32]} color="#665f54" />
        <Concrete position={[0, 11.8, 0]} size={[3.2, 0.3, 0.3]} color="#625c52" />
        <Concrete position={[0, 12.8, 0]} size={[0.65, 0.4, 0.65]} color="#85583b" />
      </group>
    </>
  );
}

function DistrictRoads({ districtX, districtZ }: { districtX: number; districtZ: number }) {
  const x = districtX * 64;
  const z = districtZ * 64;
  const strips = [
    ...[1.5, 31.5, 62.5].map((offset, index) => ({
      p: [x + 32, 7.025, z + offset] as [number, number, number],
      s: [64, index === 1 ? 8 : 3] as [number, number],
    })),
    ...[1.5, 31.5, 62.5].map((offset, index) => ({
      p: [x + offset, 7.026, z + 32] as [number, number, number],
      s: [index === 1 ? 8 : 3, 64] as [number, number],
    })),
  ];
  return (
    <group>
      {strips.map((strip, i) => (
        <mesh key={i} position={strip.p} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={strip.s} />
          <meshStandardMaterial color={i % 2 === 0 ? "#353936" : "#3c403d"} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

export function CityArchitecture({ world, player }: { world: VoxelWorld; player: PlayerState }) {
  const [district, setDistrict] = useState(() => ({
    x: Math.floor(player.position.x / 64),
    z: Math.floor(player.position.z / 64),
  }));
  useFrame(() => {
    const x = Math.floor(player.position.x / 64);
    const z = Math.floor(player.position.z / 64);
    setDistrict((current) => current.x === x && current.z === z ? current : { x, z });
  });
  const lots = useMemo(
    () => getCityLotsInBounds((district.x - 2) * 64, (district.x + 3) * 64, (district.z - 2) * 64, (district.z + 3) * 64, world.seed),
    [district, world.seed],
  );
  const districts = useMemo(() => {
    const result: Array<{ x: number; z: number }> = [];
    for (let z = district.z - 1; z <= district.z + 1; z += 1) {
      for (let x = district.x - 1; x <= district.x + 1; x += 1) result.push({ x, z });
    }
    return result;
  }, [district]);
  return (
    <group>
      <StartingBuildings />
      {lots.map((lot) => <RuinedBuilding key={`${lot.centerX},${lot.centerZ}`} lot={lot} />)}
      {districts.map((item) => <DistrictRoads key={`${item.x},${item.z}`} districtX={item.x} districtZ={item.z} />)}
    </group>
  );
}
