import { ArrowRight, Backpack, Check, ChevronRight, Heart, Mouse, Move, Pickaxe, Shield, Skull, X } from "lucide-react";
import { HOTBAR } from "../sim/blocks";
import { canCraft, RECIPES } from "../sim/crafting";
import type { AfterfallGame } from "../sim/AfterfallGame";
import type { GameSnapshot } from "../sim/types";

type HudProps = {
  game: AfterfallGame;
  snapshot: GameSnapshot;
  onPlay: () => void;
  onCrafting: () => void;
};

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? "brand--compact" : ""}`}>
      <span className="brand__mark">A<span>/</span>F</span>
      <div>
        <div className="brand__name">AFTERFALL</div>
        {!compact && <div className="brand__sub">A WORLD WORTH REBUILDING</div>}
      </div>
    </div>
  );
}

function StartScreen({ onPlay }: { onPlay: () => void }) {
  return (
    <div className="screen start-screen">
      <div className="start-top"><Brand /><span className="build-label">WORLD 01&nbsp;&nbsp; / &nbsp;&nbsp;RELAXED SURVIVAL</span></div>
      <div className="start-content">
        <div className="eyebrow"><span /> THE OLD WORLD IS GONE</div>
        <h1>BUILD WHAT<br /><em>COMES AFTER.</em></h1>
        <p className="start-copy">An open-world voxel sandbox in the ruins of civilization. Scavenge what remains. Build without limits. Make the wasteland yours.</p>
        <button className="primary-button" onClick={onPlay}>ENTER THE WASTELAND <ArrowRight size={20} /></button>
        <div className="start-meta"><span>∞ &nbsp; UNLIMITED BUILDING</span><span>NO HUNGER</span><span>HOSTILE WILDLIFE</span></div>
      </div>
      <div className="field-note">
        <div className="panel-kicker">FIELD NOTES / 001</div>
        <h2>NOTHING HERE<br />STAYS RUINED.</h2>
        <div className="field-rule" />
        <div className="field-row"><Pickaxe size={18} /><div><strong>SALVAGE</strong><span>Break blocks and open forgotten supply caches.</span></div></div>
        <div className="field-row"><Backpack size={18} /><div><strong>MAKE &amp; BUILD</strong><span>Craft gear. Place any block without a resource cost.</span></div></div>
        <div className="field-row"><Skull size={18} /><div><strong>STAY ALIVE</strong><span>Roam freely, but watch for husks in the ruins.</span></div></div>
      </div>
      <div className="controls-strip">
        <span><kbd>W A S D</kbd> MOVE</span><span><Mouse size={14} /> LOOK</span><span><kbd>LMB</kbd> MINE / ATTACK</span><span><kbd>RMB</kbd> PLACE</span><span><kbd>E</kbd> CRAFT</span>
      </div>
    </div>
  );
}

function Objective({ game }: { game: AfterfallGame }) {
  const objective = game.objective();
  return (
    <div className="objective-panel">
      <div className="panel-kicker">CURRENT OBJECTIVE <span>01—03</span></div>
      <h3>{objective.title}</h3>
      <p>{objective.detail}</p>
      <div className="objective-track"><span style={{ width: `${Math.min(100, objective.progress * 100)}%` }} /></div>
    </div>
  );
}

function Crafting({ game, snapshot, onClose }: { game: AfterfallGame; snapshot: GameSnapshot; onClose: () => void }) {
  return (
    <div className="screen modal-screen">
      <section className="crafting-panel" aria-label="Field crafting">
        <div className="crafting-head">
          <div><div className="eyebrow"><span /> FIELD WORKBENCH</div><h2>MAKE DO. MAKE MORE.</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close crafting"><X /></button>
        </div>
        <div className="salvage-line">
          <span>SALVAGE ON HAND</span>
          <strong>{snapshot.inventory.scrap} SCRAP</strong><strong>{snapshot.inventory.wood} TIMBER</strong><strong>{snapshot.inventory.fiber} FIBER</strong>
        </div>
        <div className="recipe-list">
          {RECIPES.map((recipe, index) => {
            const owned = recipe.id === "wrench" ? snapshot.hasWrench : recipe.id === "armor" ? snapshot.hasArmor : false;
            const affordable = canCraft(recipe, snapshot.inventory);
            return (
              <article className="recipe" key={recipe.id}>
                <div className={`recipe-icon recipe-icon--${recipe.id}`}>{recipe.id === "wrench" ? <Pickaxe /> : recipe.id === "armor" ? <Shield /> : <Heart />}</div>
                <div className="recipe-copy"><span className="recipe-number">0{index + 1}</span><h3>{recipe.name}</h3><p>{recipe.description}</p><div className="recipe-cost">{Object.entries(recipe.cost).map(([item, amount]) => <span key={item}>{amount} {item}</span>)}</div></div>
                <button disabled={owned || !affordable} onClick={() => game.craft(recipe.id)} className="craft-button">{owned ? <><Check size={16} /> OWNED</> : affordable ? <>CRAFT <ChevronRight size={16} /></> : "NEED SALVAGE"}</button>
              </article>
            );
          })}
        </div>
        <div className="crafting-foot"><span>Building blocks are unlimited. Salvage is for gear.</span><button onClick={onClose}>BACK TO THE WASTELAND <ArrowRight size={16} /></button></div>
      </section>
    </div>
  );
}

export function GameHud({ game, snapshot, onPlay, onCrafting }: HudProps) {
  if (snapshot.mode === "menu") return <StartScreen onPlay={onPlay} />;
  if (snapshot.crafting) return <Crafting game={game} snapshot={snapshot} onClose={onPlay} />;
  if (snapshot.mode === "dead") {
    return <div className="screen modal-screen death-screen"><div className="death-content"><Skull size={42} /><div className="eyebrow">SIGNAL LOST</div><h1>THE WASTELAND<br />TOOK YOU.</h1><p>Your buildings and salvage are still here. Get back out there.</p><button className="primary-button" onClick={onPlay}>RETURN TO CHECKPOINT <ArrowRight size={18} /></button></div></div>;
  }
  if (snapshot.mode === "paused") {
    return <div className="screen modal-screen"><div className="pause-panel"><Brand /><div className="eyebrow"><span /> GAME PAUSED</div><h2>TAKE A BREATH.</h2><p>The husks can wait. Your world is exactly where you left it.</p><button className="primary-button" onClick={onPlay}>KEEP EXPLORING <ArrowRight size={18} /></button><button className="secondary-button" onClick={onCrafting}><Backpack size={17} /> OPEN FIELD CRAFTING</button><div className="pause-help">WASD to move · Space to jump · Shift to sprint<br />Left click to mine · Right click to build · Q to heal</div></div></div>;
  }

  const degrees = ((-snapshot.yaw * 180 / Math.PI) % 360 + 360) % 360;
  const cardinal = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(degrees / 45) % 8] ?? "N";
  const minutes = Math.floor(snapshot.elapsed / 60).toString().padStart(2, "0");
  const seconds = Math.floor(snapshot.elapsed % 60).toString().padStart(2, "0");
  return (
    <div className="hud">
      <div className="hud-top-left"><Brand compact /><div className="health-block"><div className="health-label"><Heart size={14} fill="currentColor" /> VITALS <strong>{snapshot.health}</strong></div><div className="health-track"><span style={{ width: `${snapshot.health}%` }} /></div><div className="status-line">{snapshot.hasArmor ? <><Shield size={12} /> SCRAP ARMORED</> : "UNARMORED"}<span>HEALTH REGEN ACTIVE</span></div></div></div>
      <div className="compass"><span>W</span><span className="compass-minor">·</span><strong>{cardinal}</strong><span className="compass-minor">·</span><span>E</span><div className="compass-notch" /></div>
      <div className="hud-top-right"><div className="world-time"><span>DAY 01</span><strong>DUSK</strong><span>{minutes}:{seconds}</span></div><Objective game={game} /></div>
      <div className="crosshair"><i /><i /><i /><i />{snapshot.targetName && <span>{snapshot.targetName}</span>}{snapshot.miningProgress > 0 && <b style={{ background: `conic-gradient(#e6b566 ${snapshot.miningProgress * 360}deg, rgba(255,255,255,.16) 0deg)` }} />}</div>
      {snapshot.message && <div className="toast-message">{snapshot.message}</div>}
      {snapshot.nearbyEnemies > 0 && <div className="danger-indicator"><span /> {snapshot.nearbyEnemies} HUSK{snapshot.nearbyEnemies > 1 ? "S" : ""} NEARBY</div>}
      <div className="hud-bottom-left"><div className="controls-hint"><span><kbd>SHIFT</kbd> SPRINT</span><span><kbd>SPACE</kbd> JUMP</span><span><kbd>E</kbd> CRAFT</span><span><kbd>Q</kbd> BANDAGE</span></div><div className="world-label"><span /> WORLD 01 &nbsp;·&nbsp; THE CINDER FLATS</div></div>
      <div className="hotbar" aria-label="Building hotbar">
        {HOTBAR.map((slot, index) => {
          const count = slot.block ? "∞" : slot.item ? snapshot.inventory[slot.item] : snapshot.hasWrench ? "II" : "I";
          return <button key={slot.label} className={`hotbar-slot ${snapshot.selectedSlot === index ? "is-selected" : ""}`} onClick={() => game.selectSlot(index)} aria-label={`${index + 1}: ${slot.label}`}><span className="slot-key">{index + 1}</span><span className="slot-icon" style={{ "--slot-color": slot.color } as React.CSSProperties}>{index === 0 ? <Pickaxe size={23} /> : index === 5 ? <Heart size={21} /> : <i />}</span><span className="slot-name">{index === 0 && snapshot.hasWrench ? "PIPE WRENCH" : slot.label}</span><strong className="slot-count">{count}</strong></button>;
        })}
      </div>
      <div className="hud-bottom-right"><span>SALVAGED</span><strong>{snapshot.stats.scrapSalvaged.toString().padStart(2, "0")}</strong><div><Move size={13} /> {snapshot.stats.blocksPlaced} BUILT</div></div>
    </div>
  );
}
