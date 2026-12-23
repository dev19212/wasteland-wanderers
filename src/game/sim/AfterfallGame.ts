import { blockDefinition, HOTBAR, isSolid } from "./blocks";
import { canCraft, RECIPES, spendRecipe } from "./crafting";
import { createPlayer, isBlockedByStaticProps, stepPlayer } from "./player";
import { Block, emptyInput, type BlockTarget, type EnemyState, type GameEvent, type GameMode, type GameSnapshot, type InputState, type Inventory, type Vec3 } from "./types";
import { VoxelWorld } from "./world";

const ENEMY_SPAWNS = [
  [22, 29], [41, 24], [25, 18], [45, 38], [18, 38], [36, 51], [53, 52],
] as const;
const ENEMY_SPEED = 1.45;
const ENEMY_RANGE = 22;
const MELEE_RANGE = 3.2;

export class AfterfallGame {
  readonly world = new VoxelWorld();
  readonly player = createPlayer(this.world);
  readonly enemies: EnemyState[] = ENEMY_SPAWNS.map(([x, z], id) => ({
    id,
    position: { x: x + 0.5, y: this.world.surfaceY(x, z), z: z + 0.5 },
    health: 48,
    alive: true,
    yaw: 0,
    attackCooldown: 0,
    hitFlash: 0,
  }));
  readonly inventory: Inventory = { ash: 0, concrete: 0, scrap: 0, wood: 2, fiber: 0, bandages: 1 };
  readonly stats = { blocksMined: 0, blocksPlaced: 0, enemiesDefeated: 0, scrapSalvaged: 0 };
  mode: GameMode = "menu";
  crafting = false;
  selectedSlot = 0;
  hasWrench = false;
  hasArmor = false;
  elapsed = 0;
  target: BlockTarget | null = null;
  miningProgress = 0;

