import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import "./game.css";
import { GameAudio } from "./audio/GameAudio";
import { GameCanvas } from "./scene/GameCanvas";
import { AfterfallGame } from "./sim/AfterfallGame";
import { GameHud } from "./ui/GameHud";

export function Afterfall() {
  const [game] = useState(() => new AfterfallGame());
  const audio = useMemo(() => new GameAudio(), []);
  const root = useRef<HTMLDivElement>(null);
  const snapshot = useSyncExternalStore(game.subscribe, game.getSnapshot);

  const play = useCallback(() => {
    audio.resume();
    if (game.mode === "dead") game.respawn();
    else game.start();
    game.setCrafting(false);
    const canvas = root.current?.querySelector("canvas");
    canvas?.requestPointerLock();
  }, [audio, game]);

  const openCrafting = useCallback(() => {
    game.setCrafting(true);
    if (document.pointerLockElement) document.exitPointerLock();
  }, [game]);

  return (
    <main ref={root} className="game-root" data-game-root>
      <GameCanvas game={game} audio={audio} />
      <div className="screen-texture" />
      <GameHud game={game} snapshot={snapshot} onPlay={play} onCrafting={openCrafting} />
    </main>
  );
}
