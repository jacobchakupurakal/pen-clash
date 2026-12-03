import { PLAYER_COLORS } from '../data/catalog';
import {
  AIDifficulty,
  ArenaObstacle,
  ArenaSpec,
  CircleObstacle,
  DeskPowerUp,
  InkPuddle,
  Particle,
  PenEntity,
  PenSpec,
  PlayerId,
  PowerdriveEffect,
  PowerdriveKind,
  PowerUpKind,
  RectObstacle,
} from '../types/game';

export interface Vec2 {
  x: number;
  y: number;
}

export interface CollisionEvent {
  type: 'pen_clash' | 'obstacle' | 'ink_enter' | 'rim_save';
  x: number;
  y: number;
  speed: number;
  matA?: 'plastic' | 'brass' | 'rubber';
  matB?: 'plastic' | 'brass' | 'rubber';
  obstacleKind?: ArenaObstacle['kind'];
  inkColor?: string;
  overdriveHit?: boolean;
  aggressor?: PlayerId;
}

export interface PowerUpPickupEvent {
  player: PlayerId;
  powerUp: DeskPowerUp;
}

const MAX_FLICK_SPEED = 1040;
const MIN_FLICK_SPEED = 200;
const SETTLE_LINEAR_EPS = 14;
const SETTLE_ANGULAR_EPS = 0.25;

export function createPenEntity(
  player: PlayerId,
  spec: PenSpec,
  arena: ArenaSpec,
  statOverrides?: { massScale?: number; powerScale?: number }
): PenEntity {
  const { deskRect } = arena;
  const massScale = statOverrides?.massScale ?? 1;
  const powerScale = statOverrides?.powerScale ?? 1;
  const scaledMass = spec.mass * massScale;
  const halfLength = spec.length * 0.5;
  const inertia =
    (1 / 12) * scaledMass * (spec.length * spec.length) +
    0.5 * scaledMass * (spec.radius * spec.radius);

  const spawnX =
    player === 1
      ? deskRect.x + deskRect.w * 0.3
      : deskRect.x + deskRect.w * 0.7;
  const spawnY = deskRect.y + deskRect.h * 0.5;
  const angle = player === 1 ? Math.PI * 0.5 - 0.14 : -Math.PI * 0.5 + 0.14;

  return {
    player,
    spec,
    x: spawnX,
    y: spawnY,
    vx: 0,
    vy: 0,
    angle,
    omega: 0,
    halfLength,
    radius: spec.radius,
    mass: scaledMass,
    baseMass: scaledMass,
    inertia,
    restitution: spec.restitution,
    baseRestitution: spec.restitution,
    friction: spec.friction,
    powerScale,
    falling: false,
    fallProgress: 0,
    fallVx: 0,
    fallVy: 0,
    stamina: 100,
    specialCharge: 0,
    overdriveTimer: 0,
    powerBoostReady: false,
    heavyTurns: 0,
    bouncyTurns: 0,
    inInk: false,
    nearEdge: false,
    primaryColor: PLAYER_COLORS[player].primary,
    secondaryColor: PLAYER_COLORS[player].secondary,
  };
}

export function syncPenBuffStats(pen: PenEntity): void {
  const heavyMult = pen.heavyTurns > 0 ? 1.7 : 1.0;
  const overdriveMass = pen.overdriveTimer > 0 ? 1.85 : 1.0;
  pen.mass = pen.baseMass * heavyMult * overdriveMass;
  pen.inertia =
    (1 / 12) * pen.mass * (pen.spec.length * pen.spec.length) +
    0.5 * pen.mass * (pen.radius * pen.radius);
  const bouncyBase =
    pen.bouncyTurns > 0
      ? Math.min(0.88, pen.baseRestitution * 1.24)
      : pen.baseRestitution;
  pen.restitution = pen.overdriveTimer > 0 ? Math.min(0.92, bouncyBase * 1.12) : bouncyBase;
}

export function getPenEndpoints(pen: PenEntity): { a: Vec2; b: Vec2 } {
  const halfBody = Math.max(4, pen.halfLength - pen.radius);
  const cos = Math.cos(pen.angle);
  const sin = Math.sin(pen.angle);
  return {
    a: { x: pen.x - cos * halfBody, y: pen.y - sin * halfBody },
    b: { x: pen.x + cos * halfBody, y: pen.y + sin * halfBody },
  };
}

export function applyFlickImpulse(
  pen: PenEntity,
  dirX: number,
  dirY: number,
  power01: number,
  grabOffsetLocal?: Vec2
): number {
  const len = Math.hypot(dirX, dirY);
  if (len < 1e-4) return 0;
  const nx = dirX / len;
  const ny = dirY / len;

  const clampedPower = Math.max(0.08, Math.min(1, power01));
  const boostMult = pen.powerBoostReady ? 1.38 : 1.0;
  const speed =
    (MIN_FLICK_SPEED + clampedPower * (MAX_FLICK_SPEED - MIN_FLICK_SPEED)) *
    pen.spec.powerMultiplier *
    pen.powerScale *
    boostMult;

  pen.vx += nx * speed;
  pen.vy += ny * speed;

  if (grabOffsetLocal) {
    const rx = grabOffsetLocal.x * 0.45;
    const ry = grabOffsetLocal.y * 0.45;
    const torque = rx * (ny * speed) - ry * (nx * speed);
    pen.omega += (torque * pen.mass) / (pen.inertia * 1.8);
  } else {
    const cross = Math.cos(pen.angle) * ny - Math.sin(pen.angle) * nx;
    pen.omega += cross * clampedPower * 2.1;
  }

  pen.powerBoostReady = false;
  return speed;
}

export interface PowerdriveHitEvent {
  kind: PowerdriveKind;
  x: number;
  y: number;
  owner: PlayerId;
  hit: boolean;
}

