import express from 'express';
import http from 'http';
import path from 'path';
import { performance } from 'perf_hooks';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { getArenaById, getPenById } from './src/data/catalog';
import {
  applyFlickImpulse,
  checkPowerUpPickups,
  createPenEntity,
  createPowerdriveEffect,
  isPenMoving,
  spawnDeskPowerUps,
  stepPhysics,
  stepPowerdrives,
  syncPenBuffStats,
} from './src/engine/physics';
import {
  ArenaId,
  DeskPowerUp,
  OnlineNetEvent,
  OnlinePenNetState,
  OnlineRoomInfo,
  OnlineStateSync,
  PacingMode,
  PenEntity,
  PlayerId,
  PowerdriveEffect,
} from './src/types/game';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const STAMINA_REGEN_PER_SEC = 42;
const FLICK_STAMINA_COST = 52;

interface RoomMember {
  ws: WebSocket;
  player: PlayerId;
}

interface OnlineRoom {
  code: string;
  host: RoomMember | null;
  guest: RoomMember | null;
  arenaId: ArenaId;
  pacing: PacingMode;
  roundsToWin: number;
  p1PenId: string;
  p2PenId: string;
  phase: 'WAITING' | 'PLAYING' | 'ROUND_SUMMARY' | 'GAME_OVER';
  pens: [PenEntity, PenEntity];
  powerUps: DeskPowerUp[];
  powerdrives: PowerdriveEffect[];
  p1Score: number;
  p2Score: number;
  currentRound: number;
  activeTurn: PlayerId;
  turnNumber: number;
  awaitingSettle: boolean;
  lastRoundWinner: PlayerId | null;
  lastKnockoutReason: string;
  fallReported: Set<PlayerId>;
  powerUpRespawnTimer: number;
  syncAccumulator: number;
  seq: number;
  p1AckSeq: number;
  p2AckSeq: number;
  pendingEvents: OnlineNetEvent[];
}

const rooms = new Map<string, OnlineRoom>();
const socketToRoom = new Map<WebSocket, { code: string; player: PlayerId }>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function sendJson(ws: WebSocket | undefined | null, payload: unknown): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

const r2 = (v: number): number => Math.round(v * 100) / 100;
const r3 = (v: number): number => Math.round(v * 1000) / 1000;

function serializePen(pen: PenEntity): OnlinePenNetState {
  return {
    player: pen.player,
    penId: pen.spec.id,
    x: r2(pen.x),
    y: r2(pen.y),
    vx: r2(pen.vx),
    vy: r2(pen.vy),
    angle: r3(pen.angle),
    omega: r3(pen.omega),
    falling: pen.falling,
    fallProgress: r3(pen.fallProgress),
    stamina: r2(pen.stamina),
    specialCharge: r2(pen.specialCharge),
    overdriveTimer: r2(pen.overdriveTimer),
    powerBoostReady: pen.powerBoostReady,
    heavyTurns: r2(pen.heavyTurns),
    bouncyTurns: r2(pen.bouncyTurns),
    nearEdge: pen.nearEdge,
    inInk: pen.inInk,
  };
}

function broadcastRoomInfo(room: OnlineRoom): void {
  const makeInfo = (myPlayer: PlayerId): OnlineRoomInfo => ({
    roomCode: room.code,
    myPlayer,
    hostConnected: Boolean(room.host),
    guestConnected: Boolean(room.guest),
    p1PenId: room.p1PenId,
    p2PenId: room.p2PenId,
    arenaId: room.arenaId,
    pacing: room.pacing,
    roundsToWin: room.roundsToWin,
    phase: room.phase,
  });

  if (room.host) {
    sendJson(room.host.ws, { type: 'room:info', info: makeInfo(1) });
  }
  if (room.guest) {
    sendJson(room.guest.ws, { type: 'room:info', info: makeInfo(2) });
  }
}

