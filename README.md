# Pen Clash!

Classic school-desk pen fighting reimagined as a fast-paced 2D physics duel for **1P vs CPU (10 Frenzy Levels)**, **2P Same-Device**, and **Online Multiplayer**.

## Features

- **10-Level CPU Frenzy Campaign**: Battle across escalating desk arenas with AI trajectory simulation, boss mass scaling, and coin rewards.
- **Online Multiplayer Rooms**: Host or join 5-letter room codes over WebSockets (`/ws`) in real-time **Frenzy** or **Turn-Based** modes.
- **2P Same-Device Mode**:
  - **Frenzy (Real-Time)**: Player 1 (`WASD` aim + `Space` flick + `Q`/`E` Powerdrive) vs Player 2 (`Arrow Keys` aim + `Enter` flick + `/` or `Shift` Powerdrive).
  - **Turn-Based**: Mouse or touch drag-and-flick turns on one screen.
- **5 Unlockable Pens & Unique Right-Click Powerdrives**:
  - **Classic Clicker** (Starter) — *Fireball*: Explosive flame orb aimed at your cursor.
  - **Brass Fountain** (50 Coins) — *Thunderstrike*: Precision lightning strike at your cursor.
  - **Chisel Marker** (75 Coins) — *Seismic Wave*: 360° shockwave ring that blasts rivals away.
  - **Bouncy Gel Pen** (100 Coins) — *Ricochet Orb*: Plasma sphere that rebounds across the desk.
  - **Drafting Pencil** (135 Coins) — *Rail Beam*: Instant piercing beam across the entire desk.
- **6 Classroom Desk Arenas**: Homeroom Study Desk, Art Studio Table, Finals Exam Desk, Science Lab Bench, Drafting Fortress, and Principal's Gauntlet.
- **Zero External Assets**: Procedural HTML5 Canvas 2D rendering + synthesized Web Audio API SFX.

## Controls

| Action | Solo / Online | 2P Frenzy (Keyboard) |
| :--- | :--- | :--- |
| **Aim & Flick** | Drag from pen (or Mouse/Touch) | P1: `WASD` + `Space` · P2: `Arrows` + `Enter` |
| **Powerdrive** (at 100% Charge) | **Right-Click** (hold to aim crosshair, release to fire) | P1: `Q` / `E` · P2: `/` / `Shift` |
| **Mute / Pause** | Top HUD buttons (`Escape` to pause) | Top HUD buttons |



`vercel.json` is included for one-click import on Vercel:

1. Import your GitHub repository in **Vercel** (preset: Vite, build: `npm run build`, output: `dist`).
2. **Note on Online Multiplayer**: Vercel serverless functions do not host persistent raw WebSockets. Solo vs CPU and 2P Same-Device work out of the box on Vercel; to enable Online Multiplayer on a Vercel frontend, deploy the backend on Render/Railway and set `VITE_WS_URL=wss://<your-backend-domain>/ws` in Vercel's Environment Variables.
