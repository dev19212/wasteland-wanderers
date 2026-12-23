import { Environment, Lightformer, Sky } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, N8AO, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { BoxGeometry, EdgesGeometry, LineBasicMaterial, LineSegments, MeshStandardMaterial } from "three";
import type { GameAudio } from "../audio/GameAudio";
import type { AfterfallGame } from "../sim/AfterfallGame";
import { Details } from "./Details";
import { CityArchitecture } from "./CityArchitecture";
import { Enemies } from "./Enemies";
import { GameStepper } from "./GameStepper";
import { createVoxelAtlas } from "./textures";
import { VoxelWorld } from "./VoxelWorld";

function TargetOutline({ game }: { game: AfterfallGame }) {
  const ref = useRef<LineSegments>(null);
  const geometry = useMemo(() => new EdgesGeometry(new BoxGeometry(1.012, 1.012, 1.012)), []);
  const material = useMemo(() => new LineBasicMaterial({ color: "#f3c574", transparent: true, opacity: 0.9 }), []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(() => {
    if (!ref.current) return;
    ref.current.visible = Boolean(game.target) && game.mode === "playing";
    if (game.target) ref.current.position.set(game.target.x + 0.5, game.target.y + 0.5, game.target.z + 0.5);
  });
  return <lineSegments ref={ref} geometry={geometry} material={material} />;
}

export function GameScene({ game, audio }: { game: AfterfallGame; audio: GameAudio }) {
  useSyncExternalStore(game.subscribe, game.getWorldVersion);
  const atlas = useMemo(() => createVoxelAtlas(), []);
  const material = useMemo(() => new MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.96, metalness: 0.02 }), [atlas]);
  useEffect(() => () => { atlas.dispose(); material.dispose(); }, [atlas, material]);
  return (
    <>
      <fog attach="fog" args={["#a87958", 24, 104]} />
      <Sky distance={1000} sunPosition={[-35, 7, -45]} turbidity={18} rayleigh={0.42} mieCoefficient={0.045} mieDirectionalG={0.9} />
      <Environment resolution={64} environmentIntensity={0.85}>
        <Lightformer color="#d69a70" intensity={2.4} position={[0, 12, 0]} rotation-x={-Math.PI / 2} scale={[40, 40, 1]} />
        <Lightformer color="#8b8276" intensity={1.1} position={[-15, 6, 0]} rotation-y={Math.PI / 2} scale={[30, 16, 1]} />
      </Environment>
      <GameStepper game={game} audio={audio} />
      <VoxelWorld world={game.world} material={material} player={game.player} />
      <CityArchitecture world={game.world} player={game.player} />
      <Details world={game.world} player={game.player} />
      <Enemies game={game} />
      <TargetOutline game={game} />
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={1.4} intensity={1.35} halfRes />
        <Vignette eskil={false} offset={0.18} darkness={0.48} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </>
  );
}