export function createPowerdriveEffect(
  ownerPen: PenEntity,
  targetX: number,
  targetY: number,
  arena: ArenaSpec
): PowerdriveEffect {
  ownerPen.specialCharge = 0;
  const kind = ownerPen.spec.powerdrive.kind;
  const color = ownerPen.spec.powerdrive.color;
  const dx = targetX - ownerPen.x;
  const dy = targetY - ownerPen.y;
  const dist = Math.hypot(dx, dy);
  const nx = dist >= 14 ? dx / dist : Math.cos(ownerPen.angle);
  const ny = dist >= 14 ? dy / dist : Math.sin(ownerPen.angle);
  const id = `pd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  if (kind === 'thunderstrike') {
    const cx = clamp(targetX, arena.deskRect.x + 12, arena.deskRect.x + arena.deskRect.w - 12);
    const cy = clamp(targetY, arena.deskRect.y + 12, arena.deskRect.y + arena.deskRect.h - 12);
    return {
      id,
      kind,
      owner: ownerPen.player,
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      targetX: cx,
      targetY: cy,
      radius: 112,
      maxRadius: 112,
      life: 0.45,
      maxLife: 0.45,
      bouncesLeft: 0,
      hitApplied: false,
      color,
    };
  }

  if (kind === 'shockwave') {
    return {
      id,
      kind,
      owner: ownerPen.player,
      x: ownerPen.x,
      y: ownerPen.y,
      vx: 0,
      vy: 0,
      targetX,
      targetY,
      radius: 26,
      maxRadius: 235,
      life: 0.44,
      maxLife: 0.44,
      bouncesLeft: 0,
      hitApplied: false,
      color,
    };
  }

  if (kind === 'rail_beam') {
    return {
      id,
      kind,
      owner: ownerPen.player,
      x: ownerPen.x,
      y: ownerPen.y,
      vx: nx,
      vy: ny,
      targetX: ownerPen.x + nx * 1450,
      targetY: ownerPen.y + ny * 1450,
      radius: 20,
      maxRadius: 20,
      life: 0.38,
      maxLife: 0.38,
      bouncesLeft: 0,
      hitApplied: false,
      color,
    };
  }

  if (kind === 'ricochet_orb') {
    const speed = 780;
    return {
      id,
      kind,
      owner: ownerPen.player,
      x: ownerPen.x + nx * 24,
      y: ownerPen.y + ny * 24,
      vx: nx * speed,
      vy: ny * speed,
      targetX,
      targetY,
      radius: 17,
      maxRadius: 56,
      life: 2.5,
      maxLife: 2.5,
      bouncesLeft: 4,
      hitApplied: false,
      color,
    };
  }

  // Default: fireball (Classic Clicker)
  const speed = 860;
  return {
    id,
    kind: 'fireball',
    owner: ownerPen.player,
    x: ownerPen.x + nx * 24,
    y: ownerPen.y + ny * 24,
    vx: nx * speed,
    vy: ny * speed,
    targetX,
    targetY,
    radius: 19,
    maxRadius: 84,
    life: 1.4,
    maxLife: 1.4,
    bouncesLeft: 0,
    hitApplied: false,
    color,
  };
}

export function stepPowerdrives(
  effects: PowerdriveEffect[],
  pens: [PenEntity, PenEntity],
  arena: ArenaSpec,
  dt: number
): { remaining: PowerdriveEffect[]; hits: PowerdriveHitEvent[] } {
  const remaining: PowerdriveEffect[] = [];
  const hits: PowerdriveHitEvent[] = [];
  const { deskRect } = arena;

  for (const eff of effects) {
    eff.life -= dt;
    if (eff.life <= 0) continue;

    const rival = eff.owner === 1 ? pens[1] : pens[0];
    const rivalSeg = getPenEndpoints(rival);

    if (eff.kind === 'thunderstrike') {
      if (!eff.hitApplied && !rival.falling) {
        eff.hitApplied = true;
        const cp = closestPointOnSegment({ x: eff.x, y: eff.y }, rivalSeg.a, rivalSeg.b);
        const dx = cp.x - eff.x;
        const dy = cp.y - eff.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= eff.maxRadius + rival.radius) {
          let nx = dist > 1e-3 ? dx / dist : rival.x - (deskRect.x + deskRect.w * 0.5);
          let ny = dist > 1e-3 ? dy / dist : rival.y - (deskRect.y + deskRect.h * 0.5);
          const nLen = Math.hypot(nx, ny) || 1;
          nx /= nLen;
          ny /= nLen;
          const force = 820 / Math.max(0.82, rival.mass * 0.72);
          rival.vx += nx * force;
          rival.vy += ny * force;
          rival.omega += (rival.omega >= 0 ? 1 : -1) * 12.5;
          hits.push({ kind: eff.kind, x: eff.x, y: eff.y, owner: eff.owner, hit: true });
        }
      }
      remaining.push(eff);
      continue;
    }

    if (eff.kind === 'shockwave') {
      const progress = 1 - eff.life / eff.maxLife;
      eff.radius = 26 + (eff.maxRadius - 26) * progress;
      if (!eff.hitApplied && !rival.falling) {
        const cp = closestPointOnSegment({ x: eff.x, y: eff.y }, rivalSeg.a, rivalSeg.b);
        const dx = cp.x - eff.x;
        const dy = cp.y - eff.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= eff.radius + rival.radius) {
          eff.hitApplied = true;
          const nLen = dist || 1;
          const nx = dx / nLen;
          const ny = dy / nLen;
          const force = 840 / Math.max(0.82, rival.mass * 0.72);
          rival.vx += nx * force;
          rival.vy += ny * force;
          rival.omega += (rival.omega >= 0 ? 1 : -1) * 11;
          hits.push({ kind: eff.kind, x: cp.x, y: cp.y, owner: eff.owner, hit: true });
        }
      }
      remaining.push(eff);
      continue;
    }

    if (eff.kind === 'rail_beam') {
      if (!eff.hitApplied && !rival.falling) {
        eff.hitApplied = true;
        const res = closestPointsBetweenSegments(
          { x: eff.x, y: eff.y },
          { x: eff.targetX, y: eff.targetY },
          rivalSeg.a,
          rivalSeg.b
        );
        const minD = rival.radius + eff.radius;
        if (res.distSq <= minD * minD) {
          const force = 880 / Math.max(0.82, rival.mass * 0.72);
          rival.vx += eff.vx * force;
          rival.vy += eff.vy * force;
          rival.omega += (rival.omega >= 0 ? 1 : -1) * 10.5;
          hits.push({ kind: eff.kind, x: res.c2.x, y: res.c2.y, owner: eff.owner, hit: true });
        }
      }
      remaining.push(eff);
      continue;
    }

    // Projectile types: fireball & ricochet_orb
    if (!eff.hitApplied) {
      eff.x += eff.vx * dt;
      eff.y += eff.vy * dt;

      if (eff.kind === 'ricochet_orb') {
        let bounced = false;
        if (eff.x < deskRect.x + eff.radius) {
          eff.x = deskRect.x + eff.radius;
          eff.vx = Math.abs(eff.vx);
          bounced = true;
        } else if (eff.x > deskRect.x + deskRect.w - eff.radius) {
          eff.x = deskRect.x + deskRect.w - eff.radius;
          eff.vx = -Math.abs(eff.vx);
          bounced = true;
        }
        if (eff.y < deskRect.y + eff.radius) {
          eff.y = deskRect.y + eff.radius;
          eff.vy = Math.abs(eff.vy);
          bounced = true;
        } else if (eff.y > deskRect.y + deskRect.h - eff.radius) {
          eff.y = deskRect.y + deskRect.h - eff.radius;
          eff.vy = -Math.abs(eff.vy);
          bounced = true;
        }
        for (const obs of arena.obstacles) {
          if ('radius' in obs) {
            const dx = eff.x - obs.x;
            const dy = eff.y - obs.y;
            const d = Math.hypot(dx, dy) || 1;
            if (d < obs.radius + eff.radius) {
              const nx = dx / d;
              const ny = dy / d;
              eff.x = obs.x + nx * (obs.radius + eff.radius);
              eff.y = obs.y + ny * (obs.radius + eff.radius);
              const dot = eff.vx * nx + eff.vy * ny;
              if (dot < 0) {
                eff.vx -= 2 * dot * nx;
                eff.vy -= 2 * dot * ny;
                bounced = true;
              }
            }
          }
        }
        if (bounced) {
          eff.bouncesLeft -= 1;
          if (eff.bouncesLeft < 0) continue;
        }
      } else {
        // Fireball expires cleanly if it leaves desk outer bounds
        if (
          eff.x < deskRect.x - 45 ||
          eff.x > deskRect.x + deskRect.w + 45 ||
          eff.y < deskRect.y - 45 ||
          eff.y > deskRect.y + deskRect.h + 45
        ) {
          continue;
        }
      }

      if (!rival.falling) {
        const cp = closestPointOnSegment({ x: eff.x, y: eff.y }, rivalSeg.a, rivalSeg.b);
        const dx = cp.x - eff.x;
        const dy = cp.y - eff.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= eff.radius + rival.radius) {
          eff.hitApplied = true;
          eff.life = Math.min(eff.life, 0.24);
          const vLen = Math.hypot(eff.vx, eff.vy) || 1;
          const nx = eff.vx / vLen;
          const ny = eff.vy / vLen;
          eff.vx = 0;
          eff.vy = 0;
          eff.radius = eff.maxRadius;
          const force = (eff.kind === 'fireball' ? 820 : 750) / Math.max(0.82, rival.mass * 0.72);
          rival.vx += nx * force;
          rival.vy += ny * force;
          rival.omega += (rival.omega >= 0 ? 1 : -1) * 13;
          hits.push({ kind: eff.kind, x: eff.x, y: eff.y, owner: eff.owner, hit: true });
        }
      }
    }

    remaining.push(eff);
  }

  return { remaining, hits };
}

export function isPenMoving(pen: PenEntity): boolean {
  if (pen.falling) return pen.fallProgress < 1;
  return (
    Math.hypot(pen.vx, pen.vy) > SETTLE_LINEAR_EPS ||
    Math.abs(pen.omega) > SETTLE_ANGULAR_EPS
  );
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function closestPointsBetweenSegments(
  p1: Vec2,
  q1: Vec2,
  p2: Vec2,
  q2: Vec2
): { c1: Vec2; c2: Vec2; distSq: number } {
  const d1x = q1.x - p1.x;
  const d1y = q1.y - p1.y;
  const d2x = q2.x - p2.x;
  const d2y = q2.y - p2.y;
  const rx = p1.x - p2.x;
  const ry = p1.y - p2.y;

  const a = d1x * d1x + d1y * d1y;
  const e = d2x * d2x + d2y * d2y;
  const f = d2x * rx + d2y * ry;

  let s = 0;
  let t = 0;

  if (a <= 1e-6 && e <= 1e-6) {
    return { c1: p1, c2: p2, distSq: rx * rx + ry * ry };
  }
  if (a <= 1e-6) {
    t = clamp(f / e, 0, 1);
  } else {
    const c = d1x * rx + d1y * ry;
    if (e <= 1e-6) {
      s = clamp(-c / a, 0, 1);
    } else {
      const b = d1x * d2x + d1y * d2y;
      const denom = a * e - b * b;
      s = denom !== 0 ? clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = clamp((b - c) / a, 0, 1);
      }
    }
  }

  const c1 = { x: p1.x + d1x * s, y: p1.y + d1y * s };
  const c2 = { x: p2.x + d2x * t, y: p2.y + d2y * t };
  const dx = c1.x - c2.x;
  const dy = c1.y - c2.y;
  return { c1, c2, distSq: dx * dx + dy * dy };
}

function closestPointOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return a;
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq, 0, 1);
  return { x: a.x + abx * t, y: a.y + aby * t };
}

function resolvePenPair(a: PenEntity, b: PenEntity): CollisionEvent | null {
  if (a.falling || b.falling) return null;

  const segA = getPenEndpoints(a);
  const segB = getPenEndpoints(b);
  const { c1, c2, distSq } = closestPointsBetweenSegments(
    segA.a,
    segA.b,
    segB.a,
    segB.b
  );
  const minDist = a.radius + b.radius;
  if (distSq >= minDist * minDist) return null;

  const dist = Math.sqrt(distSq);
  let nx = 1;
  let ny = 0;
  if (dist > 1e-5) {
    nx = (c2.x - c1.x) / dist;
    ny = (c2.y - c1.y) / dist;
  } else {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    nx = dx / d;
    ny = dy / d;
  }

  const penetration = minDist - dist;
  const invMassA = 1 / a.mass;
  const invMassB = 1 / b.mass;
  const invMassSum = invMassA + invMassB;

  const correction = (penetration * 0.85) / invMassSum;
  a.x -= nx * correction * invMassA;
  a.y -= ny * correction * invMassA;
  b.x += nx * correction * invMassB;
  b.y += ny * correction * invMassB;

  const contact = {
    x: (c1.x + c2.x) * 0.5,
    y: (c1.y + c2.y) * 0.5,
  };

  const rAx = contact.x - a.x;
  const rAy = contact.y - a.y;
  const rBx = contact.x - b.x;
  const rBy = contact.y - b.y;

  const vAx = a.vx - a.omega * rAy;
  const vAy = a.vy + a.omega * rAx;
  const vBx = b.vx - b.omega * rBy;
  const vBy = b.vy + b.omega * rBx;

  const rvx = vBx - vAx;
  const rvy = vBy - vAy;
  const velAlongNormal = rvx * nx + rvy * ny;

  if (velAlongNormal > 0) return null;

  const e = Math.max(a.restitution, b.restitution);
  const rACrossN = rAx * ny - rAy * nx;
  const rBCrossN = rBx * ny - rBy * nx;
  const denom =
    invMassSum +
    (rACrossN * rACrossN) / a.inertia +
    (rBCrossN * rBCrossN) / b.inertia;

  const j = (-(1 + e) * velAlongNormal) / denom;
  const impX = j * nx;
  const impY = j * ny;

  a.vx -= impX * invMassA;
  a.vy -= impY * invMassA;
  a.omega -= (rAx * impY - rAy * impX) / a.inertia;

  b.vx += impX * invMassB;
  b.vy += impY * invMassB;
  b.omega += (rBx * impY - rBy * impX) / b.inertia;

  const tx = -ny;
  const ty = nx;
  const velAlongTangent = rvx * tx + rvy * ty;
  const rACrossT = rAx * ty - rAy * tx;
  const rBCrossT = rBx * ty - rBy * tx;
  const denomT =
    invMassSum +
    (rACrossT * rACrossT) / a.inertia +
    (rBCrossT * rBCrossT) / b.inertia;
  const mu = 0.28;
  let jt = -velAlongTangent / denomT;
  jt = clamp(jt, -j * mu, j * mu);

  const fImpX = jt * tx;
  const fImpY = jt * ty;

  a.vx -= fImpX * invMassA;
  a.vy -= fImpY * invMassA;
  a.omega -= (rAx * fImpY - rAy * fImpX) / a.inertia;

  b.vx += fImpX * invMassB;
  b.vy += fImpY * invMassB;
  b.omega += (rBx * fImpY - rBy * fImpX) / b.inertia;

  const impactSpeed = Math.abs(velAlongNormal);
  const aOverdrive = a.overdriveTimer > 0;
  const bOverdrive = b.overdriveTimer > 0;
  let overdriveHit = false;
  let aggressor: PlayerId | undefined;

  if (aOverdrive || bOverdrive) {
    overdriveHit = true;
    if (aOverdrive) {
      aggressor = a.player;
      a.overdriveTimer = 0;
      const slam = 380 * Math.max(0.95, a.mass / b.mass);
      b.vx += nx * slam;
      b.vy += ny * slam;
      b.omega += (b.omega >= 0 ? 1 : -1) * 8.5;
    }
    if (bOverdrive) {
      aggressor = b.player;
      b.overdriveTimer = 0;
      const slam = 380 * Math.max(0.95, b.mass / a.mass);
      a.vx -= nx * slam;
      a.vy -= ny * slam;
      a.omega += (a.omega >= 0 ? 1 : -1) * 8.5;
    }
  } else {
    const speedA = Math.hypot(a.vx, a.vy);
    const speedB = Math.hypot(b.vx, b.vy);
    const heavyGain = impactSpeed > 80 ? 36 : 20;
    const counterGain = impactSpeed > 80 ? 28 : 16;
    if (speedA >= speedB) {
      a.specialCharge = Math.min(100, a.specialCharge + heavyGain);
      b.specialCharge = Math.min(100, b.specialCharge + counterGain);
    } else {
      b.specialCharge = Math.min(100, b.specialCharge + heavyGain);
      a.specialCharge = Math.min(100, a.specialCharge + counterGain);
    }
  }

  return {
    type: 'pen_clash',
    x: contact.x,
    y: contact.y,
    speed: impactSpeed,
    matA: a.spec.material,
    matB: b.spec.material,
    overdriveHit,
    aggressor,
  };
}

function resolvePenRectObstacle(
  pen: PenEntity,
  obs: RectObstacle
): CollisionEvent | null {
  if (pen.falling) return null;

  const seg = getPenEndpoints(pen);
  const cos = Math.cos(-obs.angle);
  const sin = Math.sin(-obs.angle);
  const halfW = obs.w * 0.5;
  const halfH = obs.h * 0.5;

  const toLocal = (p: Vec2): Vec2 => {
    const dx = p.x - obs.x;
    const dy = p.y - obs.y;
    return {
      x: dx * cos - dy * sin,
      y: dx * sin + dy * cos,
    };
  };

  const la = toLocal(seg.a);
  const lb = toLocal(seg.b);

  const samples: Vec2[] = [
    la,
    { x: la.x * 0.75 + lb.x * 0.25, y: la.y * 0.75 + lb.y * 0.25 },
    { x: (la.x + lb.x) * 0.5, y: (la.y + lb.y) * 0.5 },
    { x: la.x * 0.25 + lb.x * 0.75, y: la.y * 0.25 + lb.y * 0.75 },
    lb,
    closestPointOnSegment({ x: 0, y: 0 }, la, lb),
  ];

  let bestPen = 0;
  let bestNormalLocal: Vec2 = { x: 0, y: 0 };
  let bestContactLocal: Vec2 = { x: 0, y: 0 };

  for (const pt of samples) {
    const cx = clamp(pt.x, -halfW, halfW);
    const cy = clamp(pt.y, -halfH, halfH);
    const dx = pt.x - cx;
    const dy = pt.y - cy;
    const dist = Math.hypot(dx, dy);

    if (dist < pen.radius) {
      let nLx = 0;
      let nLy = 0;
      let depth = 0;

      if (dist > 1e-4) {
        nLx = dx / dist;
        nLy = dy / dist;
        depth = pen.radius - dist;
      } else {
        const penX = halfW - Math.abs(pt.x);
        const penY = halfH - Math.abs(pt.y);
        if (penX < penY) {
          nLx = pt.x >= 0 ? 1 : -1;
          depth = pen.radius + penX;
        } else {
          nLy = pt.y >= 0 ? 1 : -1;
          depth = pen.radius + penY;
        }
      }

      if (depth > bestPen) {
        bestPen = depth;
        bestNormalLocal = { x: nLx, y: nLy };
        bestContactLocal = { x: cx, y: cy };
      }
    }
  }

  if (bestPen <= 0) return null;

  const wCos = Math.cos(obs.angle);
  const wSin = Math.sin(obs.angle);
  const nx = bestNormalLocal.x * wCos - bestNormalLocal.y * wSin;
  const ny = bestNormalLocal.x * wSin + bestNormalLocal.y * wCos;

  const contact = {
    x: obs.x + bestContactLocal.x * wCos - bestContactLocal.y * wSin,
    y: obs.y + bestContactLocal.x * wSin + bestContactLocal.y * wCos,
  };

  pen.x += nx * bestPen;
  pen.y += ny * bestPen;

  const rx = contact.x - pen.x;
  const ry = contact.y - pen.y;
  const vCx = pen.vx - pen.omega * ry;
  const vCy = pen.vy + pen.omega * rx;
  const velAlongNormal = vCx * nx + vCy * ny;

  if (velAlongNormal < 0) {
    const rCrossN = rx * ny - ry * nx;
    const denom = 1 / pen.mass + (rCrossN * rCrossN) / pen.inertia;
    const e = Math.min(0.9, Math.max(pen.restitution, obs.restitution));
    const j = (-(1 + e) * velAlongNormal) / denom;

    const impX = j * nx;
    const impY = j * ny;
    pen.vx += impX / pen.mass;
    pen.vy += impY / pen.mass;
    pen.omega += (rx * impY - ry * impX) / pen.inertia;

    const tx = -ny;
    const ty = nx;
    const vt = vCx * tx + vCy * ty;
    const rCrossT = rx * ty - ry * tx;
    const denomT = 1 / pen.mass + (rCrossT * rCrossT) / pen.inertia;
    const jt = clamp(-vt / denomT, -j * 0.2, j * 0.2);
    pen.vx += (jt * tx) / pen.mass;
    pen.vy += (jt * ty) / pen.mass;
    pen.omega += (rx * jt * ty - ry * jt * tx) / pen.inertia;

    return {
      type: 'obstacle',
      x: contact.x,
      y: contact.y,
      speed: Math.abs(velAlongNormal),
      obstacleKind: obs.kind,
    };
  }

  return null;
}

function resolvePenCircleObstacle(
  pen: PenEntity,
  obs: CircleObstacle
): CollisionEvent | null {
  if (pen.falling) return null;

  const seg = getPenEndpoints(pen);
  const closest = closestPointOnSegment({ x: obs.x, y: obs.y }, seg.a, seg.b);
  const dx = closest.x - obs.x;
  const dy = closest.y - obs.y;
  const dist = Math.hypot(dx, dy);
  const minDist = pen.radius + obs.radius;

  if (dist >= minDist) return null;

  const nx = dist > 1e-4 ? dx / dist : 1;
  const ny = dist > 1e-4 ? dy / dist : 0;
  const depth = minDist - dist;

  pen.x += nx * depth;
  pen.y += ny * depth;

  const contact = {
    x: obs.x + nx * obs.radius,
    y: obs.y + ny * obs.radius,
  };

  const rx = contact.x - pen.x;
  const ry = contact.y - pen.y;
  const vCx = pen.vx - pen.omega * ry;
  const vCy = pen.vy + pen.omega * rx;
  const velAlongNormal = vCx * nx + vCy * ny;

  if (velAlongNormal < 0) {
    const rCrossN = rx * ny - ry * nx;
    const denom = 1 / pen.mass + (rCrossN * rCrossN) / pen.inertia;
    const e = Math.min(0.9, Math.max(pen.restitution, obs.restitution));
    const j = (-(1 + e) * velAlongNormal) / denom;

    pen.vx += (j * nx) / pen.mass;
    pen.vy += (j * ny) / pen.mass;
    pen.omega += (rx * j * ny - ry * j * nx) / pen.inertia;

    return {
      type: 'obstacle',
      x: contact.x,
      y: contact.y,
      speed: Math.abs(velAlongNormal),
      obstacleKind: obs.kind,
    };
  }

  return null;
}

function checkInkPuddle(pen: PenEntity, puddle: InkPuddle): boolean {
  const cos = Math.cos(-puddle.angle);
  const sin = Math.sin(-puddle.angle);
  const dx = pen.x - puddle.x;
  const dy = pen.y - puddle.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const norm = (lx * lx) / (puddle.rx * puddle.rx) + (ly * ly) / (puddle.ry * puddle.ry);
  return norm <= 1;
}

export function stepPhysics(
  pens: [PenEntity, PenEntity],
  arena: ArenaSpec,
  dt: number
): CollisionEvent[] {
  const events: CollisionEvent[] = [];
  const frameScale = dt * 60;
  const { deskRect } = arena;

  for (const pen of pens) {
    if (pen.overdriveTimer > 0) {
      pen.overdriveTimer = Math.max(0, pen.overdriveTimer - dt);
    }
    syncPenBuffStats(pen);

    if (pen.falling) {
      pen.fallProgress = Math.min(1, pen.fallProgress + dt * 1.85);
      pen.x += pen.fallVx * dt;
      pen.y += pen.fallVy * dt + 280 * pen.fallProgress * dt;
      pen.angle += pen.omega * dt * 1.45;
      continue;
    }

    pen.x += pen.vx * dt;
    pen.y += pen.vy * dt;
    pen.angle += pen.omega * dt;

    let inAnyInk = false;
    let activeDrag = pen.friction;
    let activeInkColor = '#1E293B';
    for (const puddle of arena.puddles) {
      if (checkInkPuddle(pen, puddle)) {
        inAnyInk = true;
        activeDrag = Math.min(activeDrag, puddle.dragFactor);
        activeInkColor = puddle.color;
      }
    }

    if (inAnyInk && !pen.inInk && Math.hypot(pen.vx, pen.vy) > 60) {
      events.push({
        type: 'ink_enter',
        x: pen.x,
        y: pen.y,
        speed: Math.hypot(pen.vx, pen.vy),
        inkColor: activeInkColor,
      });
    }
    pen.inInk = inAnyInk;

    const linearDecay = Math.pow(activeDrag, frameScale);
    const angularDecay = Math.pow(inAnyInk ? 0.88 : 0.945, frameScale);
    pen.vx *= linearDecay;
    pen.vy *= linearDecay;
    pen.omega = clamp(pen.omega * angularDecay, -12, 12);

    if (Math.hypot(pen.vx, pen.vy) < 4) {
      pen.vx = 0;
      pen.vy = 0;
    }
    if (Math.abs(pen.omega) < 0.04) {
      pen.omega = 0;
    }

    for (const obs of arena.obstacles) {
      const ev =
        'radius' in obs
          ? resolvePenCircleObstacle(pen, obs)
          : resolvePenRectObstacle(pen, obs);
      if (ev) events.push(ev);
    }

    // Asymmetric overhang tip-over gravity & symmetric 4-edge fall-off
    const edgeBevel = 8;
    const tipPull = 260 * dt;
    if (pen.x < deskRect.x + edgeBevel) pen.vx -= tipPull;
    else if (pen.x > deskRect.x + deskRect.w - edgeBevel) pen.vx += tipPull;

    if (pen.y < deskRect.y + edgeBevel) pen.vy -= tipPull;
    else if (pen.y > deskRect.y + deskRect.h - edgeBevel) pen.vy += tipPull;

    const edgeMargin = 66;
    pen.nearEdge =
      pen.x - deskRect.x < edgeMargin ||
      deskRect.x + deskRect.w - pen.x < edgeMargin ||
      pen.y - deskRect.y < edgeMargin ||
      deskRect.y + deskRect.h - pen.y < edgeMargin;

    // Symmetric fall-off once pen center crosses any of the 4 desk edges (top, bottom, left, right)
    const fallMargin = 2;
    const offLeft = pen.x < deskRect.x - fallMargin;
    const offRight = pen.x > deskRect.x + deskRect.w + fallMargin;
    const offTop = pen.y < deskRect.y - fallMargin;
    const offBottom = pen.y > deskRect.y + deskRect.h + fallMargin;

    if (offLeft || offRight || offTop || offBottom) {
      pen.falling = true;
      pen.fallProgress = 0;
      pen.fallVx = pen.vx * 0.55;
      pen.fallVy = pen.vy * 0.55;
      if (Math.abs(pen.omega) < 3.2) {
        pen.omega = (pen.omega >= 0 ? 1 : -1) * 5.6;
      }
    }
  }

  const clash = resolvePenPair(pens[0], pens[1]);
  if (clash) events.push(clash);

  return events;
}

export function spawnDeskPowerUps(
  arena: ArenaSpec,
  existing: DeskPowerUp[],
  pens: [PenEntity, PenEntity],
  maxCount = 2
): DeskPowerUp[] {
  const result = [...existing];
  const kinds: PowerUpKind[] = ['power', 'heavy', 'bounce'];
  const { deskRect } = arena;

  let attempts = 0;
  while (result.length < maxCount && attempts < 24) {
    attempts++;
    const x = deskRect.x + deskRect.w * (0.24 + Math.random() * 0.52);
    const y = deskRect.y + deskRect.h * (0.16 + Math.random() * 0.68);
    const radius = 20;

    let blocked = false;
    for (const pen of pens) {
      if (Math.hypot(x - pen.x, y - pen.y) < 115) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    for (const other of result) {
      if (Math.hypot(x - other.x, y - other.y) < 150) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    for (const obs of arena.obstacles) {
      const clearDist = 'radius' in obs ? obs.radius + 44 : Math.max(obs.w, obs.h) * 0.5 + 36;
      if (Math.hypot(x - obs.x, y - obs.y) < clearDist) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    result.push({
      id: `pu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      x,
      y,
      radius,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  return result;
}

