# Pen Clash! — 2D Physics Desk Duel

Pen Clash! brings classic school-desk pen fighting into a crisp 60 FPS browser duel where two players—or one player against a smart AI—pull back, aim, and flick physical pens across a warm oak classroom desk to knock their rival off the edge. Designed specifically for CrazyGames.com, the build uses procedural HTML5 Canvas 2D rendering and synthesized Web Audio sound effects to stay lightweight, instant-loading, and responsive across desktop, Chromebook, and touch devices.

## User Review & Critical Decisions

> [!IMPORTANT]
> Your Phase 1 choices are locked into this blueprint. Review the key gameplay and compliance defaults below before proceeding to the build.

- **Confirmed Pacing Mode**: **Alternating Turns with Simultaneous Option** — Players can toggle between classic **Turn-Based Duel** (strategic alternating shots) and **Frenzy Mode** (simultaneous real-time flicking powered by regenerating stamina meters).
- **Confirmed Visual Theme**: **Warm Oak Classroom Desk** — Sunlit oak wood grain, ruled notebook paper mat, pencil shavings, and tactile stationery props.
- **Confirmed Arena Variety**: **3 Selectable Desks** — Three distinct desk layouts with unique hazards and obstacles (Study Desk, Art Table, Exam Hall).
- **Recommended Pen Arsenal & Progression**: Five distinct pen archetypes (Classic Ballpoint, Heavy Brass Fountain, Wide Chisel Marker, Bouncy Gel Clicker, and Precision Drafting Pencil) unlocked via match coins/wins or a temporary rewarded-ad trial.

---

## 1. Overview & Core Concept

- **What It Does**: A physics-driven 2D top-down arena brawler where each player controls a rigid-body pen with realistic center-of-mass rotation, angular momentum, friction, and bounce restitution. Players flick their pens by dragging backward (slingshot style) or using keyboard aim-and-charge controls to collide with, spin, and shove the opponent off the desk edge.
- **Target Audience**: CrazyGames desktop, Chromebook, and mobile touch players seeking quick, punchy 1-to-2-minute matches solo against AI or locally with a friend on the same screen.
- **Key Value & Retention**: Instant zero-asset-bloat load (< 1 MB total), unmistakable tactile impact ("hit-stop" freeze frames, wood-and-plastic clack audio, comic sparks, dramatic tumble-off-desk gravity animation), unlockable pen classes with genuine physics differences, and Best-of-3 / Best-of-5 match stakes.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Instant Boot & Title Lobby**:
   - Displays the warm oak classroom desk live in the background with two idle pens resting on a ruled notebook sheet.
   - Clean single-screen setup controls: **Mode** (`1P vs AI` / `2P Local`), **Pacing** (`Turn-Based` / `Simultaneous`), **Arena Selector** (3 desk cards), and **Pen Loadout Drawer** (unlockable pens with Mass/Speed/Bounce bars).
   - Persistent top-right utility bar with **Mute/Unmute Audio** and **How to Play**.
2. **Active Desk Duel**:
   - **Turn-Based Pacing**: Active player's pen highlights with a subtle warm amber halo; drag back from anywhere near the pen (or use `WASD`/Arrows + `Space` charge) to preview a dotted ballistic trajectory vector and power arc, then release to flick. Once both pens settle below the velocity threshold, control passes (or AI calculates a bank/direct shot after a natural 650ms pause).
   - **Simultaneous Pacing**: Both pens have independent 100% stamina bars that recharge smoothly; Player 1 (`WASD` + `Space` or Left-half touch/mouse) and Player 2 (`Arrows` + `Enter` or Mouse drag) can flick whenever charged, creating chaotic mid-desk collisions.
   - **Knockout & Fall Physics**: When a pen's center of mass crosses the desk perimeter, it transitions into a dramatic 2.5D tumble state—shrinking, spinning faster, and casting a fading drop shadow onto the classroom floor below—followed by round scoring and a brief celebration banner.
3. **Round Break, Perks & Victory**:
   - Between rounds or upon losing a match point, players can optionally trigger a **Rewarded Ad Perk** (e.g., *Second Wind Revive* or *Heavy Power-Hit Boost* for the next shot) or proceed cleanly to the next round (with midgame ad checks at natural match breaks).
   - Match end displays round breakdown, earned Chalk Coins, win-streak updates, and single-click **Play Again** or **Change Desk** actions.

### Visual Identity & Theme