function broadcastStateSync(room: OnlineRoom): void {
  room.seq += 1;
  const sync: OnlineStateSync = {
    seq: room.seq,
    serverTime: Math.round(performance.now()),
    p1AckSeq: room.p1AckSeq,
    p2AckSeq: room.p2AckSeq,
    pens: [serializePen(room.pens[0]), serializePen(room.pens[1])],
    powerUps: room.powerUps,
    powerdrives: room.powerdrives.map((pd) => ({
      ...pd,
      x: r2(pd.x),
      y: r2(pd.y),
      vx: r2(pd.vx),
      vy: r2(pd.vy),
      radius: r2(pd.radius),
      life: r3(pd.life),
    })),
    p1Score: room.p1Score,
    p2Score: room.p2Score,
    currentRound: room.currentRound,
    roundsToWin: room.roundsToWin,
    activeTurn: room.activeTurn,
    turnNumber: room.turnNumber,
    awaitingSettle: room.awaitingSettle,
    lastRoundWinner: room.lastRoundWinner,
    lastKnockoutReason: room.lastKnockoutReason,
    phase: room.phase,
  };

  const events = room.pendingEvents.splice(0, room.pendingEvents.length);
  const raw = JSON.stringify({ type: 'state:sync', sync, events });
  if (room.host?.ws.readyState === WebSocket.OPEN) {
    room.host.ws.send(raw);
  }
  if (room.guest?.ws.readyState === WebSocket.OPEN) {
    room.guest.ws.send(raw);
  }
}

function setupRoomRound(room: OnlineRoom, starter: PlayerId): void {
  const arena = getArenaById(room.arenaId);
  const p1Spec = getPenById(room.p1PenId);
  const p2Spec = getPenById(room.p2PenId);
  room.pens = [
    createPenEntity(1, p1Spec, arena),
    createPenEntity(2, p2Spec, arena),
  ];
  room.powerUps = spawnDeskPowerUps(arena, [], room.pens, 2);
  room.powerdrives = [];
  room.activeTurn = starter;
  room.turnNumber = 1;
  room.awaitingSettle = false;
  room.fallReported.clear();
  room.powerUpRespawnTimer = 0;
  room.pendingEvents = [];
}

function removeMemberFromRoom(ws: WebSocket): void {
  const meta = socketToRoom.get(ws);
  if (!meta) return;
  socketToRoom.delete(ws);

  const room = rooms.get(meta.code);
  if (!room) return;

  if (meta.player === 1 && room.host?.ws === ws) {
    room.host = null;
  } else if (meta.player === 2 && room.guest?.ws === ws) {
    room.guest = null;
  }

  if (!room.host && !room.guest) {
    rooms.delete(room.code);
    return;
  }

  // Reset phase to waiting if opponent left during active match
  if (room.phase !== 'WAITING') {
    room.phase = 'WAITING';
    sendJson(room.host?.ws ?? room.guest?.ws, {
      type: 'room:opponent_left',
      message: 'Your friend disconnected from the room.',
    });
  }
  broadcastRoomInfo(room);
}

// 60 Hz Authoritative Simulation Loop with real-time delta accumulator
const TICK_MS = 1000 / 60;
const DT = 1 / 60;
let lastLoopTime = performance.now();
let simAccumulator = 0;