  private aimOrigin: Vec3 = { x: 0, y: 0, z: 0 };
  private aimDirection: Vec3 = { x: 0, y: 0, z: -1 };
  private miningKey = "";
  private miningTime = 0;
  private attackCooldown = 0;
  private sinceDamage = 99;
  private message = "";
  private messageTime = 0;
  private emitTimer = 0;
  private listeners = new Set<() => void>();
  private events: GameEvent[] = [];
  private snapshot: GameSnapshot = this.makeSnapshot();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): GameSnapshot => this.snapshot;
  getWorldVersion = (): number => this.world.version;

  private makeSnapshot(): GameSnapshot {
    return {
      mode: this.mode,
      crafting: this.crafting,
      health: Math.max(0, Math.round(this.player.health)),
      inventory: { ...this.inventory },
      selectedSlot: this.selectedSlot,
      hasWrench: this.hasWrench,
      hasArmor: this.hasArmor,
      targetName: this.target ? blockDefinition(this.target.block).name : "",
      miningProgress: this.miningProgress,
      message: this.messageTime > 0 ? this.message : "",
      elapsed: this.elapsed,
      yaw: this.player.yaw,
      stats: { ...this.stats },
      nearbyEnemies: this.enemies.filter((enemy) => enemy.alive && this.distance(enemy.position, this.player.position) < 12).length,
    };
  }

  private emit(): void {
    this.snapshot = this.makeSnapshot();
    for (const listener of this.listeners) listener();
  }

  private notify(message: string): void {
    this.message = message;
    this.messageTime = 2.8;
    this.emit();
  }

  start(): void {
    if (this.mode === "menu" || this.mode === "paused") {
      this.mode = "playing";
      this.notify("Scavenge caches. Build anywhere. Watch the ruins.");
    }
  }

  setPointerLocked(locked: boolean): void {
    if (locked && this.mode !== "dead") {
      this.mode = "playing";
      this.crafting = false;
      this.emit();
    } else if (!locked && this.mode === "playing" && !this.crafting) {
      this.mode = "paused";
      this.emit();
    }
  }

  setCrafting(open: boolean): void {
    this.crafting = open;
    this.emit();
  }

  selectSlot(slot: number): void {
    this.selectedSlot = Math.max(0, Math.min(HOTBAR.length - 1, slot));
    this.miningTime = 0;
    this.miningProgress = 0;
    this.emit();
  }

  respawn(): void {
    const fresh = createPlayer(this.world);
    this.player.position = fresh.position;
    this.player.velocityX = 0;
    this.player.velocityY = 0;
    this.player.velocityZ = 0;
    this.player.jumpBufferTime = 0;
    this.player.coyoteTime = 0;
    this.player.health = 100;
    this.player.yaw = fresh.yaw;
    this.player.pitch = fresh.pitch;
    this.player.grounded = false;
    this.sinceDamage = 99;
    this.mode = "playing";
    this.crafting = false;
    this.notify("You wake at the old checkpoint. Your buildings remain.");
  }

  updateAim(origin: Vec3, direction: Vec3): void {
    this.aimOrigin = { ...origin };
    this.aimDirection = { ...direction };
    this.target = this.world.raycast(origin, direction);
  }

  tick(rawDt: number, input: InputState): void {
    const dt = Math.min(rawDt, 0.05);
    if (this.mode !== "playing" || this.crafting) return;
    this.elapsed += dt;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.sinceDamage += dt;
    this.messageTime = Math.max(0, this.messageTime - dt);
    stepPlayer(this.player, input, this.world, dt);

    if (this.player.position.y < -4) this.damagePlayer(100);
    if (this.sinceDamage > 7 && this.player.health > 0) this.player.health = Math.min(100, this.player.health + 2.5 * dt);

    this.handleActions(input, dt);
    this.stepEnemies(dt);

    input.yawDelta = 0;
    input.pitchDelta = 0;
    input.primaryPressed = false;
    input.secondaryPressed = false;
    this.emitTimer += dt;
    if (this.emitTimer >= 0.1) {
      this.emitTimer = 0;
      this.emit();
    }
  }

  private handleActions(input: InputState, dt: number): void {
    if (input.primaryHeld) {
      const enemy = this.enemyInAim();
      if (enemy && this.attackCooldown <= 0) {
        this.attackEnemy(enemy);
        this.miningTime = 0;
      } else if (!enemy && this.target) {
        const key = this.target.key;
        if (key !== this.miningKey) {
          this.miningKey = key;
          this.miningTime = 0;
        }
        const definition = blockDefinition(this.target.block);
        if (Number.isFinite(definition.hardness)) {
          this.miningTime += dt * (this.hasWrench ? 1.65 : 1);
          this.miningProgress = Math.min(1, this.miningTime / definition.hardness);
          if (this.miningProgress >= 1) this.mineTarget();
        }
      }
    } else {
      this.miningTime = 0;
      this.miningProgress = 0;
      this.miningKey = "";
    }

    if (input.secondaryPressed) this.placeSelected();
  }

  private mineTarget(): void {
    if (!this.target) return;
    const { x, y, z, block } = this.target;
    const definition = blockDefinition(block);
    this.world.set(x, y, z, Block.Air);
    if (block === Block.Crate) {
      const scrap = 2 + (this.stats.blocksMined % 3);
      this.inventory.scrap += scrap;
      this.inventory.wood += 1;
      this.inventory.fiber += 2;
      this.stats.scrapSalvaged += scrap;
      this.notify(`Cache opened: +${scrap} scrap, +1 timber, +2 fiber`);
    } else if (definition.item) {
      this.inventory[definition.item] += 1;
      if (definition.item === "scrap") this.stats.scrapSalvaged += 1;
    }
    this.stats.blocksMined += 1;
    this.miningTime = 0;
    this.miningProgress = 0;
    this.miningKey = "";
    this.target = null;
    this.events.push({ type: "mine" });
    this.emit();
  }

  private placeSelected(): void {
    if (!this.target) return;
    const selected = HOTBAR[this.selectedSlot];
    if (!selected?.block) {
      if (this.selectedSlot === 5) this.useBandage();
      return;
    }
    const { placeX: x, placeY: y, placeZ: z } = this.target;
    if (this.world.get(x, y, z) !== Block.Air && this.world.get(x, y, z) !== Block.Fiber) return;
    const overlapsPlayer = Math.abs(this.player.position.x - (x + 0.5)) < 0.8
      && Math.abs(this.player.position.z - (z + 0.5)) < 0.8
      && this.player.position.y < y + 1
      && this.player.position.y + 1.75 > y;
    if (overlapsPlayer) {
      this.notify("Step back before placing that block.");
      return;
    }
    this.world.set(x, y, z, selected.block);
    this.stats.blocksPlaced += 1;
    this.events.push({ type: "place" });
    this.emit();
  }

  private enemyInAim(): EnemyState | null {
    let best: EnemyState | null = null;
    let bestDistance = MELEE_RANGE;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dx = enemy.position.x - this.aimOrigin.x;
      const dy = enemy.position.y + 1 - this.aimOrigin.y;
      const dz = enemy.position.z - this.aimOrigin.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance >= bestDistance || distance < 0.001) continue;
      const dot = (dx * this.aimDirection.x + dy * this.aimDirection.y + dz * this.aimDirection.z) / distance;
      if (dot > 0.68) {
        best = enemy;
        bestDistance = distance;
      }
    }
    return best;
  }

  private attackEnemy(enemy: EnemyState): void {
    this.attackCooldown = this.hasWrench ? 0.42 : 0.58;
    enemy.health -= this.hasWrench ? 24 : 12;
    enemy.hitFlash = 0.16;
    this.events.push({ type: "hit" });
    if (enemy.health <= 0) {
      enemy.alive = false;
      this.stats.enemiesDefeated += 1;
      this.inventory.scrap += 2;
      this.stats.scrapSalvaged += 2;
      this.events.push({ type: "defeat", position: { ...enemy.position } });
      this.notify("Husk neutralized: +2 scrap");
    }
    this.emit();
  }

  private stepEnemies(dt: number): void {
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      const dx = this.player.position.x - enemy.position.x;
      const dz = this.player.position.z - enemy.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > ENEMY_RANGE) continue;
      enemy.yaw = Math.atan2(dx, dz);
      if (distance > 1.45) {
        const step = ENEMY_SPEED * dt;
        const nextX = enemy.position.x + (dx / distance) * step;
        const nextZ = enemy.position.z + (dz / distance) * step;
        const enemyRadius = 0.34;
        const enemyHeight = 1.9;

        // Move each horizontal axis independently so zombies slide along props
        // instead of getting stuck when they approach a fence or vehicle corner.
        const xCandidate = { ...enemy.position, x: nextX };
        const groundX = this.world.surfaceY(Math.floor(nextX), Math.floor(enemy.position.z));
        if (
          Math.abs(groundX - enemy.position.y) <= 1.05
          && !isBlockedByStaticProps(this.world, xCandidate, enemyRadius, enemyHeight)
        ) enemy.position.x = nextX;

        const zCandidate = { ...enemy.position, z: nextZ };
        const groundZ = this.world.surfaceY(Math.floor(enemy.position.x), Math.floor(nextZ));
        if (
          Math.abs(groundZ - enemy.position.y) <= 1.05
          && !isBlockedByStaticProps(this.world, zCandidate, enemyRadius, enemyHeight)
        ) enemy.position.z = nextZ;

        const ground = this.world.surfaceY(Math.floor(enemy.position.x), Math.floor(enemy.position.z));
        enemy.position.y += (ground - enemy.position.y) * Math.min(1, dt * 10);
      } else if (enemy.attackCooldown <= 0) {
        enemy.attackCooldown = 1.35;
        this.damagePlayer(this.hasArmor ? 4 : 8);
      }
    }
  }

  private damagePlayer(amount: number): void {
    if (this.mode === "dead") return;
    this.player.health = Math.max(0, this.player.health - amount);
    this.sinceDamage = 0;
    this.events.push({ type: "hurt" });
    if (this.player.health <= 0) {
      this.mode = "dead";
      this.notify("The wasteland took you.");
    }
    this.emit();
  }

  useBandage(): void {
    if (this.inventory.bandages <= 0) {
      this.notify("No field dressings. Craft one with 3 brittlebrush fiber.");
      return;
    }
    if (this.player.health >= 100) {
      this.notify("You are already at full health.");
      return;
    }
    this.inventory.bandages -= 1;
    this.player.health = Math.min(100, this.player.health + 40);
    this.events.push({ type: "heal" });
    this.notify("Field dressing applied: +40 health");
  }

  craft(recipeId: string): void {
    const recipe = RECIPES.find((entry) => entry.id === recipeId);
    if (!recipe || !canCraft(recipe, this.inventory)) return;
    if (recipe.id === "wrench" && this.hasWrench) return;
    if (recipe.id === "armor" && this.hasArmor) return;
    if (!spendRecipe(recipe, this.inventory)) return;
    if (recipe.id === "wrench") this.hasWrench = true;
    if (recipe.id === "armor") this.hasArmor = true;
    if (recipe.id === "bandage") this.inventory.bandages += 1;
    this.events.push({ type: "craft" });
    this.notify(`${recipe.name} crafted`);
  }

  drainEvents(): GameEvent[] {
    const drained = this.events;
    this.events = [];
    return drained;
  }

  objective(): { title: string; detail: string; progress: number } {
    if (this.stats.scrapSalvaged < 5) {
      return { title: "SALVAGE THE OLD WORLD", detail: `Recover scrap from rust and supply caches · ${this.stats.scrapSalvaged}/5`, progress: this.stats.scrapSalvaged / 5 };
    }
    if (!this.hasWrench) return { title: "MAKE YOUR OWN LUCK", detail: "Open crafting with E and build a pipe wrench", progress: 0.66 };
    if (this.stats.enemiesDefeated < 3) {
      return { title: "RECLAIM THE RUINS", detail: `Defeat roaming husks · ${this.stats.enemiesDefeated}/3`, progress: this.stats.enemiesDefeated / 3 };
    }
    return { title: "THE WASTELAND IS YOURS", detail: "Explore, rebuild, and make this place home", progress: 1 };
  }

  resetInput(input: InputState): void {
    Object.assign(input, emptyInput());
  }

  isPositionBlocked(position: Vec3): boolean {
    return isSolid(this.world.get(Math.floor(position.x), Math.floor(position.y), Math.floor(position.z)));
  }

  private distance(a: Vec3, b: Vec3): number {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  }
}