- **Aesthetic Direction**: Nostalgic, sunlit **Warm Oak Classroom Desk** crafted with crisp vector-style procedural Canvas 2D textures—never flat solid fills, and free of neon/cyberpunk clichés.
- **Color Palette (60-30-10 Budget)**:
  - *60% Dominant Arena Surface*: Warm honey oak grain (`#C68B59` / `#A96E3D`) bordered by deep classroom floor shadow (`#2B2118`) so the drop-off edge is unmistakable at a glance.
  - *30% Structural Surfaces & Props*: Cream notebook mat (`#FAF6EE`) with faint cyan ruling (`#BAE6FD`) and pink margin line (`#FDA4AF`), dark slate HUD panels (`#1E293B`) with crisp bone-white typography (`#F8FAFC`).
  - *10% Focal Accents & Player Identity*: Player 1 Crimson (`#E11D48`) vs. Player 2 Cobalt (`#2563EB`), paired with Victory Amber (`#F59E0B`) and non-hue-only text/icon badges (`P1`, `P2`, `TURN`, `STAMINA`).
- **Typography & Hierarchy**:
  - *Display Face*: `Bricolage Grotesque` or `Outfit` (bold, characterful geometric sans) for titles, knockout callouts, and round headers.
  - *Body & Controls*: `Plus Jakarta Sans` for crisp legible setup labels and modals.
  - *Scores & Telemetry*: Monospace tabular numerals (`tabular-nums`) for round scores, power percentages, and cooldown timers.
- **Three Selectable Desk Arenas**:
  1. **Homeroom Study Desk**: Ruled notebook center mat + two angled rubber erasers acting as high-bounce bumpers.
  2. **Art Studio Table**: Wooden ruler guardrail along partial edges + glossy spilled ink puddles that apply viscous drag and leave temporary ink trails.
  3. **Finals Exam Desk**: Tighter surface area with a central brass compass pivot obstacle and a subtle warning strip near the cliff edge.

### Interactive Feedback & Motion