function stepActiveRoom(room: OnlineRoom): void {
  if (room.phase !== 'PLAYING') return;

  const arena = getArenaById(room.arenaId);

  if (room.pacing === 'SIMULTANEOUS') {
    room.pens[0].stamina = Math.min(100, room.pens[0].stamina + STAMINA_REGEN_PER_SEC * DT);
    room.pens[1].stamina = Math.min(100, room.pens[1].stamina + STAMINA_REGEN_PER_SEC * DT);

    for (const pen of room.pens) {
      if (pen.heavyTurns > 0) pen.heavyTurns = Math.max(0, pen.heavyTurns - DT * 0.28);
      if (pen.bouncyTurns > 0) pen.bouncyTurns = Math.max(0, pen.bouncyTurns - DT * 0.28);
    }

    if (room.powerUps.length < 2) {
      room.powerUpRespawnTimer += DT;
      if (room.powerUpRespawnTimer >= 5.5) {
        room.powerUpRespawnTimer = 0;
        room.powerUps = spawnDeskPowerUps(arena, room.powerUps, room.pens, 2);
      }
    }
  }

  const subSteps = 2;
  const subDt = DT / subSteps;
  for (let s = 0; s < subSteps; s++) {
    const events = stepPhysics(room.pens, arena, subDt);
    for (const ev of events) {
      if (ev.type === 'pen_clash') {
        if (ev.overdriveHit) {
          room.pendingEvents.push({
            kind: 'special_slam',
            x: ev.x,
            y: ev.y,
            speed: ev.speed,
            player: ev.aggressor,
          });
        } else {
          room.pendingEvents.push({
            kind: 'pen_clash',
            x: ev.x,
            y: ev.y,
            speed: ev.speed,
            matA: ev.matA,
            matB: ev.matB,
          });
        }
      } else if (ev.type === 'obstacle') {
        room.pendingEvents.push({
          kind: 'obstacle',
          x: ev.x,
          y: ev.y,
          speed: ev.speed,
          obstacleKind: ev.obstacleKind,
        });
      } else if (ev.type === 'ink_enter') {
        room.pendingEvents.push({
          kind: 'ink_enter',
          x: ev.x,
          y: ev.y,
          speed: ev.speed,
        });
      }
    }

    if (room.powerUps.length > 0) {
      const pickupRes = checkPowerUpPickups(room.pens, room.powerUps);
      if (pickupRes.collected.length > 0) {
        room.powerUps = pickupRes.remaining;
        for (const item of pickupRes.collected) {
          const pen = room.pens[item.player - 1];
          if (item.powerUp.kind === 'power') {
            pen.vx *= 1.24;
            pen.vy *= 1.24;
            pen.powerBoostReady = true;
          } else if (item.powerUp.kind === 'heavy') {
            pen.heavyTurns = 2;
            syncPenBuffStats(pen);
          } else {
            pen.bouncyTurns = 2;
            syncPenBuffStats(pen);
          }
          room.pendingEvents.push({
            kind: 'powerup',
            x: item.powerUp.x,
            y: item.powerUp.y,
            player: item.player,
            powerUpKind: item.powerUp.kind,
          });
        }
      }
    }

    if (room.powerdrives.length > 0) {
      const pdRes = stepPowerdrives(room.powerdrives, room.pens, arena, subDt);
      room.powerdrives = pdRes.remaining;
      for (const hit of pdRes.hits) {
        room.pendingEvents.push({
          kind: 'special_slam',
          x: hit.x,
          y: hit.y,
          player: hit.owner,
          powerdriveKind: hit.kind,
        });
      }
    }
  }

  for (const pen of room.pens) {
    if (pen.falling && !room.fallReported.has(pen.player)) {
      room.fallReported.add(pen.player);
      room.pendingEvents.push({
        kind: 'fall',
        x: pen.x,
        y: pen.y,
        player: pen.player,
      });
    }
  }

  const p1Down = room.pens[0].falling && room.pens[0].fallProgress >= 0.85;
  const p2Down = room.pens[1].falling && room.pens[1].fallProgress >= 0.85;
  if (p1Down || p2Down) {
    const winner: PlayerId = p1Down && !p2Down ? 2 : p2Down && !p1Down ? 1 : room.activeTurn;
    if (winner === 1) room.p1Score += 1;
    else room.p2Score += 1;
    room.lastRoundWinner = winner;
    const loserLabel = winner === 1 ? 'Player 2' : 'Player 1';
    room.lastKnockoutReason = `${loserLabel} tumbled off the ${arena.name}!`;

    const isMatchOver =
      room.p1Score >= room.roundsToWin || room.p2Score >= room.roundsToWin;
    room.phase = isMatchOver ? 'GAME_OVER' : 'ROUND_SUMMARY';
    broadcastRoomInfo(room);
    broadcastStateSync(room);
    return;
  }

  if (room.pacing === 'TURN_BASED') {
    const moving = isPenMoving(room.pens[0]) || isPenMoving(room.pens[1]);
    if (room.awaitingSettle && !moving && room.powerdrives.length === 0) {
      const finished = room.pens[room.activeTurn - 1];
      if (finished.heavyTurns > 0) finished.heavyTurns = Math.max(0, finished.heavyTurns - 1);
      if (finished.bouncyTurns > 0) finished.bouncyTurns = Math.max(0, finished.bouncyTurns - 1);
      syncPenBuffStats(finished);

      room.awaitingSettle = false;
      room.activeTurn = room.activeTurn === 1 ? 2 : 1;
      room.turnNumber += 1;
      if (room.turnNumber % 2 === 1 && room.powerUps.length < 2) {
        room.powerUps = spawnDeskPowerUps(arena, room.powerUps, room.pens, 2);
      }
      room.syncAccumulator = 1; // push turn transition immediately
    }
  }

  const hasMotion =
    isPenMoving(room.pens[0]) ||
    isPenMoving(room.pens[1]) ||
    room.pens[0].falling ||
    room.pens[1].falling ||
    room.powerdrives.length > 0 ||
    (room.pacing === 'SIMULTANEOUS' &&
      (room.pens[0].stamina < 100 || room.pens[1].stamina < 100));

  const syncInterval = hasMotion ? 1 / 60 : 0.1;
  room.syncAccumulator += DT;
  if (room.syncAccumulator >= syncInterval || room.pendingEvents.length > 0) {
    room.syncAccumulator = 0;
    broadcastStateSync(room);
  }
}

