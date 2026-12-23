import { CanvasTexture, NearestFilter, NearestMipmapLinearFilter, SRGBColorSpace } from "three";
import { Block } from "../sim/types";

const TILE = 32;
const ATLAS_TILES = 4;

type Palette = readonly [base: string, light: string, dark: string, accent: string];

const PALETTES: Record<number, Palette> = {
  [Block.Ash]: ["#625f58", "#8b8578", "#393b38", "#b0a28b"],
  [Block.Dirt]: ["#554337", "#80604a", "#382d27", "#a17a55"],
  [Block.Concrete]: ["#777970", "#a5a397", "#4d514d", "#c0b9a6"],
  [Block.Scrap]: ["#684333", "#a66a45", "#343d3b", "#c28a58"],
  [Block.Wood]: ["#594331", "#94704b", "#34291f", "#b18a5b"],
  [Block.Crate]: ["#98703b", "#c49a58", "#513b27", "#dfbb78"],
  [Block.Fiber]: ["#62603a", "#999052", "#353b2b", "#c0ad69"],
  [Block.Bedrock]: ["#252a29", "#4a504b", "#141b1b", "#73766a"],
};

function noise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 91.7 + y * 237.3 + seed * 47.9) * 15731.743;
  return n - Math.floor(n);
}

function pixel(
  context: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  x: number,
  y: number,
  color: string,
  width = 1,
  height = 1,
): void {
  context.fillStyle = color;
  context.fillRect(ox + x, oy + y, width, height);
}

function drawSpeckles(
  context: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  palette: Palette,
  seed: number,
  count: number,
): void {
  for (let i = 0; i < count; i += 1) {
    const x = Math.floor(noise(i, seed, seed + 2) * TILE);
    const y = Math.floor(noise(i + 17, seed, seed + 5) * TILE);
    const size = noise(i + 31, seed, seed + 9) > 0.82 ? 2 : 1;
    const tone = noise(i + 47, seed, seed + 13);
    pixel(context, ox, oy, x, y, tone > 0.58 ? palette[1] : tone < 0.2 ? palette[3] : palette[2], size, size);
  }
}

function drawAsh(context: CanvasRenderingContext2D, ox: number, oy: number, p: Palette): void {
  drawSpeckles(context, ox, oy, p, 1, 105);
  for (let i = 0; i < 7; i += 1) {
    const x = 2 + Math.floor(noise(i, 8, 1) * 27);
    const y = 3 + i * 4;
    pixel(context, ox, oy, x, y, p[3], 3, 1);
    pixel(context, ox, oy, x + 4, y + 1, p[2], 2, 1);
  }
}

function drawDirt(context: CanvasRenderingContext2D, ox: number, oy: number, p: Palette): void {
  drawSpeckles(context, ox, oy, p, 2, 90);
  for (let i = 0; i < 5; i += 1) {
    const x = 2 + Math.floor(noise(i, 13, 2) * 24);
    const y = 4 + Math.floor(noise(i, 19, 2) * 24);
    pixel(context, ox, oy, x, y, p[3], 3, 2);
    pixel(context, ox, oy, x + 2, y + 2, p[2], 2, 1);
  }
  pixel(context, ox, oy, 5, 25, p[1], 5, 1);
  pixel(context, ox, oy, 22, 8, p[1], 4, 1);
}

function drawConcrete(context: CanvasRenderingContext2D, ox: number, oy: number, p: Palette): void {
  drawSpeckles(context, ox, oy, p, 3, 62);
  context.strokeStyle = p[2];
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(5, 2);
  context.lineTo(9, 9);
  context.lineTo(7, 15);
  context.moveTo(9, 9);
  context.lineTo(15, 12);
  context.lineTo(17, 19);
  context.moveTo(17, 19);
  context.lineTo(13, 25);
  context.stroke();
  pixel(context, ox, oy, 24, 5, p[3], 2, 2);
  pixel(context, ox, oy, 25, 6, p[2], 1, 1);
}

function drawScrap(context: CanvasRenderingContext2D, ox: number, oy: number, p: Palette): void {
  drawSpeckles(context, ox, oy, p, 4, 70);
  for (let y = 5; y < TILE; y += 9) {
    pixel(context, ox, oy, 0, y, p[2], TILE, 2);
    pixel(context, ox, oy, 1, y - 1, p[1], 30, 1);
  }
  pixel(context, ox, oy, 5, 7, p[3], 3, 3);
  pixel(context, ox, oy, 24, 22, p[3], 4, 3);
  pixel(context, ox, oy, 6, 8, p[2], 1, 1);
  pixel(context, ox, oy, 25, 23, p[2], 1, 1);
}