- **Physics & Impact Juice**: 35ms–55ms hit-stop freeze on high-velocity collisions, directional screen shake scaled to impulse force, comic starburst sparks (`CLACK!`, `SMACK!`), graphite/chalk dust puffs, and rotating 2D rigid-body capsules.
- **Procedural Web Audio Engine**: Zero MP3 downloads—synthesized plastic pen clacks, metallic brass pings, soft rubber eraser thuds, paper slide friction hiss, flick whoosh, and upbeat victory chimes, all gated behind a master Mute/Unmute toggle and automatic ad-mute hooks.
- **Viewport & Scroll Lock**: Full-bleed responsive 16:9 canvas stage centered in the viewport; explicit `preventDefault()` on `wheel` and gameplay keys (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Space`) so embedded CrazyGames iframes never scroll.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Custom Rigid-Body Capsule Physics vs. External Physics Library**
  - *Chosen Approach*: Purpose-built 2D rigid-body capsule physics engine (Oriented Bounding Box / capsule segment-to-segment collision with rotational torque, impulse resolution, and surface-zone friction).
  - *Why*: Pens are long, thin shapes—circle colliders feel fake when pens clip at the tips. A dedicated capsule/segment solver handles tip-flick spins, grazing deflections, and authentic lever-arm rotation while adding < 15 KB to the bundle (versus 300+ KB for generic engines).
  - *Alternatives Considered*: Matter.js or Planck.js; rejected to keep bundle size ultra-lightweight (< 1 MB) and avoid tunneling/sleeping jitter on slow pen slides.

- **Decision 2: Procedural Canvas Textures & Web Audio vs. External Sprites/Audio**
  - *Chosen Approach*: Offscreen-cached procedural Canvas 2D oak grain, notebook grid, and detailed multi-part pen illustrations (barrel, clip, grip, nib, cap) paired with Web Audio API sound synthesis.
  - *Why*: Guarantees sub-second boot times and keeps the final flat-zipped distribution well under the 15 MB CrazyGames cap (estimated < 500 KB total) with zero external network failures.
  - *Alternatives Considered*: Raster PNG spritesheets and MP3 packs; unnecessary for crisp vector-like stationery visuals and would inflate load times.

- **Decision 3: Dual-Mode Input Architecture (Touch/Mouse Slingshot + Keyboard)**
  - *Chosen Approach*: Universal pointer drag-and-release slingshot on the canvas (supporting multi-touch for Simultaneous mode) alongside dedicated keyboard controls (`WASD`+`Space` for P1, `Arrows`+`Enter` for P2) and a smart AI opponent in 1P mode.
  - *Why*: Satisfies Chromebook trackpad players, desktop mouse users, mobile touchscreens, and two friends sharing one keyboard without forcing awkward control schemes.

- **Decision 4: Isolated CrazyGames SDK v3 Wrapper (`CGManager`)**
  - *Chosen Approach*: Dedicated SDK bridge module checking `window.CrazyGames?.SDK` with graceful `localhost` no-op mocks, automatic `localStorage` fallback for `SDK.data`, and strict ad-lifecycle hooks (`adStarted` mutes audio & pauses loop; `adFinished`/`adError` restores state).
  - *Why*: Ensures 100% CrazyGames QA compliance in production while remaining seamlessly testable locally during development.

---

## 4. Technical Architecture & Data Strategy

### System Architecture Diagram

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         CrazyGames Host / Browser                         │
│   <script src="crazygames-sdk-v3.js">  +  Scroll Lock (wheel / keydown)   │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │
                                ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                      CGManager & Persistence Layer                        │
│  • init(), loadingStart/Stop(), gameplayStart/Stop(), happytime()         │
│  • requestAd("midgame" | "rewarded") with pause/mute lifecycle            │
│  • Save/Load profiles, unlocks, coins (SDK.data -> localStorage fallback) │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │
          ┌─────────────────────┼─────────────────────┐
          ▼                     ▼                     ▼
┌───────────────────┐ ┌───────────────────┐ ┌───────────────────────────────┐
│  React Shell &    │ │  60 FPS Game      │ │  Procedural Audio &           │
│  State Machine    │ │  Physics Engine   │ │  Canvas 2D Renderer           │
│  • TITLE_MENU     │◄┼► • Capsule Collide│◄┼► • Cached Oak/Paper Desk      │
│  • PLAYING        │ │  • Torque & Spin  │ │  • Multi-part Pen Drawing     │
│  • PAUSED         │ │  • Obstacle Zones │ │  • Sparks, Dust & Hit-Stop    │
│  • ROUND_SUMMARY  │ │  • AI Shot Solver │ │  • Web Audio Clack/Ping/Whoosh│
│  • GAME_OVER      │ │  • Fall-Off State │ │  • Master Mute State          │
└───────────────────┘ └───────────────────┘ └───────────────────────────────┘
```

### Data Model & State

- **Game State Machine**: `'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROUND_SUMMARY' | 'GAME_OVER'`.
- **Match Config**: `{ mode: '1P_AI' | '2P_LOCAL', pacing: 'TURN_BASED' | 'SIMULTANEOUS', aiDifficulty: 'EASY' | 'MEDIUM' | 'HARD', arenaId: 'STUDY' | 'ART' | 'EXAM', roundsToWin: 2 | 3 }`.
- **Pen Archetype Spec**: `{ id, name, length, radius, mass, restitution, friction, powerMultiplier, unlockCost, description }` — directly drives both physics calculations and visual barrel rendering.
- **Persistent Player Profile (`SDK.data` / `localStorage`)**: `{ coins, wins, streak, unlockedPenIds, selectedP1Pen, selectedP2Pen, audioMuted }`.

### Interactive Component & State Mapping

- **Title & Setup Overlay**: Mode toggles, arena picker cards, pen loadout drawer, and `"Start Match"` button -> invokes `CGManager.gameplayStart()`, initializes desk & pen rigid bodies, and locks scroll listeners.
- **In-Game HUD**: Compact top strip showing P1/P2 score pips, active turn banner or dual stamina gauges, current round counter, Power-Hit perk trigger (`rewarded` ad when eligible), Pause button, and mandatory **Mute/Unmute** toggle.
- **Canvas Input Controller**: Translates mouse/touch pointer down-drag-release (relative to active player's pen) and keyboard hold-to-charge sweeps into launch impulse vectors; updates live trajectory preview arc and power meter without React re-render overhead.
- **Round & Match Modals**: Triggered cleanly when a pen falls off the desk; handles optional **Second Wind Revive** (`rewarded` ad once per match on loss), **Midgame Ad** transition between matches, and instant **Play Again** reset without page reload.

### Packaging & Bundle Strategy

- Vite configuration uses relative asset resolution (`base: './'`) so the production build compiles cleanly into a flat distribution directory with `index.html` at the root, ready to zip directly for CrazyGames submission.
- Zero raster image packs or external audio files; total production bundle size stays well under **500 KB** (less than 5% of CrazyGames' 15 MB limit).