setInterval(() => {
  const now = performance.now();
  const elapsed = Math.min(0.065, Math.max(0, (now - lastLoopTime) / 1000));
  lastLoopTime = now;
  simAccumulator += elapsed;

  let steps = 0;
  while (simAccumulator >= DT && steps < 4) {
    for (const room of rooms.values()) {
      stepActiveRoom(room);
    }
    simAccumulator -= DT;
    steps++;
  }
}, TICK_MS);

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    perMessageDeflate: false,
  });

  wss.on('connection', (ws, req) => {
    req.socket.setNoDelay(true);
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'net:ping') {
        sendJson(ws, {
          type: 'net:pong',
          clientTs: Number(msg.clientTs) || 0,
          serverTs: Math.round(performance.now()),
        });
        return;
      }

      if (type === 'room:create') {
        removeMemberFromRoom(ws);
        const code = generateRoomCode();
        const arenaId = (['study', 'art', 'exam', 'lab', 'geometry', 'library'].includes(String(msg.arenaId))
          ? String(msg.arenaId)
          : 'study') as ArenaId;
        const pacing = (msg.pacing === 'TURN_BASED' ? 'TURN_BASED' : 'SIMULTANEOUS') as PacingMode;
        const roundsToWin = msg.roundsToWin === 3 ? 3 : 2;
        const p1PenId = typeof msg.penId === 'string' ? msg.penId : 'classic_ballpoint';

        const arena = getArenaById(arenaId);
        const room: OnlineRoom = {
          code,
          host: { ws, player: 1 },
          guest: null,
          arenaId,
          pacing,
          roundsToWin,
          p1PenId,
          p2PenId: 'classic_ballpoint',
          phase: 'WAITING',
          pens: [
            createPenEntity(1, getPenById(p1PenId), arena),
            createPenEntity(2, getPenById('classic_ballpoint'), arena),
          ],
          powerUps: [],
          powerdrives: [],
          p1Score: 0,
          p2Score: 0,
          currentRound: 1,
          activeTurn: 1,
          turnNumber: 1,
          awaitingSettle: false,
          lastRoundWinner: null,
          lastKnockoutReason: '',
          fallReported: new Set(),
          powerUpRespawnTimer: 0,
          syncAccumulator: 0,
          seq: 0,
          p1AckSeq: 0,
          p2AckSeq: 0,
          pendingEvents: [],
        };

        rooms.set(code, room);
        socketToRoom.set(ws, { code, player: 1 });
        broadcastRoomInfo(room);
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Room "${code}" not found.` });
          return;
        }
        if (room.guest && room.guest.ws !== ws) {
          sendJson(ws, { type: 'room:error', message: `Room "${code}" is already full.` });
          return;
        }
        removeMemberFromRoom(ws);
        room.guest = { ws, player: 2 };
        if (typeof msg.penId === 'string') {
          room.p2PenId = msg.penId;
        }
        socketToRoom.set(ws, { code, player: 2 });
        broadcastRoomInfo(room);
        return;
      }

      const meta = socketToRoom.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.code);
      if (!room) return;

      if (type === 'room:config' && meta.player === 1 && room.phase === 'WAITING') {
        if (['study', 'art', 'exam', 'lab', 'geometry', 'library'].includes(String(msg.arenaId))) {
          room.arenaId = String(msg.arenaId) as ArenaId;
        }
        if (msg.pacing === 'TURN_BASED' || msg.pacing === 'SIMULTANEOUS') {
          room.pacing = msg.pacing;
        }
        if (msg.roundsToWin === 2 || msg.roundsToWin === 3) {
          room.roundsToWin = msg.roundsToWin;
        }
        broadcastRoomInfo(room);
        return;
      }

      if (type === 'room:selectPen' && typeof msg.penId === 'string') {
        if (meta.player === 1) room.p1PenId = msg.penId;
        else room.p2PenId = msg.penId;
        broadcastRoomInfo(room);
        return;
      }

      if (type === 'room:start' && meta.player === 1) {
        if (!room.guest) {
          sendJson(ws, { type: 'room:error', message: 'Waiting for a friend to join!' });
          return;
        }
        room.p1Score = 0;
        room.p2Score = 0;
        room.currentRound = 1;
        room.lastRoundWinner = null;
        room.lastKnockoutReason = '';
        setupRoomRound(room, 1);
        room.phase = 'PLAYING';
        broadcastRoomInfo(room);
        broadcastStateSync(room);
        return;
      }

      if (type === 'room:nextRound' && (room.phase === 'ROUND_SUMMARY' || room.phase === 'GAME_OVER')) {
        if (room.phase === 'GAME_OVER') {
          room.p1Score = 0;
          room.p2Score = 0;
          room.currentRound = 1;
          setupRoomRound(room, 1);
        } else {
          room.currentRound += 1;
          setupRoomRound(room, room.currentRound % 2 === 1 ? 1 : 2);
        }
        room.phase = 'PLAYING';
        broadcastRoomInfo(room);
        broadcastStateSync(room);
        return;
      }

      if (type === 'room:flick' && room.phase === 'PLAYING') {
        const pen = room.pens[meta.player - 1];
        if (!pen || pen.falling) return;

        if (room.pacing === 'TURN_BASED') {
          if (room.awaitingSettle || room.activeTurn !== meta.player) return;
          room.awaitingSettle = true;
        } else {
          if (pen.stamina < FLICK_STAMINA_COST) return;
          pen.stamina = Math.max(0, pen.stamina - FLICK_STAMINA_COST);
        }

        const dirX = Number(msg.dirX) || 0;
        const dirY = Number(msg.dirY) || 0;
        const power = Math.max(0.08, Math.min(1, Number(msg.power) || 0.5));
        const grabOffset =
          msg.grabOffset && typeof msg.grabOffset === 'object'
            ? {
                x: Number((msg.grabOffset as { x?: number }).x) || 0,
                y: Number((msg.grabOffset as { y?: number }).y) || 0,
              }
            : undefined;

        const clientSeq = Number(msg.clientSeq) || 0;
        if (clientSeq > 0) {
          if (meta.player === 1) room.p1AckSeq = Math.max(room.p1AckSeq, clientSeq);
          else room.p2AckSeq = Math.max(room.p2AckSeq, clientSeq);
        }

        const boosted = pen.powerBoostReady;
        applyFlickImpulse(pen, dirX, dirY, power, grabOffset);
        room.pendingEvents.push({
          kind: 'flick',
          x: pen.x,
          y: pen.y,
          speed: power,
          player: meta.player,
          boosted,
          mass: pen.mass,
        });
        room.syncAccumulator = 0;
        broadcastStateSync(room);
        return;
      }

      if (type === 'room:special' && room.phase === 'PLAYING') {
        const pen = room.pens[meta.player - 1];
        if (!pen || pen.falling || pen.specialCharge < 100) return;

        if (room.pacing === 'TURN_BASED') {
          if (room.awaitingSettle || room.activeTurn !== meta.player) return;
          room.awaitingSettle = true;
        }

        const clientSeq = Number(msg.clientSeq) || 0;
        if (clientSeq > 0) {
          if (meta.player === 1) room.p1AckSeq = Math.max(room.p1AckSeq, clientSeq);
          else room.p2AckSeq = Math.max(room.p2AckSeq, clientSeq);
        }

        const arena = getArenaById(room.arenaId);
        const targetX = Number(msg.targetX) || pen.x;
        const targetY = Number(msg.targetY) || pen.y;
        const eff = createPowerdriveEffect(pen, targetX, targetY, arena);
        room.powerdrives.push(eff);
        room.pendingEvents.push({
          kind: 'special_launch',
          x: eff.x,
          y: eff.y,
          player: meta.player,
          powerdriveKind: eff.kind,
        });
        room.syncAccumulator = 0;
        broadcastStateSync(room);
        return;
      }

      if (type === 'room:leave') {
        removeMemberFromRoom(ws);
      }
    });

    ws.on('close', () => {
      removeMemberFromRoom(ws);
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', rooms: rooms.size });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Pen Clash! server running on http://localhost:${PORT}`);
  });
}

void startServer();