function drawWood(context: CanvasRenderingContext2D, ox: number, oy: number, p: Palette): void {
  drawSpeckles(context, ox, oy, p, 5, 35);
  for (let x = 4; x < TILE; x += 8) {
    pixel(context, ox, oy, x, 0, p[2], 2, TILE);
    pixel(context, ox, oy, x + 2, 0, p[1], 1, TILE);
  }
  context.strokeStyle = p[3];
  context.lineWidth = 1;
  context.beginPath();
  context.ellipse(13, 11, 3, 5, 0.2, 0, Math.PI * 2);
  context.stroke();
  pixel(context, ox, oy, 10, 10, p[2], 2, 2);
}

function drawCrate(context: CanvasRenderingContext2D, ox: number, oy: number, p: Palette): void {
  drawSpeckles(context, ox, oy, p, 6, 28);
  pixel(context, ox, oy, 2, 2, p[2], 28, 2);
  pixel(context, ox, oy, 2, 28, p[2], 28, 2);
  pixel(context, ox, oy, 2, 4, p[2], 2, 24);
  pixel(context, ox, oy, 28, 4, p[2], 2, 24);
  for (let y = 7; y < 27; y += 8) {
    pixel(context, ox, oy, 5, y, p[1], 22, 1);
    pixel(context, ox, oy, 5, y + 1, p[2], 22, 1);
  }
  context.strokeStyle = p[2];
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(4, 4);
  context.lineTo(28, 28);
  context.moveTo(28, 4);
  context.lineTo(4, 28);
  context.stroke();
  pixel(context, ox, oy, 4, 4, p[3], 2, 2);
  pixel(context, ox, oy, 26, 4, p[3], 2, 2);
}

function drawFiber(context: CanvasRenderingContext2D, ox: number, oy: number, p: Palette): void {
  drawSpeckles(context, ox, oy, p, 7, 75);
  for (let i = 0; i < 13; i += 1) {
    const x = Math.floor(noise(i, 21, 7) * 30);
    const y = Math.floor(noise(i, 33, 7) * 25);
    pixel(context, ox, oy, x, y, p[1], 1, 3 + Math.floor(noise(i, 42, 7) * 5));
    pixel(context, ox, oy, x + 1, y + 2, p[3], 1, 2);
  }
}

function drawBedrock(context: CanvasRenderingContext2D, ox: number, oy: number, p: Palette): void {
  drawSpeckles(context, ox, oy, p, 8, 110);
  context.strokeStyle = p[2];
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 8);
  context.lineTo(8, 5);
  context.lineTo(14, 11);
  context.lineTo(23, 7);
  context.lineTo(32, 12);
  context.moveTo(3, 25);
  context.lineTo(11, 21);
  context.lineTo(19, 27);
  context.lineTo(27, 22);
  context.stroke();
}

const DRAWERS: Partial<Record<number, (context: CanvasRenderingContext2D, ox: number, oy: number, palette: Palette) => void>> = {
  [Block.Ash]: drawAsh,
  [Block.Dirt]: drawDirt,
  [Block.Concrete]: drawConcrete,
  [Block.Scrap]: drawScrap,
  [Block.Wood]: drawWood,
  [Block.Crate]: drawCrate,
  [Block.Fiber]: drawFiber,
  [Block.Bedrock]: drawBedrock,
};

export function createVoxelAtlas(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = TILE * ATLAS_TILES;
  canvas.height = TILE * ATLAS_TILES;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create voxel textures");

  context.imageSmoothingEnabled = false;

  for (let tile = 0; tile < 16; tile += 1) {
    const ox = (tile % ATLAS_TILES) * TILE;
    const oy = Math.floor(tile / ATLAS_TILES) * TILE;
    const palette = PALETTES[tile];

    if (!palette) {
      context.clearRect(ox, oy, TILE, TILE);
      continue;
    }

    context.fillStyle = palette[0];
    context.fillRect(ox, oy, TILE, TILE);
    DRAWERS[tile]?.(context, ox, oy, palette);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestMipmapLinearFilter;
  texture.generateMipmaps = true;
  return texture;
}
