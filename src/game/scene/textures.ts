import { CanvasTexture, NearestFilter, NearestMipmapLinearFilter, SRGBColorSpace } from "three";
import { Block } from "../sim/types";

const TILE = 32;
const ATLAS_TILES = 4;
const PALETTES: Record<number, [string, string, string]> = {
  [Block.Ash]: ["#777165", "#8a8273", "#5e5b52"],
  [Block.Dirt]: ["#62564a", "#746355", "#4d443b"],
  [Block.Concrete]: ["#8b8980", "#a09b8c", "#65665f"],
  [Block.Scrap]: ["#87513b", "#aa6845", "#4f4640"],
  [Block.Wood]: ["#5d4b39", "#806247", "#3e382e"],
  [Block.Crate]: ["#a47a3c", "#c19b52", "#66512f"],
  [Block.Fiber]: ["#7c7848", "#9a9256", "#515238"],
  [Block.Bedrock]: ["#292b28", "#3b3c36", "#1d211f"],
};

function noise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 91.7 + y * 237.3 + seed * 47.9) * 15731.743;
  return n - Math.floor(n);
}

export function createVoxelAtlas(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = TILE * ATLAS_TILES;
  canvas.height = TILE * ATLAS_TILES;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create voxel textures");
  for (let tile = 0; tile < 16; tile += 1) {
    const palette = PALETTES[tile] ?? ["#ff00ff", "#220022", "#ffffff"];
    const ox = (tile % ATLAS_TILES) * TILE;
    const oy = Math.floor(tile / ATLAS_TILES) * TILE;
    context.fillStyle = palette[0] ?? "#ff00ff";
    context.fillRect(ox, oy, TILE, TILE);
    for (let y = 0; y < TILE; y += 2) {
      for (let x = 0; x < TILE; x += 2) {
        const n = noise(x, y, tile);
        if (n > 0.67) context.fillStyle = palette[1] ?? palette[0] ?? "#ffffff";
        else if (n < 0.25) context.fillStyle = palette[2] ?? palette[0] ?? "#000000";
        else continue;
        context.fillRect(ox + x, oy + y, 2, 2);
      }
    }
    if (tile === Block.Concrete) {
      context.strokeStyle = "#555850";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(ox + 3, oy + 5);
      context.lineTo(ox + 15, oy + 14);
      context.lineTo(ox + 10, oy + 25);
      context.stroke();
    }
    if (tile === Block.Scrap) {
      context.fillStyle = "#3c4441";
      for (let y = 3; y < TILE; y += 8) context.fillRect(ox, oy + y, TILE, 2);
      context.fillStyle = "#c48754";
      context.fillRect(ox + 4, oy + 4, 3, 3);
      context.fillRect(ox + 25, oy + 20, 3, 3);
    }
    if (tile === Block.Wood) {
      context.fillStyle = "#392f27";
      for (let x = 4; x < TILE; x += 7) context.fillRect(ox + x, oy, 2, TILE);
    }
    if (tile === Block.Crate) {
      context.strokeStyle = "#503a24";
      context.lineWidth = 3;
      context.strokeRect(ox + 2, oy + 2, TILE - 4, TILE - 4);
      context.beginPath();
      context.moveTo(ox + 3, oy + 3);
      context.lineTo(ox + TILE - 3, oy + TILE - 3);
      context.moveTo(ox + TILE - 3, oy + 3);
      context.lineTo(ox + 3, oy + TILE - 3);
      context.stroke();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestMipmapLinearFilter;
  texture.generateMipmaps = true;
  return texture;
}