export function checkPowerUpPickups(
  pens: [PenEntity, PenEntity],
  powerUps: DeskPowerUp[]
): { remaining: DeskPowerUp[]; collected: PowerUpPickupEvent[] } {
  const collected: PowerUpPickupEvent[] = [];
  const remaining: DeskPowerUp[] = [];

  for (const pu of powerUps) {
    let takenBy: PenEntity | null = null;
    for (const pen of pens) {
      if (pen.falling) continue;
      if (!isPenMoving(pen)) continue;
      const seg = getPenEndpoints(pen);
      const closest = closestPointOnSegment({ x: pu.x, y: pu.y }, seg.a, seg.b);
      if (Math.hypot(closest.x - pu.x, closest.y - pu.y) <= pen.radius + pu.radius) {
        takenBy = pen;
        break;
      }
    }

    if (takenBy) {
      collected.push({ player: takenBy.player, powerUp: pu });
    } else {
      remaining.push(pu);
    }
  }

  return { remaining, collected };
}

interface SimShotResult {
  safe: boolean;
  minEdgeMargin: number;
  hitPlayer: boolean;
  hitObstacleFirst: boolean;
  hitSpeed: number;
  endX: number;
  endY: number;
}

function simulateAIShot(
  aiPen: PenEntity,
  playerPen: PenEntity,
  predX: number,
  predY: number,
  arena: ArenaSpec,
  angle: number,
  power01: number
): SimShotResult {
  const { deskRect } = arena;
  const boostMult = aiPen.powerBoostReady ? 1.38 : 1.0;
  const flickSpeed =
    power01 > 0
      ? (MIN_FLICK_SPEED + power01 * (MAX_FLICK_SPEED - MIN_FLICK_SPEED)) *
        aiPen.spec.powerMultiplier *
        aiPen.powerScale *
        boostMult
      : 0;

  let x = aiPen.x;
  let y = aiPen.y;
  let vx = aiPen.vx + Math.cos(angle) * flickSpeed;
  let vy = aiPen.vy + Math.sin(angle) * flickSpeed;

  const stepDt = 1 / 30;
  const frameScale = stepDt * 60;
  const safeInset = 24;
  let minEdgeMargin = Math.min(
    x - deskRect.x,
    deskRect.x + deskRect.w - x,
    y - deskRect.y,
    deskRect.y + deskRect.h - y
  );
  let safe = minEdgeMargin > 6;
  let hitPlayer = false;
  let hitObstacleFirst = false;
  let hitSpeed = 0;

  const hitRadius = aiPen.radius + playerPen.radius + 14;

  for (let i = 0; i < 42; i++) {
    x += vx * stepDt;
    y += vy * stepDt;

    // Obstacle collisions (circle + rotated rect)
    for (const obs of arena.obstacles) {
      if ('radius' in obs) {
        const dx = x - obs.x;
        const dy = y - obs.y;
        const d = Math.hypot(dx, dy) || 1;
        const minD = obs.radius + aiPen.radius + 4;
        if (d < minD) {
          const nx = dx / d;
          const ny = dy / d;
          x = obs.x + nx * minD;
          y = obs.y + ny * minD;
          const vn = vx * nx + vy * ny;
          if (vn < 0) {
            const e = Math.min(0.9, Math.max(aiPen.restitution, obs.restitution));
            vx -= (1 + e) * vn * nx;
            vy -= (1 + e) * vn * ny;
            if (!hitPlayer) hitObstacleFirst = true;
          }
        }
      } else {
        const cos = Math.cos(-obs.angle);
        const sin = Math.sin(-obs.angle);
        const dx = x - obs.x;
        const dy = y - obs.y;
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        const hw = obs.w * 0.5 + aiPen.radius + 2;
        const hh = obs.h * 0.5 + aiPen.radius + 2;
        if (Math.abs(lx) < hw && Math.abs(ly) < hh) {
          const penX = hw - Math.abs(lx);
          const penY = hh - Math.abs(ly);
          let nLx = 0;
          let nLy = 0;
          let shiftX = 0;
          let shiftY = 0;
          if (penX < penY) {
            nLx = lx >= 0 ? 1 : -1;
            shiftX = nLx * penX;
          } else {
            nLy = ly >= 0 ? 1 : -1;
            shiftY = nLy * penY;
          }
          const wCos = Math.cos(obs.angle);
          const wSin = Math.sin(obs.angle);
          x += shiftX * wCos - shiftY * wSin;
          y += shiftX * wSin + shiftY * wCos;
          const nx = nLx * wCos - nLy * wSin;
          const ny = nLx * wSin + nLy * wCos;
          const vn = vx * nx + vy * ny;
          if (vn < 0) {
            const e = Math.min(0.9, Math.max(aiPen.restitution, obs.restitution));
            vx -= (1 + e) * vn * nx;
            vy -= (1 + e) * vn * ny;
            if (!hitPlayer) hitObstacleFirst = true;
          }
        }
      }
    }

    // Player intercept momentum damping (models losing forward energy on impact)
    if (!hitPlayer) {
      const dPlayer = Math.hypot(x - predX, y - predY);
      if (dPlayer <= hitRadius) {
        hitPlayer = true;
        hitSpeed = Math.hypot(vx, vy);
        const massRatio = aiPen.mass / Math.max(0.5, aiPen.mass + playerPen.mass);
        const retain = clamp(massRatio * 0.72, 0.18, 0.52);
        vx *= retain;
        vy *= retain;
      }
    }

    // Ink drag vs normal desk friction
    let activeDrag = aiPen.friction;
    for (const puddle of arena.puddles) {
      const cos = Math.cos(-puddle.angle);
      const sin = Math.sin(-puddle.angle);
      const lx = (x - puddle.x) * cos - (y - puddle.y) * sin;
      const ly = (x - puddle.x) * sin + (y - puddle.y) * cos;
      if ((lx * lx) / (puddle.rx * puddle.rx) + (ly * ly) / (puddle.ry * puddle.ry) <= 1) {
        activeDrag = Math.min(activeDrag, puddle.dragFactor);
      }
    }

    const decay = Math.pow(activeDrag, frameScale);
    vx *= decay;
    vy *= decay;

    const margin = Math.min(
      x - deskRect.x,
      deskRect.x + deskRect.w - x,
      y - deskRect.y,
      deskRect.y + deskRect.h - y
    );
    if (margin < minEdgeMargin) minEdgeMargin = margin;
    if (margin < 2 || (i >= 2 && margin < safeInset)) {
      safe = false;
      break;
    }

    if (Math.hypot(vx, vy) < 18) break;
  }

  const endMargin = Math.min(
    x - deskRect.x,
    deskRect.x + deskRect.w - x,
    y - deskRect.y,
    deskRect.y + deskRect.h - y
  );
  if (endMargin < safeInset) safe = false;

  return {
    safe,
    minEdgeMargin,
    hitPlayer,
    hitObstacleFirst,
    hitSpeed,
    endX: x,
    endY: y,
  };
}

