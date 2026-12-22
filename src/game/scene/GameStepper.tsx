import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { DirectionalLight, Vector3 } from "three";
import type { GameAudio } from "../audio/GameAudio";
import type { AfterfallGame } from "../sim/AfterfallGame";
import { emptyInput } from "../sim/types";

const DIRECTION = new Vector3();

export function GameStepper({ game, audio }: { game: AfterfallGame; audio: GameAudio }) {
  const { camera, gl, scene } = useThree();
  const input = useRef(emptyInput());
  const keys = useRef(new Set<string>());
  const frames = useRef(0);
  const sun = useRef<DirectionalLight>(null);

  useEffect(() => {
    Object.assign(window, { __three: { gl, scene, camera } });
    const element = gl.domElement;
    const onKeyDown = (event: KeyboardEvent) => {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) event.preventDefault();
      if (event.code === "Escape" && game.mode === "playing") {
        game.setPointerLocked(false);
        if (document.pointerLockElement) document.exitPointerLock();
      }
      if (event.code.startsWith("Digit")) {
        const slot = Number(event.code.slice(5)) - 1;
        if (slot >= 0 && slot < 6) game.selectSlot(slot);
      }
      if (event.code === "KeyE" && document.pointerLockElement === element) {
        game.setCrafting(true);
        document.exitPointerLock();
      }
      if (event.code === "KeyQ" && document.pointerLockElement === element) game.useBandage();
      keys.current.add(event.code);
    };
    const onKeyUp = (event: KeyboardEvent) => keys.current.delete(event.code);
    const onMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== element) return;
      input.current.yawDelta += event.movementX;
      input.current.pitchDelta += event.movementY;
    };
    const onMouseDown = (event: MouseEvent) => {
      if (document.pointerLockElement !== element) return;
      if (event.button === 0) {
        input.current.primaryHeld = true;
        input.current.primaryPressed = true;
      }
      if (event.button === 2) input.current.secondaryPressed = true;
    };
    const onMouseUp = (event: MouseEvent) => {
      if (event.button === 0) input.current.primaryHeld = false;
    };
    const onWheel = (event: WheelEvent) => {
      if (document.pointerLockElement !== element) return;
      event.preventDefault();
      game.selectSlot((game.selectedSlot + (event.deltaY > 0 ? 1 : 5)) % 6);
    };
    const onPointerLock = () => {
      keys.current.clear();
      game.resetInput(input.current);
      game.setPointerLocked(document.pointerLockElement === element);
    };
    const onBlur = () => {
      keys.current.clear();
      game.resetInput(input.current);
    };
    const preventMenu = (event: Event) => event.preventDefault();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("pointerlockchange", onPointerLock);
    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("contextmenu", preventMenu);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("pointerlockchange", onPointerLock);
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("contextmenu", preventMenu);
    };
  }, [game, gl, scene, camera]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = input.current;
    state.forward = Number(keys.current.has("KeyW") || keys.current.has("ArrowUp")) - Number(keys.current.has("KeyS") || keys.current.has("ArrowDown"));
    state.strafe = Number(keys.current.has("KeyD") || keys.current.has("ArrowRight")) - Number(keys.current.has("KeyA") || keys.current.has("ArrowLeft"));
    state.sprint = keys.current.has("ShiftLeft") || keys.current.has("ShiftRight");
    state.jump = keys.current.has("Space");

    camera.rotation.order = "YXZ";
    camera.rotation.set(game.player.pitch, game.player.yaw, 0);
    camera.position.set(game.player.position.x, game.player.position.y + 1.62, game.player.position.z);
    camera.getWorldDirection(DIRECTION);
    game.updateAim(camera.position, DIRECTION);
    game.tick(dt, state);
    camera.rotation.set(game.player.pitch, game.player.yaw, 0);
    camera.position.set(game.player.position.x, game.player.position.y + 1.62, game.player.position.z);
    if (game.mode === "dead" && document.pointerLockElement) document.exitPointerLock();
    audio.handle(game.drainEvents());

    if (sun.current) {
      const p = game.player.position;
      sun.current.position.set(p.x + 38, p.y + 52, p.z - 28);
      sun.current.target.position.set(p.x, p.y, p.z);
      sun.current.target.updateMatrixWorld();
    }
    frames.current += 1;
    if (frames.current === 3) gl.domElement.dataset["sceneReady"] = "1";
  }, -2);

  return (
    <directionalLight
      ref={sun}
      color="#ffd2a1"
      intensity={3.2}
      castShadow
      shadow-mapSize={[1536, 1536]}
      shadow-normalBias={0.045}
      shadow-bias={-0.00015}
      shadow-camera-left={-34}
      shadow-camera-right={34}
      shadow-camera-top={34}
      shadow-camera-bottom={-34}
      shadow-camera-near={1}
      shadow-camera-far={130}
    />
  );
}
