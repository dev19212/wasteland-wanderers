import { Canvas } from "@react-three/fiber";
import type { GameAudio } from "../audio/GameAudio";
import type { AfterfallGame } from "../sim/AfterfallGame";
import { GameScene } from "./GameScene";

export function GameCanvas({ game, audio }: { game: AfterfallGame; audio: GameAudio }) {
  return (
    <Canvas
      dpr={[1, 1]}
      camera={{ fov: 72, near: 0.1, far: 140, position: [32.5, 9, 38.5] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <GameScene game={game} audio={audio} />
    </Canvas>
  );
}
