import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { SoundEngine } from '../audio/SoundEngine';
import {
  getArenaById,
  getCpuLevel,
  getPenById,
  PLAYER_COLORS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from '../data/catalog';
import {
  applyFlickImpulse,
  checkPowerUpPickups,
  computeAIShot,
  createPenEntity,
  createPowerdriveEffect,
  isPenMoving,
  spawnDeskPowerUps,
  stepPhysics,
  stepPowerdrives,
  syncPenBuffStats,
} from '../engine/physics';
import { AimPreview, PowerdriveAimPreview, renderScene } from '../engine/renderer';
import { CGManager } from '../sdk/CGManager';
import { OnlineClient } from '../sdk/OnlineClient';
import {
  DeskPowerUp,
  FloatingCallout,
  GameState,
  HudSnapshot,
  MatchConfig,
  OnlineNetEvent,
  OnlineStateSync,
  Particle,
  PenEntity,
  PlayerId,
  PlayerProfile,
  PowerdriveEffect,
} from '../types/game';

export interface GameCanvasHandle {
  resetMatch: (overrideConfig?: MatchConfig, overrideP2PenId?: string) => void;
  startNextRound: () => void;
  reviveCurrentLoser: () => void;
  grantPowerBoost: (player: PlayerId) => void;
  triggerSpecial: (player: PlayerId) => void;
  applyOnlineSync: (sync: OnlineStateSync, events: OnlineNetEvent[]) => void;
}

interface GameCanvasProps {
  gameState: GameState;
  config: MatchConfig;
  profile: PlayerProfile;
  sessionUnlockedPens: string[];
  onlineMyPlayer?: PlayerId;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRoundEnd: (winner: PlayerId, reason: string, isMatchOver: boolean) => void;
  onBonusCoins: (amount: number) => void;
}

interface DragState {
  pointerId: number;
  player: PlayerId;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

interface KeyAimState {
  angle: number;
  charging: boolean;
  chargePhase: number;
  power: number;
}

const STAMINA_REGEN_PER_SEC = 42;
const FLICK_STAMINA_COST = 52;

export const GameCanvas = React.forwardRef<GameCanvasHandle, GameCanvasProps>(
  function GameCanvas(
    {
      gameState,
      config,
      profile,
      onlineMyPlayer = 1,
      onHudUpdate,
      onRoundEnd,
      onBonusCoins,
    },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const simRef = useRef({
      pens: null as [PenEntity, PenEntity] | null,
      powerUps: [] as DeskPowerUp[],
      powerdrives: [] as PowerdriveEffect[],
      particles: [] as Particle[],
      callouts: [] as FloatingCallout[],
      p1Score: 0,
      p2Score: 0,
      currentRound: 1,
      activeTurn: 1 as PlayerId,
      turnNumber: 1,
      awaitingSettle: false,
      aiTimer: 0,
      aiPending: false,
      powerUpRespawnTimer: 0,
      hitStop: 0,
      shakeMag: 0,
      roundConcluded: false,
      fallSoundPlayed: new Set<PlayerId>(),
      lastRoundWinner: null as PlayerId | null,
      lastKnockoutReason: '',
      reviveUsedThisMatch: false,
      drags: new Map<number, DragState>(),
      mousePos: null as { x: number; y: number } | null,
      rightAim: null as { pointerId: number; player: PlayerId; x: number; y: number } | null,
      keysPressed: new Set<string>(),
      keyAim: {
        1: { angle: 0, charging: false, chargePhase: 0, power: 0.2 } as KeyAimState,
        2: { angle: Math.PI, charging: false, chargePhase: 0, power: 0.2 } as KeyAimState,
      },
      lastHudPush: 0,
    });

    const propsRef = useRef({
      gameState,
      config,
      profile,
      onlineMyPlayer,
      onHudUpdate,
      onRoundEnd,
      onBonusCoins,
    });
    propsRef.current = {
      gameState,
      config,
      profile,
      onlineMyPlayer,
      onHudUpdate,
      onRoundEnd,
      onBonusCoins,
    };

    const spawnSparks = (
      x: number,
      y: number,
      count: number,
      colors: string[],
      kind: Particle['kind'],
      speedScale = 1
    ) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (55 + Math.random() * 210) * speedScale;
        sim.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: kind === 'star' ? 10 + Math.random() * 7 : 3 + Math.random() * 4.5,
          alpha: 1,
          decay: kind === 'ink' ? 1.1 : 2.1 + Math.random() * 1.1,
          color: colors[i % colors.length],
          kind,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 12,
        });
      }
    };

    const pushHudNow = (overrideConfig?: MatchConfig) => {
      const sim = simRef.current;
      if (!sim.pens) return;
      const cfg = overrideConfig ?? propsRef.current.config;
      propsRef.current.onHudUpdate({
        p1Score: sim.p1Score,
        p2Score: sim.p2Score,
        currentRound: sim.currentRound,
        roundsToWin: cfg.roundsToWin,
        activeTurn: sim.activeTurn,
        turnNumber: sim.turnNumber,
        isSettling: sim.awaitingSettle,
        aiThinking: sim.aiPending,
        p1Stamina: sim.pens[0].stamina,
        p2Stamina: sim.pens[1].stamina,
        p1SpecialCharge: sim.pens[0].specialCharge,
        p2SpecialCharge: sim.pens[1].specialCharge,
        p1PowerBoost: sim.pens[0].powerBoostReady,
        p2PowerBoost: sim.pens[1].powerBoostReady,
        p1HeavyActive: sim.pens[0].heavyTurns > 0,
        p2HeavyActive: sim.pens[1].heavyTurns > 0,
        p1BouncyActive: sim.pens[0].bouncyTurns > 0,
        p2BouncyActive: sim.pens[1].bouncyTurns > 0,
        p1NearEdge: sim.pens[0].nearEdge,
        p2NearEdge: sim.pens[1].nearEdge,
        lastRoundWinner: sim.lastRoundWinner,
        lastKnockoutReason: sim.lastKnockoutReason,
        reviveUsedThisMatch: sim.reviveUsedThisMatch,
      });
    };

    const setupRound = (
      startingPlayer: PlayerId,
      overrideConfig?: MatchConfig,
      overrideP2PenId?: string
    ) => {
      const cfg = overrideConfig ?? propsRef.current.config;
      const prof = propsRef.current.profile;
      const arena = getArenaById(cfg.arenaId);
      const p1PenSpec = getPenById(prof.selectedP1Pen);
      const p2PenSpec = getPenById(overrideP2PenId ?? prof.selectedP2Pen);
      const cpuSpec =
        cfg.mode === '1P_AI'
          ? getCpuLevel(cfg.cpuLevel ?? prof.cpuLevel)
          : null;

      const sim = simRef.current;
      sim.pens = [
        createPenEntity(1, p1PenSpec, arena),
        createPenEntity(
          2,
          p2PenSpec,
          arena,
          cpuSpec
            ? {
                massScale: cpuSpec.cpuMassScale,
                powerScale: cpuSpec.cpuPowerScale,
              }
            : undefined
        ),
      ];
      sim.powerUps = spawnDeskPowerUps(arena, [], sim.pens, 2);
      sim.powerdrives = [];
      sim.particles = [];
      sim.callouts = [];
      sim.activeTurn = startingPlayer;
      sim.turnNumber = 1;
      sim.awaitingSettle = false;
      sim.aiTimer = 0;
      sim.aiPending = false;
      sim.powerUpRespawnTimer = 0;
      sim.hitStop = 0;
      sim.shakeMag = 0;
      sim.roundConcluded = false;
      sim.fallSoundPlayed.clear();
      sim.drags.clear();
      sim.rightAim = null;
      sim.keyAim[1] = { angle: 0, charging: false, chargePhase: 0, power: 0.25 };
      sim.keyAim[2] = { angle: Math.PI, charging: false, chargePhase: 0, power: 0.25 };
      pushHudNow(cfg);
    };

    useImperativeHandle(ref, () => ({
      resetMatch: (overrideConfig?: MatchConfig, overrideP2PenId?: string) => {
        const sim = simRef.current;
        sim.p1Score = 0;
        sim.p2Score = 0;
        sim.currentRound = 1;
        sim.lastRoundWinner = null;
        sim.lastKnockoutReason = '';
        sim.reviveUsedThisMatch = false;
        setupRound(1, overrideConfig, overrideP2PenId);
      },
      startNextRound: () => {
        const sim = simRef.current;
        sim.currentRound += 1;
        const starter: PlayerId = sim.currentRound % 2 === 1 ? 1 : 2;
        setupRound(starter);
      },
      reviveCurrentLoser: () => {
        const sim = simRef.current;
        if (!sim.pens || !sim.lastRoundWinner) return;
        const loserId: PlayerId = sim.lastRoundWinner === 1 ? 2 : 1;
        const arena = getArenaById(propsRef.current.config.arenaId);
        const spec = getPenById(
          loserId === 1
            ? propsRef.current.profile.selectedP1Pen
            : propsRef.current.profile.selectedP2Pen
        );
        const revived = createPenEntity(loserId, spec, arena);
        revived.x = arena.deskRect.x + arena.deskRect.w * (loserId === 1 ? 0.36 : 0.64);
        revived.y = arena.deskRect.y + arena.deskRect.h * 0.5;
        revived.powerBoostReady = true;

        if (sim.lastRoundWinner === 1) sim.p1Score = Math.max(0, sim.p1Score - 1);
        else sim.p2Score = Math.max(0, sim.p2Score - 1);

        sim.pens[loserId - 1] = revived;
        sim.roundConcluded = false;
        sim.awaitingSettle = false;
        sim.fallSoundPlayed.delete(loserId);
        sim.activeTurn = loserId;
        sim.reviveUsedThisMatch = true;
        sim.callouts.push({
          text: 'SECOND WIND!',
          x: revived.x,
          y: revived.y - 45,
          vy: -36,
          alpha: 1,
          scale: 1.15,
          color: '#F59E0B',
        });
        SoundEngine.playUnlock();
        pushHudNow();
      },
      grantPowerBoost: (player: PlayerId) => {
        const sim = simRef.current;
        if (!sim.pens) return;
        const pen = sim.pens[player - 1];
        pen.powerBoostReady = true;
        sim.callouts.push({
          text: 'POWER SHOT!',
          x: pen.x,
          y: pen.y - 42,
          vy: -34,
          alpha: 1,
          scale: 1.1,
          color: '#F59E0B',
        });
        SoundEngine.playUnlock();
        pushHudNow();
      },
      triggerSpecial: (player: PlayerId) => {
        const sim = simRef.current;
        if (!sim.pens) return;
        const rival = sim.pens[player === 1 ? 1 : 0];
        executeSpecial(player, rival.x + rival.vx * 0.18, rival.y + rival.vy * 0.18);
      },
      applyOnlineSync: (sync: OnlineStateSync, events: OnlineNetEvent[]) => {
        const sim = simRef.current;
        const arena = getArenaById(propsRef.current.config.arenaId);

        if (!sim.pens) {
          sim.pens = [
            createPenEntity(1, getPenById(sync.pens[0].penId), arena),
            createPenEntity(2, getPenById(sync.pens[1].penId), arena),
          ];
        }

        for (let i = 0; i < 2; i++) {
          const net = sync.pens[i];
          const local = sim.pens[i];
          if (local.spec.id !== net.penId) {
            sim.pens[i] = createPenEntity(net.player, getPenById(net.penId), arena);
          }
          const target = sim.pens[i];
          target.x = net.x;
          target.y = net.y;
          target.vx = net.vx;
          target.vy = net.vy;
          target.angle = net.angle;
          target.omega = net.omega;
          target.falling = net.falling;
          target.fallProgress = net.fallProgress;
          target.stamina = net.stamina;
          target.specialCharge = net.specialCharge ?? 0;
          target.overdriveTimer = net.overdriveTimer ?? 0;
          target.powerBoostReady = net.powerBoostReady;
          target.heavyTurns = net.heavyTurns;
          target.bouncyTurns = net.bouncyTurns;
          target.nearEdge = net.nearEdge;
          target.inInk = net.inInk;
          syncPenBuffStats(target);
        }

        sim.powerUps = sync.powerUps;
        sim.powerdrives = sync.powerdrives ?? [];
        sim.p1Score = sync.p1Score;
        sim.p2Score = sync.p2Score;
        sim.currentRound = sync.currentRound;
        sim.activeTurn = sync.activeTurn;
        sim.turnNumber = sync.turnNumber;
        sim.awaitingSettle = sync.awaitingSettle;
        sim.lastRoundWinner = sync.lastRoundWinner;
        sim.lastKnockoutReason = sync.lastKnockoutReason;
        sim.roundConcluded = sync.phase !== 'PLAYING';

        for (const ev of events) {
          if (ev.kind === 'flick') {
            SoundEngine.playFlick(ev.speed ?? 0.6, ev.mass ?? 1);
            spawnSparks(ev.x, ev.y, ev.boosted ? 10 : 6, ['#E2E8F0', '#CBD5E1'], 'dust', 0.55);
          } else if (ev.kind === 'special_launch') {
            const pdKind = ev.powerdriveKind ?? 'fireball';
            SoundEngine.playSpecialLaunch(pdKind);
            sim.shakeMag = Math.max(sim.shakeMag, 6);
            spawnSparks(ev.x, ev.y, 14, ['#FACC15', '#F97316', '#38BDF8'], 'star', 1.1);
            sim.callouts.push({
              text:
                pdKind === 'thunderstrike'
                  ? 'THUNDERSTRIKE!'
                  : pdKind === 'shockwave'
                  ? 'SEISMIC WAVE!'
                  : pdKind === 'ricochet_orb'
                  ? 'RICOCHET ORB!'
                  : pdKind === 'rail_beam'
                  ? 'RAIL BEAM!'
                  : 'FIREBALL!',
              x: ev.x,
              y: ev.y - 34,
              vy: -42,
              alpha: 1,
              scale: 1.15,
              color: '#FCD34D',
            });
          } else if (ev.kind === 'special_slam') {
            SoundEngine.playSpecialSlam();
            sim.hitStop = 0.065;
            sim.shakeMag = 16;
            spawnSparks(ev.x, ev.y, 20, ['#F59E0B', '#FB7185', '#FEF3C7'], 'star', 1.45);
            sim.callouts.push({
              text: 'POWERDRIVE HIT!',
              x: ev.x,
              y: ev.y - 30,
              vy: -46,
              alpha: 1,
              scale: 1.25,
              color: '#FCD34D',
            });
          } else if (ev.kind === 'pen_clash') {
            const spd = ev.speed ?? 300;
            SoundEngine.playPenClash(spd, ev.matA ?? 'plastic', ev.matB ?? 'plastic');
            if (spd > 240) {
              sim.shakeMag = Math.min(13, (spd / 880) * 11);
              spawnSparks(ev.x, ev.y, 12, ['#F59E0B', '#FAF6EE', '#FB7185'], 'star', 1.15);
              sim.callouts.push({
                text: spd > 580 ? 'SMASH!' : 'CLACK!',
                x: ev.x,
                y: ev.y - 24,
                vy: -42,
                alpha: 1,
                scale: spd > 580 ? 1.2 : 0.95,
                color: spd > 580 ? '#F59E0B' : '#FAF6EE',
              });
            }
          } else if (ev.kind === 'obstacle') {
            const spd = ev.speed ?? 250;
            SoundEngine.playObstacleBounce(ev.obstacleKind ?? 'eraser', spd);
            if (spd > 170) {
              spawnSparks(ev.x, ev.y, 7, ['#F472B6', '#38BDF8', '#FAF6EE'], 'spark', 0.8);
            }
          } else if (ev.kind === 'ink_enter') {
            SoundEngine.playInkSplash();
            spawnSparks(ev.x, ev.y, 8, ['#312E81', '#1E293B'], 'ink', 0.55);
          } else if (ev.kind === 'powerup') {
            SoundEngine.playUnlock();
            const label =
              ev.powerUpKind === 'power'
                ? 'POWER SURGE!'
                : ev.powerUpKind === 'heavy'
                ? 'HEAVY MASS!'
                : 'BOUNCY GRIP!';
            spawnSparks(ev.x, ev.y, 14, ['#F59E0B', '#D1FAE5', '#FAF6EE'], 'star', 1.05);
            sim.callouts.push({
              text: label,
              x: ev.x,
              y: ev.y - 24,
              vy: -38,
              alpha: 1,
              scale: 1.05,
              color: '#FCD34D',
            });
          } else if (ev.kind === 'fall') {
            SoundEngine.playFallOff();
            sim.shakeMag = Math.max(sim.shakeMag, 8);
            const p = ev.player ?? 1;
            sim.callouts.push({
              text: 'RING OUT!',
              x: Math.max(120, Math.min(STAGE_WIDTH - 120, ev.x)),
              y: Math.max(90, Math.min(STAGE_HEIGHT - 90, ev.y)),
              vy: -28,
              alpha: 1,
              scale: 1.2,
              color: PLAYER_COLORS[p].badge,
            });
          }
        }

        pushHudNow();
      },
    }));

    useEffect(() => {
      if (
        gameState === 'INTRO' ||
        gameState === 'MODE_SELECT' ||
        gameState === 'ONLINE_LOBBY' ||
        gameState === 'TITLE_MENU'
      ) {
        const sim = simRef.current;
        sim.p1Score = 0;
        sim.p2Score = 0;
        sim.currentRound = 1;
        setupRound(1);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      config.arenaId,
      profile.selectedP1Pen,
      profile.selectedP2Pen,
      gameState === 'INTRO',
      gameState === 'MODE_SELECT',
      gameState === 'ONLINE_LOBBY',
      gameState === 'TITLE_MENU',
    ]);

    const executeSpecial = (player: PlayerId, targetX: number, targetY: number) => {
      const sim = simRef.current;
      const { config: cfg, onlineMyPlayer: myOnlineId } = propsRef.current;
      if (!sim.pens || sim.roundConcluded) return;
      const pen = sim.pens[player - 1];
      if (pen.falling || pen.specialCharge < 100) return;

      if (cfg.mode === 'ONLINE') {
        if (player !== myOnlineId) return;
        if (cfg.pacing === 'TURN_BASED' && (sim.awaitingSettle || sim.activeTurn !== player)) {
          return;
        }
        OnlineClient.sendSpecial(targetX, targetY);
        return;
      }

      if (cfg.pacing === 'TURN_BASED') {
        if (sim.awaitingSettle || sim.activeTurn !== player) return;
        sim.awaitingSettle = true;
      }

      const arena = getArenaById(cfg.arenaId);
      const effect = createPowerdriveEffect(pen, targetX, targetY, arena);
      sim.powerdrives.push(effect);
      SoundEngine.playSpecialLaunch(effect.kind);
      sim.shakeMag = Math.max(sim.shakeMag, 6);
      spawnSparks(
        effect.x,
        effect.y,
        14,
        [effect.color, '#FEF3C7', '#FAF6EE'],
        'star',
        1.1
      );
      sim.callouts.push({
        text: `${pen.spec.powerdrive.name.toUpperCase()}!`,
        x: pen.x,
        y: pen.y - 36,
        vy: -42,
        alpha: 1,
        scale: 1.15,
        color: effect.color,
      });
      pushHudNow();
    };

    const executeFlick = (
      player: PlayerId,
      dirX: number,
      dirY: number,
      power01: number,
      grabOffset?: { x: number; y: number }
    ) => {
      const sim = simRef.current;
      const { config: cfg, onlineMyPlayer: myOnlineId } = propsRef.current;
      if (!sim.pens || sim.roundConcluded) return;
      const pen = sim.pens[player - 1];
      if (pen.falling) return;

      if (cfg.mode === 'ONLINE') {
        if (player !== myOnlineId) return;
        if (cfg.pacing === 'TURN_BASED' && (sim.awaitingSettle || sim.activeTurn !== player)) {
          return;
        }
        if (cfg.pacing === 'SIMULTANEOUS' && pen.stamina < FLICK_STAMINA_COST) {
          return;
        }
        OnlineClient.sendFlick(dirX, dirY, power01, grabOffset);
        return;
      }

      if (cfg.pacing === 'TURN_BASED') {
        if (sim.awaitingSettle || sim.activeTurn !== player) return;
        sim.awaitingSettle = true;
      } else {
        if (pen.stamina < FLICK_STAMINA_COST) return;
        pen.stamina = Math.max(0, pen.stamina - FLICK_STAMINA_COST);
      }

      const boosted = pen.powerBoostReady;
      applyFlickImpulse(pen, dirX, dirY, power01, grabOffset);
      SoundEngine.playFlick(power01, pen.mass);
      spawnSparks(
        pen.x - dirX * 14,
        pen.y - dirY * 14,
        boosted ? 12 : 6,
        boosted ? ['#F59E0B', '#FDE68A', '#FAF6EE'] : ['#E2E8F0', '#CBD5E1'],
        'dust',
        0.55
      );
      if (boosted) {
        sim.callouts.push({
          text: 'SUPER FLICK!',
          x: pen.x,
          y: pen.y - 34,
          vy: -40,
          alpha: 1,
          scale: 1.0,
          color: '#F59E0B',
        });
      }
      pushHudNow();
    };

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const toStageCoords = (clientX: number, clientY: number) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = STAGE_WIDTH / Math.max(1, rect.width);
        const scaleY = STAGE_HEIGHT / Math.max(1, rect.height);
        return {
          x: Math.max(0, Math.min(STAGE_WIDTH, (clientX - rect.left) * scaleX)),
          y: Math.max(0, Math.min(STAGE_HEIGHT, (clientY - rect.top) * scaleY)),
        };
      };

      const canPlayerControl = (player: PlayerId): boolean => {
        const { gameState: gs, config: cfg, onlineMyPlayer: myId } = propsRef.current;
        const sim = simRef.current;
        if (gs !== 'PLAYING' || !sim.pens || sim.roundConcluded) return false;
        if (cfg.mode === '1P_AI' && player === 2) return false;
        if (cfg.mode === 'ONLINE' && player !== myId) return false;
        const pen = sim.pens[player - 1];
        if (pen.falling) return false;

        if (cfg.pacing === 'TURN_BASED') {
          return !sim.awaitingSettle && sim.activeTurn === player;
        }
        return pen.stamina >= FLICK_STAMINA_COST;
      };

      const handlePointerDown = (e: PointerEvent) => {
        SoundEngine.unlock();
        const { gameState: gs, config: cfg, onlineMyPlayer: myId } = propsRef.current;
        const sim = simRef.current;
        if (gs !== 'PLAYING' || !sim.pens || sim.roundConcluded) return;

        // Right-Click aims & fires pen's signature Powerdrive toward exact cursor position
        if (e.button === 2) {
          e.preventDefault();
          let specialPlayer: PlayerId | null = null;
          if (cfg.mode === 'ONLINE') specialPlayer = myId;
          else if (cfg.mode === '1P_AI') specialPlayer = 1;
          else if (cfg.pacing === 'TURN_BASED') specialPlayer = sim.activeTurn;
          else specialPlayer = 1;

          const pt = toStageCoords(e.clientX, e.clientY);
          sim.mousePos = pt;
          const pen = sim.pens[specialPlayer - 1];
          if (pen.falling) return;

          if (pen.specialCharge >= 100) {
            try {
              canvas.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            sim.rightAim = {
              pointerId: e.pointerId,
              player: specialPlayer,
              x: pt.x,
              y: pt.y,
            };
          } else {
            sim.callouts.push({
              text: `${pen.spec.powerdrive.name.toUpperCase()} ${Math.round(pen.specialCharge)}%`,
              x: pen.x,
              y: pen.y - 28,
              vy: -26,
              alpha: 0.9,
              scale: 0.78,
              color: '#D6C7B2',
            });
          }
          return;
        }

        // Enforce Keyboard-only for 2P Same-Device Frenzy Mode
        if (cfg.mode === '2P_LOCAL' && cfg.pacing === 'SIMULTANEOUS') {
          sim.callouts.push({
            text: 'USE KEYS: WASD+SPACE / ARROWS+ENTER',
            x: STAGE_WIDTH * 0.5,
            y: STAGE_HEIGHT * 0.5,
            vy: -20,
            alpha: 1,
            scale: 0.9,
            color: '#FCD34D',
          });
          return;
        }

        const pt = toStageCoords(e.clientX, e.clientY);
        let chosenPlayer: PlayerId | null = null;

        if (cfg.mode === 'ONLINE') {
          if (canPlayerControl(myId)) chosenPlayer = myId;
        } else if (cfg.pacing === 'TURN_BASED') {
          if (canPlayerControl(sim.activeTurn)) {
            chosenPlayer = sim.activeTurn;
          }
        } else if (cfg.mode === '1P_AI') {
          if (canPlayerControl(1)) chosenPlayer = 1;
        }

        if (!chosenPlayer) return;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }

        sim.drags.set(e.pointerId, {
          pointerId: e.pointerId,
          player: chosenPlayer,
          startX: pt.x,
          startY: pt.y,
          currX: pt.x,
          currY: pt.y,
        });
      };

      const handlePointerMove = (e: PointerEvent) => {
        const sim = simRef.current;
        const pt = toStageCoords(e.clientX, e.clientY);
        sim.mousePos = pt;

        if (sim.rightAim && sim.rightAim.pointerId === e.pointerId) {
          sim.rightAim.x = pt.x;
          sim.rightAim.y = pt.y;
        }

        const drag = sim.drags.get(e.pointerId);
        if (!drag) return;
        drag.currX = pt.x;
        drag.currY = pt.y;
      };

      const handlePointerUpOrCancel = (e: PointerEvent) => {
        const sim = simRef.current;

        if (sim.rightAim && sim.rightAim.pointerId === e.pointerId) {
          const aim = sim.rightAim;
          sim.rightAim = null;
          if (e.type !== 'pointercancel') {
            const pt = toStageCoords(e.clientX, e.clientY);
            sim.mousePos = pt;
            executeSpecial(aim.player, pt.x, pt.y);
          }
          return;
        }

        const drag = sim.drags.get(e.pointerId);
        if (!drag) return;
        sim.drags.delete(e.pointerId);

        if (e.type === 'pointercancel') return;
        if (!canPlayerControl(drag.player)) return;

        const pullX = drag.startX - drag.currX;
        const pullY = drag.startY - drag.currY;
        const pullDist = Math.hypot(pullX, pullY);
        if (pullDist < 16) return;

        const power01 = Math.min(1, pullDist / 165);
        const pen = sim.pens?.[drag.player - 1];
        const grabOffset = pen
          ? {
              x: Math.max(-28, Math.min(28, drag.startX - pen.x)),
              y: Math.max(-28, Math.min(28, drag.startY - pen.y)),
            }
          : undefined;

        executeFlick(drag.player, pullX / pullDist, pullY / pullDist, power01, grabOffset);
      };

      const BLOCKED_KEYS = new Set([
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        ' ',
      ]);

      const handleKeyDown = (e: KeyboardEvent) => {
        if (BLOCKED_KEYS.has(e.code) || BLOCKED_KEYS.has(e.key)) {
          e.preventDefault();
        }
        SoundEngine.unlock();
        const sim = simRef.current;
        const { gameState: gs, config: cfg, onlineMyPlayer: myId } = propsRef.current;
        if (gs !== 'PLAYING' || !sim.pens || sim.roundConcluded) return;

        const code = e.code;
        if (sim.keysPressed.has(code)) return;
        sim.keysPressed.add(code);

        if (code === 'Space') {
          let targetPlayer: PlayerId = 1;
          if (cfg.mode === 'ONLINE') targetPlayer = myId;
          else if (cfg.pacing === 'TURN_BASED' && cfg.mode === '2P_LOCAL' && sim.activeTurn === 2) {
            targetPlayer = 2;
          }
          if (canPlayerControl(targetPlayer)) {
            sim.keyAim[targetPlayer].charging = true;
            sim.keyAim[targetPlayer].chargePhase = 0;
            sim.keyAim[targetPlayer].power = 0.2;
          }
        } else if (code === 'Enter' && cfg.mode === '2P_LOCAL') {
          if (canPlayerControl(2)) {
            sim.keyAim[2].charging = true;
            sim.keyAim[2].chargePhase = 0;
            sim.keyAim[2].power = 0.2;
          }
        } else if (code === 'KeyE' || code === 'ShiftLeft') {
          const targetPlayer: PlayerId = cfg.mode === 'ONLINE' ? myId : 1;
          const pen = sim.pens[targetPlayer - 1];
          const rival = sim.pens[targetPlayer === 1 ? 1 : 0];
          if (pen.specialCharge >= 100) {
            const tx = sim.mousePos ? sim.mousePos.x : rival.x + rival.vx * 0.18;
            const ty = sim.mousePos ? sim.mousePos.y : rival.y + rival.vy * 0.18;
            executeSpecial(targetPlayer, tx, ty);
          }
        } else if ((code === 'ShiftRight' || code === 'Slash') && cfg.mode === '2P_LOCAL') {
          const pen = sim.pens[1];
          const rival = sim.pens[0];
          if (pen.specialCharge >= 100) {
            executeSpecial(2, rival.x + rival.vx * 0.18, rival.y + rival.vy * 0.18);
          }
        }
      };

      const handleKeyUp = (e: KeyboardEvent) => {
        const sim = simRef.current;
        const { gameState: gs, config: cfg, onlineMyPlayer: myId } = propsRef.current;
        const code = e.code;
        sim.keysPressed.delete(code);

        if (gs !== 'PLAYING' || !sim.pens || sim.roundConcluded) return;

        if (code === 'Space') {
          const checkPid: PlayerId | null =
            cfg.mode === 'ONLINE'
              ? sim.keyAim[myId].charging
                ? myId
                : null
              : sim.keyAim[1].charging
              ? 1
              : sim.keyAim[2].charging && cfg.pacing === 'TURN_BASED'
              ? 2
              : null;
          if (checkPid) {
            const ka = sim.keyAim[checkPid];
            ka.charging = false;
            if (canPlayerControl(checkPid)) {
              executeFlick(checkPid, Math.cos(ka.angle), Math.sin(ka.angle), ka.power);
            }
          }
        } else if (code === 'Enter' && cfg.mode === '2P_LOCAL') {
          const ka = sim.keyAim[2];
          if (ka.charging) {
            ka.charging = false;
            if (canPlayerControl(2)) {
              executeFlick(2, Math.cos(ka.angle), Math.sin(ka.angle), ka.power);
            }
          }
        }
      };

      const preventWheel = (e: WheelEvent) => {
        e.preventDefault();
      };

      canvas.addEventListener('pointerdown', handlePointerDown);
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUpOrCancel);
      window.addEventListener('pointercancel', handlePointerUpOrCancel);
      window.addEventListener('keydown', handleKeyDown, { passive: false });
      window.addEventListener('keyup', handleKeyUp);
      window.addEventListener('wheel', preventWheel, { passive: false });

      let animId = 0;
      let lastTime = performance.now();

      const tick = (now: number) => {
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        const timeSec = now / 1000;

        const sim = simRef.current;
        const { gameState: gs, config: cfg, onlineMyPlayer: myId } = propsRef.current;
        const arena = getArenaById(cfg.arenaId);

        if (sim.pens) {
          if (gs === 'PLAYING') {
            const rotSpeed = 2.6;
            const kp = sim.keysPressed;

            if (cfg.mode === 'ONLINE') {
              const rotL = kp.has('KeyA') || kp.has('ArrowLeft');
              const rotR = kp.has('KeyD') || kp.has('ArrowRight');
              if (rotL) sim.keyAim[myId].angle -= rotSpeed * rawDt;
              if (rotR) sim.keyAim[myId].angle += rotSpeed * rawDt;
              if (kp.has('KeyW') || kp.has('ArrowUp')) {
                const other = sim.pens[myId === 1 ? 1 : 0];
                const mine = sim.pens[myId - 1];
                sim.keyAim[myId].angle = Math.atan2(other.y - mine.y, other.x - mine.x);
              }
            } else {
              const p1RotLeft = kp.has('KeyA') || (cfg.mode === '1P_AI' && kp.has('ArrowLeft'));
              const p1RotRight = kp.has('KeyD') || (cfg.mode === '1P_AI' && kp.has('ArrowRight'));
              const p1Up = kp.has('KeyW') || (cfg.mode === '1P_AI' && kp.has('ArrowUp'));
              const p1Down = kp.has('KeyS') || (cfg.mode === '1P_AI' && kp.has('ArrowDown'));

              if (p1RotLeft) sim.keyAim[1].angle -= rotSpeed * rawDt;
              if (p1RotRight) sim.keyAim[1].angle += rotSpeed * rawDt;
              if (p1Up && !p1RotLeft && !p1RotRight) {
                sim.keyAim[1].angle = Math.atan2(
                  sim.pens[1].y - sim.pens[0].y,
                  sim.pens[1].x - sim.pens[0].x
                );
              }
              if (p1Down && !p1RotLeft && !p1RotRight) {
                sim.keyAim[1].angle += Math.PI * rawDt;
              }

              if (cfg.mode === '2P_LOCAL') {
                if (kp.has('ArrowLeft')) sim.keyAim[2].angle -= rotSpeed * rawDt;
                if (kp.has('ArrowRight')) sim.keyAim[2].angle += rotSpeed * rawDt;
                if (kp.has('ArrowUp') && !kp.has('ArrowLeft') && !kp.has('ArrowRight')) {
                  sim.keyAim[2].angle = Math.atan2(
                    sim.pens[0].y - sim.pens[1].y,
                    sim.pens[0].x - sim.pens[1].x
                  );
                }
              }
            }

            for (const pid of [1, 2] as PlayerId[]) {
              const ka = sim.keyAim[pid];
              if (ka.charging) {
                ka.chargePhase += rawDt * 3.1;
                ka.power = 0.16 + 0.84 * (0.5 - 0.5 * Math.cos(ka.chargePhase));
              }
            }

            // In ONLINE mode, server is authoritative; smoothly step local dead-reckoning between 30Hz sync frames
            if (cfg.mode === 'ONLINE') {
              stepPhysics(sim.pens, arena, rawDt);
            } else {
              if (cfg.pacing === 'SIMULTANEOUS' && !sim.roundConcluded) {
                const cpuSpec =
                  cfg.mode === '1P_AI'
                    ? getCpuLevel(cfg.cpuLevel ?? propsRef.current.profile.cpuLevel)
                    : null;
                const p2Regen = cpuSpec ? cpuSpec.cpuStaminaRate : STAMINA_REGEN_PER_SEC;

                sim.pens[0].stamina = Math.min(100, sim.pens[0].stamina + STAMINA_REGEN_PER_SEC * rawDt);
                sim.pens[1].stamina = Math.min(100, sim.pens[1].stamina + p2Regen * rawDt);

                for (const pen of sim.pens) {
                  if (pen.heavyTurns > 0) pen.heavyTurns = Math.max(0, pen.heavyTurns - rawDt * 0.28);
                  if (pen.bouncyTurns > 0) pen.bouncyTurns = Math.max(0, pen.bouncyTurns - rawDt * 0.28);
                }

                if (sim.powerUps.length < 2) {
                  sim.powerUpRespawnTimer += rawDt;
                  if (sim.powerUpRespawnTimer >= 5.5) {
                    sim.powerUpRespawnTimer = 0;
                    sim.powerUps = spawnDeskPowerUps(arena, sim.powerUps, sim.pens, 2);
                  }
                }

                if (
                  cfg.mode === '1P_AI' &&
                  !sim.pens[1].falling &&
                  (sim.pens[1].specialCharge >= 100 || sim.pens[1].stamina >= FLICK_STAMINA_COST + 12)
                ) {
                  sim.aiTimer += rawDt;
                  const interval = cpuSpec
                    ? cpuSpec.cpuReactionSec
                    : cfg.aiDifficulty === 'HARD'
                    ? 0.42
                    : cfg.aiDifficulty === 'MEDIUM'
                    ? 0.72
                    : 1.05;
                  if (sim.aiTimer >= interval) {
                    sim.aiTimer = 0;
                    const shot = computeAIShot(sim.pens[1], sim.pens[0], arena, cfg.aiDifficulty, sim.powerUps);
                    if (shot.useSpecial && sim.pens[1].specialCharge >= 100) {
                      executeSpecial(2, shot.targetX, shot.targetY);
                    } else if (!shot.holdFire && sim.pens[1].stamina >= FLICK_STAMINA_COST + 12) {
                      executeFlick(2, shot.dirX, shot.dirY, shot.power);
                    }
                  }
                }
              }

              if (sim.hitStop > 0) {
                sim.hitStop = Math.max(0, sim.hitStop - rawDt);
              } else {
                const subSteps = 2;
                const subDt = rawDt / subSteps;
                for (let s = 0; s < subSteps; s++) {
                  const events = stepPhysics(sim.pens, arena, subDt);
                  for (const ev of events) {
                    if (ev.type === 'pen_clash') {
                      if (ev.overdriveHit) {
                        SoundEngine.playSpecialSlam();
                        sim.hitStop = 0.068;
                        sim.shakeMag = 16;
                        spawnSparks(ev.x, ev.y, 20, ['#F59E0B', '#FB7185', '#FEF3C7'], 'star', 1.45);
                        sim.callouts.push({
                          text: 'POWERDRIVE SLAM!',
                          x: ev.x,
                          y: ev.y - 30,
                          vy: -46,
                          alpha: 1,
                          scale: 1.28,
                          color: '#FCD34D',
                        });
                      } else {
                        SoundEngine.playPenClash(
                          ev.speed,
                          ev.matA ?? 'plastic',
                          ev.matB ?? 'plastic'
                        );
                        if (ev.speed > 240) {
                          sim.hitStop = Math.min(0.055, (ev.speed / 1200) * 0.05);
                          sim.shakeMag = Math.min(13, (ev.speed / 880) * 11);
                          spawnSparks(ev.x, ev.y, 12, ['#F59E0B', '#FAF6EE', '#FB7185'], 'star', 1.15);
                          sim.callouts.push({
                            text: ev.speed > 580 ? 'SMASH!' : 'CLACK!',
                            x: ev.x,
                            y: ev.y - 24,
                            vy: -42,
                            alpha: 1,
                            scale: ev.speed > 580 ? 1.2 : 0.95,
                            color: ev.speed > 580 ? '#F59E0B' : '#FAF6EE',
                          });
                        } else {
                          spawnSparks(ev.x, ev.y, 5, ['#FAF6EE', '#CBD5E1'], 'spark', 0.6);
                        }
                      }
                    } else if (ev.type === 'obstacle') {
                      SoundEngine.playObstacleBounce(ev.obstacleKind ?? 'eraser', ev.speed);
                      if (ev.speed > 170) {
                        sim.shakeMag = Math.max(sim.shakeMag, Math.min(7, ev.speed / 150));
                        spawnSparks(
                          ev.x,
                          ev.y,
                          7,
                          ev.obstacleKind === 'eraser'
                            ? ['#F472B6', '#38BDF8', '#FAF6EE']
                            : ['#FDE68A', '#D97706'],
                          'spark',
                          0.8
                        );
                        if (ev.obstacleKind === 'eraser' && ev.speed > 320) {
                          sim.callouts.push({
                            text: 'BOING!',
                            x: ev.x,
                            y: ev.y - 20,
                            vy: -35,
                            alpha: 1,
                            scale: 0.9,
                            color: '#F472B6',
                          });
                        }
                      }
                    } else if (ev.type === 'ink_enter') {
                      SoundEngine.playInkSplash();
                      spawnSparks(ev.x, ev.y, 8, ['#312E81', '#1E293B'], 'ink', 0.55);
                    }
                  }

                  if (sim.powerUps.length > 0) {
                    const pickupRes = checkPowerUpPickups(sim.pens, sim.powerUps);
                    if (pickupRes.collected.length > 0) {
                      sim.powerUps = pickupRes.remaining;
                      for (const item of pickupRes.collected) {
                        const pen = sim.pens[item.player - 1];
                        SoundEngine.playUnlock();

                        if (item.powerUp.kind === 'power') {
                          pen.vx *= 1.24;
                          pen.vy *= 1.24;
                          pen.powerBoostReady = true;
                          spawnSparks(item.powerUp.x, item.powerUp.y, 14, ['#F59E0B', '#FEF3C7'], 'star', 1.1);
                          sim.callouts.push({
                            text: 'POWER SURGE!',
                            x: item.powerUp.x,
                            y: item.powerUp.y - 24,
                            vy: -38,
                            alpha: 1,
                            scale: 1.05,
                            color: '#FCD34D',
                          });
                        } else if (item.powerUp.kind === 'heavy') {
                          pen.heavyTurns = 2;
                          syncPenBuffStats(pen);
                          spawnSparks(item.powerUp.x, item.powerUp.y, 14, ['#94A3B8', '#FAF6EE'], 'star', 1.0);
                          sim.callouts.push({
                            text: 'HEAVY MASS!',
                            x: item.powerUp.x,
                            y: item.powerUp.y - 24,
                            vy: -38,
                            alpha: 1,
                            scale: 1.05,
                            color: '#E2E8F0',
                          });
                        } else {
                          pen.bouncyTurns = 2;
                          syncPenBuffStats(pen);
                          if (item.player === 1) {
                            propsRef.current.onBonusCoins(10);
                          }
                          spawnSparks(item.powerUp.x, item.powerUp.y, 14, ['#10B981', '#D1FAE5'], 'star', 1.05);
                          sim.callouts.push({
                            text: item.player === 1 ? 'BOUNCY +10 COINS!' : 'BOUNCY GRIP!',
                            x: item.powerUp.x,
                            y: item.powerUp.y - 24,
                            vy: -38,
                            alpha: 1,
                            scale: 1.05,
                            color: '#34D399',
                          });
                        }
                        pushHudNow();
                      }
                    }
                  }

                  if (sim.powerdrives.length > 0) {
                    const pdRes = stepPowerdrives(sim.powerdrives, sim.pens, arena, subDt);
                    sim.powerdrives = pdRes.remaining;
                    for (const hit of pdRes.hits) {
                      SoundEngine.playSpecialSlam();
                      sim.hitStop = Math.max(sim.hitStop, 0.065);
                      sim.shakeMag = Math.max(sim.shakeMag, 16);
                      spawnSparks(
                        hit.x,
                        hit.y,
                        22,
                        ['#FACC15', '#F97316', '#38BDF8', '#FAF6EE'],
                        'star',
                        1.45
                      );
                      sim.callouts.push({
                        text:
                          hit.kind === 'thunderstrike'
                            ? 'ZAP!'
                            : hit.kind === 'shockwave'
                            ? 'QUAKE!'
                            : hit.kind === 'rail_beam'
                            ? 'PIERCE!'
                            : hit.kind === 'ricochet_orb'
                            ? 'SMASH!'
                            : 'BOOM!',
                        x: hit.x,
                        y: hit.y - 30,
                        vy: -46,
                        alpha: 1,
                        scale: 1.28,
                        color: '#FCD34D',
                      });
                      pushHudNow();
                    }
                  }
                }
              }

              for (const pen of sim.pens) {
                if (pen.falling && !sim.fallSoundPlayed.has(pen.player)) {
                  sim.fallSoundPlayed.add(pen.player);
                  SoundEngine.playFallOff();
                  sim.shakeMag = Math.max(sim.shakeMag, 8);
                  sim.callouts.push({
                    text: 'RING OUT!',
                    x: Math.max(120, Math.min(STAGE_WIDTH - 120, pen.x)),
                    y: Math.max(90, Math.min(STAGE_HEIGHT - 90, pen.y)),
                    vy: -28,
                    alpha: 1,
                    scale: 1.2,
                    color: PLAYER_COLORS[pen.player].badge,
                  });
                }
              }

              if (!sim.roundConcluded) {
                const p1Down = sim.pens[0].falling && sim.pens[0].fallProgress >= 0.85;
                const p2Down = sim.pens[1].falling && sim.pens[1].fallProgress >= 0.85;
                if (p1Down || p2Down) {
                  sim.roundConcluded = true;
                  const winner: PlayerId = p1Down && !p2Down ? 2 : p2Down && !p1Down ? 1 : sim.activeTurn;
                  if (winner === 1) sim.p1Score += 1;
                  else sim.p2Score += 1;

                  sim.lastRoundWinner = winner;
                  const loserLabel = winner === 1 ? (cfg.mode === '1P_AI' ? 'CPU' : 'Player 2') : 'Player 1';
                  sim.lastKnockoutReason = `${loserLabel} tumbled off the ${arena.name}!`;

                  const isMatchOver =
                    sim.p1Score >= cfg.roundsToWin || sim.p2Score >= cfg.roundsToWin;
                  SoundEngine.playRoundWin(isMatchOver);
                  if (isMatchOver || (winner === 1 && sim.p1Score === cfg.roundsToWin - 1)) {
                    CGManager.happytime();
                  }

                  pushHudNow();
                  propsRef.current.onRoundEnd(winner, sim.lastKnockoutReason, isMatchOver);
                }
              }

              if (cfg.pacing === 'TURN_BASED' && !sim.roundConcluded) {
                const moving = isPenMoving(sim.pens[0]) || isPenMoving(sim.pens[1]);
                if (sim.awaitingSettle && !moving) {
                  const finishedPen = sim.pens[sim.activeTurn - 1];
                  if (finishedPen.heavyTurns > 0) finishedPen.heavyTurns = Math.max(0, finishedPen.heavyTurns - 1);
                  if (finishedPen.bouncyTurns > 0) finishedPen.bouncyTurns = Math.max(0, finishedPen.bouncyTurns - 1);
                  syncPenBuffStats(finishedPen);

                  sim.awaitingSettle = false;
                  sim.activeTurn = sim.activeTurn === 1 ? 2 : 1;
                  sim.turnNumber += 1;
                  sim.aiTimer = 0;

                  if (sim.turnNumber % 2 === 1 && sim.powerUps.length < 2) {
                    sim.powerUps = spawnDeskPowerUps(arena, sim.powerUps, sim.pens, 2);
                  }

                  pushHudNow();
                }

                if (
                  !sim.awaitingSettle &&
                  sim.activeTurn === 2 &&
                  cfg.mode === '1P_AI' &&
                  !sim.pens[1].falling
                ) {
                  sim.aiPending = true;
                  sim.aiTimer += rawDt;
                  if (sim.aiTimer >= 0.65) {
                    sim.aiPending = false;
                    sim.aiTimer = 0;
                    const shot = computeAIShot(sim.pens[1], sim.pens[0], arena, cfg.aiDifficulty, sim.powerUps);
                    if (shot.useSpecial && sim.pens[1].specialCharge >= 100) {
                      executeSpecial(2, shot.targetX, shot.targetY);
                    } else {
                      executeFlick(2, shot.dirX, shot.dirY, shot.power);
                    }
                  }
                } else {
                  sim.aiPending = false;
                }
              }
            }
          }

          sim.particles = sim.particles.filter((p) => {
            p.x += p.vx * rawDt;
            p.y += p.vy * rawDt;
            p.vx *= 0.94;
            p.vy *= 0.94;
            p.rotation += p.vRot * rawDt;
            p.alpha -= p.decay * rawDt;
            return p.alpha > 0;
          });

          sim.callouts = sim.callouts.filter((c) => {
            c.y += c.vy * rawDt;
            c.alpha -= 1.05 * rawDt;
            return c.alpha > 0;
          });

          sim.shakeMag = Math.max(0, sim.shakeMag - rawDt * 38);
          const shakeX = sim.shakeMag > 0.2 ? (Math.random() - 0.5) * 2 * sim.shakeMag : 0;
          const shakeY = sim.shakeMag > 0.2 ? (Math.random() - 0.5) * 2 * sim.shakeMag : 0;

          const previews: AimPreview[] = [];
          if (gs === 'PLAYING' && !sim.roundConcluded) {
            for (const drag of sim.drags.values()) {
              const px = drag.startX - drag.currX;
              const py = drag.startY - drag.currY;
              const dist = Math.hypot(px, py);
              if (dist >= 16) {
                previews.push({
                  player: drag.player,
                  dirX: px / dist,
                  dirY: py / dist,
                  power01: Math.min(1, dist / 165),
                });
              }
            }
            for (const pid of [1, 2] as PlayerId[]) {
              const ka = sim.keyAim[pid];
              if (ka.charging) {
                previews.push({
                  player: pid,
                  dirX: Math.cos(ka.angle),
                  dirY: Math.sin(ka.angle),
                  power01: ka.power,
                });
              } else if (
                cfg.mode === '2P_LOCAL' &&
                cfg.pacing === 'SIMULTANEOUS' &&
                !sim.pens[pid - 1].falling &&
                sim.pens[pid - 1].stamina >= FLICK_STAMINA_COST
              ) {
                // Show subtle ready aim direction indicator for keyboard players in 2P Frenzy
                previews.push({
                  player: pid,
                  dirX: Math.cos(ka.angle),
                  dirY: Math.sin(ka.angle),
                  power01: 0.28,
                });
              }
            }
          }

          let powerdriveAim: PowerdriveAimPreview | null = null;
          if (gs === 'PLAYING' && !sim.roundConcluded) {
            const localSpecialPlayer: PlayerId | null =
              cfg.mode === 'ONLINE'
                ? myId
                : cfg.mode === '1P_AI'
                ? 1
                : cfg.pacing === 'TURN_BASED'
                ? sim.activeTurn
                : null;
            if (localSpecialPlayer) {
              const spPen = sim.pens[localSpecialPlayer - 1];
              const aimTarget = sim.rightAim ?? sim.mousePos;
              if (!spPen.falling && spPen.specialCharge >= 100 && aimTarget) {
                powerdriveAim = {
                  pen: spPen,
                  targetX: aimTarget.x,
                  targetY: aimTarget.y,
                  holdingRight: Boolean(sim.rightAim),
                };
              }
            }
          }

          renderScene(
            ctx,
            arena,
            sim.pens,
            sim.powerUps,
            previews,
            sim.particles,
            sim.callouts,
            gs === 'PLAYING' && cfg.pacing === 'TURN_BASED' && !sim.awaitingSettle
              ? sim.activeTurn
              : null,
            shakeX,
            shakeY,
            timeSec,
            sim.powerdrives,
            powerdriveAim
          );

          if (gs === 'PLAYING' && now - sim.lastHudPush > 90) {
            sim.lastHudPush = now;
            pushHudNow();
          }
        }

        animId = requestAnimationFrame(tick);
      };

      animId = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(animId);
        canvas.removeEventListener('pointerdown', handlePointerDown);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUpOrCancel);
        window.removeEventListener('pointercancel', handlePointerUpOrCancel);
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
        window.removeEventListener('wheel', preventWheel);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
      <div
        onContextMenu={(e) => e.preventDefault()}
        className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#1E1610]"
      >
        <canvas
          ref={canvasRef}
          width={STAGE_WIDTH}
          height={STAGE_HEIGHT}
          onContextMenu={(e) => e.preventDefault()}
          className="max-h-full max-w-full aspect-video touch-none select-none cursor-crosshair shadow-2xl"
        />
      </div>
    );
  }
);