export function computeAIShot(
  aiPen: PenEntity,
  playerPen: PenEntity,
  arena: ArenaSpec,
  difficulty: AIDifficulty,
  powerUps: DeskPowerUp[] = []
): {
  dirX: number;
  dirY: number;
  power: number;
  holdFire: boolean;
  useSpecial: boolean;
  targetX: number;
  targetY: number;
} {
  const { deskRect } = arena;
  const centerX = deskRect.x + deskRect.w * 0.5;
  const centerY = deskRect.y + deskRect.h * 0.5;

  // 1. Velocity-leading intercept prediction
  const rawDist = Math.hypot(playerPen.x - aiPen.x, playerPen.y - aiPen.y);
  const leadScale = difficulty === 'HARD' ? 0.92 : difficulty === 'MEDIUM' ? 0.72 : 0.4;
  const tLead = clamp((rawDist / 840) * leadScale, 0.04, 0.36);
  const predX = clamp(
    playerPen.x + playerPen.vx * tLead,
    deskRect.x + 28,
    deskRect.x + deskRect.w - 28
  );
  const predY = clamp(
    playerPen.y + playerPen.vy * tLead,
    deskRect.y + 28,
    deskRect.y + deskRect.h - 28
  );

  // Predicted endpoints
  const segTarget = getPenEndpoints(playerPen);
  const offsetDeltaX = predX - playerPen.x;
  const offsetDeltaY = predY - playerPen.y;
  const predEndA = { x: segTarget.a.x + offsetDeltaX, y: segTarget.a.y + offsetDeltaY };
  const predEndB = { x: segTarget.b.x + offsetDeltaX, y: segTarget.b.y + offsetDeltaY };

  // Find nearest cliff edge for the predicted player position
  const edgeDists = [
    { d: predX - deskRect.x, pushX: -1, pushY: 0 },
    { d: deskRect.x + deskRect.w - predX, pushX: 1, pushY: 0 },
    { d: predY - deskRect.y, pushX: 0, pushY: -1 },
    { d: deskRect.y + deskRect.h - predY, pushX: 0, pushY: 1 },
  ].sort((a, b) => a.d - b.d);
  const nearestEdge = edgeDists[0];

  // Check if AI's current drift without firing is safe or dangerous
  const currentDrift = simulateAIShot(aiPen, playerPen, predX, predY, arena, 0, 0);
  const currentSpeed = Math.hypot(aiPen.vx, aiPen.vy);

  // Smart Powerdrive check first (doesn't require flicking!)
  const pdKind = aiPen.spec.powerdrive.kind;
  let specialTargetX = predX;
  let specialTargetY = predY;
  let canUseSpecial = false;

  if (aiPen.specialCharge >= 100) {
    if (pdKind === 'thunderstrike') {
      specialTargetX = clamp(
        predX - nearestEdge.pushX * 26,
        deskRect.x + 18,
        deskRect.x + deskRect.w - 18
      );
      specialTargetY = clamp(
        predY - nearestEdge.pushY * 26,
        deskRect.y + 18,
        deskRect.y + deskRect.h - 18
      );
      canUseSpecial = difficulty !== 'EASY' || Math.random() < 0.65;
    } else if (pdKind === 'shockwave') {
      canUseSpecial = rawDist <= 220;
    } else {
      canUseSpecial = rawDist < 780 && (difficulty !== 'EASY' || Math.random() < 0.7);
    }
  }

  // Emergency Rescue Mode: AI is about to slide off the desk if it doesn't brake/recover!
  if (!currentDrift.safe) {
    let bestRescueAngle = Math.atan2(centerY - aiPen.y, centerX - aiPen.x);
    let bestRescuePower = 0.55;
    let bestRescueScore = -Infinity;

    // Candidate rescue angles: direct center, pure counter-velocity brake, and blended angles
    const toCenterAngle = Math.atan2(centerY - aiPen.y, centerX - aiPen.x);
    const brakeAngle =
      currentSpeed > 20 ? Math.atan2(-aiPen.vy, -aiPen.vx) : toCenterAngle;
    const inwardX =
      (aiPen.x < centerX ? 1 : -1) * Math.max(0, 120 - Math.min(aiPen.x - deskRect.x, deskRect.x + deskRect.w - aiPen.x)) +
      (centerX - aiPen.x) * 0.45;
    const inwardY =
      (aiPen.y < centerY ? 1 : -1) * Math.max(0, 120 - Math.min(aiPen.y - deskRect.y, deskRect.y + deskRect.h - aiPen.y)) +
      (centerY - aiPen.y) * 0.45;
    const inwardAngle = Math.atan2(inwardY, inwardX);

    const rescueAngles = [
      toCenterAngle,
      brakeAngle,
      inwardAngle,
      toCenterAngle + 0.32,
      toCenterAngle - 0.32,
    ];
    const rescuePowers = [0.15, 0.28, 0.44, 0.62, 0.82, 1.0];

    for (const ang of rescueAngles) {
      for (const pwr of rescuePowers) {
        const sim = simulateAIShot(aiPen, playerPen, predX, predY, arena, ang, pwr);
        const distFromCenter = Math.hypot(sim.endX - centerX, sim.endY - centerY);
        const score =
          (sim.safe ? 200 : 0) +
          sim.minEdgeMargin * 1.4 -
          distFromCenter * 0.08 +
          (sim.hitPlayer && sim.safe ? 18 : 0);
        if (score > bestRescueScore) {
          bestRescueScore = score;
          bestRescueAngle = ang;
          bestRescuePower = pwr;
        }
      }
    }

    return {
      dirX: Math.cos(bestRescueAngle),
      dirY: Math.sin(bestRescueAngle),
      power: bestRescuePower,
      holdFire: false,
      useSpecial: canUseSpecial,
      targetX: specialTargetX,
      targetY: specialTargetY,
    };
  }

  // If AI is already fast and currently on a clean, safe collision course with the player, hold fire!
  if (currentSpeed > 230 && currentDrift.hitPlayer && currentDrift.safe) {
    return {
      dirX: aiPen.vx / currentSpeed,
      dirY: aiPen.vy / currentSpeed,
      power: 0.3,
      holdFire: true,
      useSpecial: canUseSpecial,
      targetX: specialTargetX,
      targetY: specialTargetY,
    };
  }

  // 2. Build tactical target waypoints
  const candidateTargets: Array<{
    x: number;
    y: number;
    baseScore: number;
    isAttack: boolean;
  }> = [
    // Outward edge push-off
    {
      x: predX - nearestEdge.pushX * 14,
      y: predY - nearestEdge.pushY * 14,
      baseScore: 14,
      isAttack: true,
    },
    // Direct predictive intercept
    {
      x: predX,
      y: predY,
      baseScore: 12.5,
      isAttack: true,
    },
    // Spin-clip ends
    { x: predEndA.x, y: predEndA.y, baseScore: 9.5, isAttack: true },
    { x: predEndB.x, y: predEndB.y, baseScore: 9.5, isAttack: true },
  ];

  // Bypass lanes around central obstacles so AI routes cleanly instead of slamming walls
  const toPlayerX = predX - aiPen.x;
  const toPlayerY = predY - aiPen.y;
  const distToPlayer = Math.hypot(toPlayerX, toPlayerY) || 1;
  const lineNx = toPlayerX / distToPlayer;
  const lineNy = toPlayerY / distToPlayer;
  const perpX = -lineNy;
  const perpY = lineNx;

  for (const obs of arena.obstacles) {
    const proj = (obs.x - aiPen.x) * lineNx + (obs.y - aiPen.y) * lineNy;
    if (proj > 20 && proj < distToPlayer - 10) {
      const clearance = 'radius' in obs ? obs.radius + 54 : Math.max(obs.w, obs.h) * 0.55 + 48;
      const perpDist = Math.abs((obs.x - aiPen.x) * perpX + (obs.y - aiPen.y) * perpY);
      if (perpDist < clearance) {
        for (const side of [-1, 1]) {
          const wpX = clamp(
            obs.x + perpX * side * (clearance + 26),
            deskRect.x + 70,
            deskRect.x + deskRect.w - 70
          );
          const wpY = clamp(
            obs.y + perpY * side * (clearance + 26),
            deskRect.y + 70,
            deskRect.y + deskRect.h - 70
          );
          candidateTargets.push({
            x: wpX,
            y: wpY,
            baseScore: 10.2,
            isAttack: false,
          });
        }
      }
    }
  }

  // Flank positioning behind player relative to nearest edge
  const pushingOutward = toPlayerX * nearestEdge.pushX + toPlayerY * nearestEdge.pushY > 0;
  if (!pushingOutward && nearestEdge.d < 170) {
    candidateTargets.push({
      x: clamp(
        centerX * 0.45 + predX * 0.55 - nearestEdge.pushX * 72,
        deskRect.x + 80,
        deskRect.x + deskRect.w - 80
      ),
      y: clamp(
        centerY * 0.45 + predY * 0.55 - nearestEdge.pushY * 72,
        deskRect.y + 80,
        deskRect.y + deskRect.h - 80
      ),
      baseScore: difficulty === 'HARD' ? 12.2 : 9.8,
      isAttack: false,
    });
  }

  // Power-ups if reasonably safe
  if (!playerPen.nearEdge) {
    for (const pu of powerUps) {
      if (Math.hypot(pu.x - aiPen.x, pu.y - aiPen.y) < 380) {
        candidateTargets.push({
          x: pu.x,
          y: pu.y,
          baseScore: difficulty === 'HARD' ? 11.4 : 9.0,
          isAttack: false,
        });
      }
    }
  }

  // Safe center control fallback
  candidateTargets.push({
    x: centerX * 0.78 + predX * 0.22,
    y: centerY * 0.78 + predY * 0.22,
    baseScore: 6.5,
    isAttack: false,
  });

  // 3. Evaluate (target, power) grid with full physics rollout
  const testPowers = [0.12, 0.24, 0.38, 0.54, 0.72, 0.9];
  let bestAngle = Math.atan2(centerY - aiPen.y, centerX - aiPen.x);
  let bestPower = 0.45;
  let bestScore = -Infinity;
  let bestIsSafe = false;

  for (const cand of candidateTargets) {
    const ang = Math.atan2(cand.y - aiPen.y, cand.x - aiPen.x);
    for (const pwr of testPowers) {
      const sim = simulateAIShot(aiPen, playerPen, predX, predY, arena, ang, pwr);
      const endDistToCenter = Math.hypot(sim.endX - centerX, sim.endY - centerY);

      let score = cand.baseScore;
      if (sim.safe) {
        score += 100;
        score += clamp(sim.minEdgeMargin, 0, 120) * 0.05;
      } else {
        score -= 120;
      }

      if (sim.hitPlayer) {
        score += 18 + clamp(sim.hitSpeed / 140, 0, 7);
      } else if (cand.isAttack) {
        score -= 7;
      }

      if (sim.hitObstacleFirst) {
        score -= cand.isAttack ? 11 : 5;
      }

      score -= endDistToCenter * 0.015;

      if (score > bestScore) {
        bestScore = score;
        bestAngle = ang;
        bestPower = pwr;
        bestIsSafe = sim.safe;
      }
    }
  }

  // If moving fast and NO candidate shot stays safely on the desk right now, wait a beat for friction to slow us!
  if (!bestIsSafe && currentSpeed > 180) {
    return {
      dirX: Math.cos(bestAngle),
      dirY: Math.sin(bestAngle),
      power: bestPower,
      holdFire: true,
      useSpecial: canUseSpecial,
      targetX: specialTargetX,
      targetY: specialTargetY,
    };
  }

  const angleSpread =
    difficulty === 'EASY' ? 0.13 : difficulty === 'MEDIUM' ? 0.045 : 0.012;
  const powerSpread =
    difficulty === 'EASY' ? 0.1 : difficulty === 'MEDIUM' ? 0.045 : 0.018;

  const finalAngle = bestAngle + (Math.random() * 2 - 1) * angleSpread;
  const finalPower = clamp(bestPower + (Math.random() * 2 - 1) * powerSpread, 0.2, 1.0);

  return {
    dirX: Math.cos(finalAngle),
    dirY: Math.sin(finalAngle),
    power: finalPower,
    holdFire: false,
    useSpecial: canUseSpecial,
    targetX: specialTargetX,
    targetY: specialTargetY,
  };
}
