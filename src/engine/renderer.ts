import { PLAYER_COLORS, STAGE_HEIGHT, STAGE_WIDTH } from '../data/catalog';
import {
  ArenaObstacle,
  ArenaSpec,
  DeskPowerUp,
  FloatingCallout,
  InkPuddle,
  Particle,
  PenEntity,
  PlayerId,
  PowerdriveEffect,
  RectObstacle,
} from '../types/game';

export interface AimPreview {
  player: PlayerId;
  dirX: number;
  dirY: number;
  power01: number;
}

const deskCache = new Map<string, HTMLCanvasElement>();

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function getOrCreateDeskLayer(arena: ArenaSpec): HTMLCanvasElement {
  const cached = deskCache.get(arena.id);
  if (cached) return cached;

  const offscreen = document.createElement('canvas');
  offscreen.width = STAGE_WIDTH;
  offscreen.height = STAGE_HEIGHT;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return offscreen;

  // Classroom floor background (warm dark wood tiles)
  const floorGrad = ctx.createRadialGradient(
    STAGE_WIDTH * 0.5,
    STAGE_HEIGHT * 0.5,
    180,
    STAGE_WIDTH * 0.5,
    STAGE_HEIGHT * 0.5,
    STAGE_WIDTH * 0.72
  );
  floorGrad.addColorStop(0, '#362920');
  floorGrad.addColorStop(1, '#1E1610');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

  // Subtle floor tile grid lines
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = 2;
  for (let gx = 0; gx < STAGE_WIDTH; gx += 128) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, STAGE_HEIGHT);
    ctx.stroke();
  }
  for (let gy = 0; gy < STAGE_HEIGHT; gy += 128) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(STAGE_WIDTH, gy);
    ctx.stroke();
  }

  const { deskRect } = arena;

  // Deep desk shadow onto classroom floor
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRectPath(ctx, deskRect.x + 10, deskRect.y + 18, deskRect.w, deskRect.h, 18);
  ctx.fill();
  ctx.restore();

  // Desk thickness bevel lip
  ctx.fillStyle = arena.woodBevel;
  roundRectPath(ctx, deskRect.x, deskRect.y + 8, deskRect.w, deskRect.h, 16);
  ctx.fill();

  // Main oak desk surface clipped for wood planks & grain
  ctx.save();
  roundRectPath(ctx, deskRect.x, deskRect.y, deskRect.w, deskRect.h, 16);
  ctx.clip();

  ctx.fillStyle = arena.woodBase;
  ctx.fillRect(deskRect.x, deskRect.y, deskRect.w, deskRect.h);

  // Wood plank seams & subtle tonal bands
  const plankCount = 7;
  const plankH = deskRect.h / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const py = deskRect.y + i * plankH;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 215, 0.06)' : 'rgba(65, 32, 8, 0.05)';
    ctx.fillRect(deskRect.x, py, deskRect.w, plankH);

    // Grain waves
    ctx.strokeStyle = arena.woodGrain;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 1.4;
    for (let g = 0; g < 4; g++) {
      const baseLineY = py + (g + 0.5) * (plankH / 4);
      ctx.beginPath();
      for (let x = deskRect.x; x <= deskRect.x + deskRect.w; x += 24) {
        const wave = Math.sin((x + i * 95 + g * 40) * 0.015) * 3.2;
        if (x === deskRect.x) ctx.moveTo(x, baseLineY + wave);
        else ctx.lineTo(x, baseLineY + wave);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (i > 0) {
      ctx.strokeStyle = 'rgba(72, 39, 14, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(deskRect.x, py);
      ctx.lineTo(deskRect.x + deskRect.w, py);
      ctx.stroke();
    }
  }

  // Sunlit top-left highlight wash across oak
  const sunGrad = ctx.createLinearGradient(
    deskRect.x,
    deskRect.y,
    deskRect.x + deskRect.w,
    deskRect.y + deskRect.h
  );
  sunGrad.addColorStop(0, 'rgba(255, 248, 225, 0.14)');
  sunGrad.addColorStop(0.5, 'rgba(255, 248, 225, 0)');
  sunGrad.addColorStop(1, 'rgba(30, 14, 4, 0.14)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(deskRect.x, deskRect.y, deskRect.w, deskRect.h);

  // Exam desk edge hazard striping
  if (arena.warningBorder) {
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.42)';
    ctx.lineWidth = 10;
    ctx.setLineDash([18, 14]);
    ctx.strokeRect(deskRect.x + 8, deskRect.y + 8, deskRect.w - 16, deskRect.h - 16);
    ctx.setLineDash([]);
  }

  // Notebook / Sketchpad / Exam Sheet Center Mat
  if (arena.matRect) {
    const m = arena.matRect;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    roundRectPath(ctx, m.x + 4, m.y + 5, m.w, m.h, 8);
    ctx.fill();

    ctx.fillStyle = '#FAF6EE';
    roundRectPath(ctx, m.x, m.y, m.w, m.h, 8);
    ctx.fill();

    ctx.save();
    roundRectPath(ctx, m.x, m.y, m.w, m.h, 8);
    ctx.clip();

    if (arena.matStyle === 'notebook') {
      // Ruled cyan horizontal lines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1;
      for (let ly = m.y + 32; ly < m.y + m.h; ly += 26) {
        ctx.beginPath();
        ctx.moveTo(m.x, ly);
        ctx.lineTo(m.x + m.w, ly);
        ctx.stroke();
      }
      // Vertical pink margin line
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(m.x + 68, m.y);
      ctx.lineTo(m.x + 68, m.y + m.h);
      ctx.stroke();

      // Three-hole punch rings on left
      for (const hy of [m.y + 72, m.y + m.h * 0.5, m.y + m.h - 72]) {
        ctx.fillStyle = '#8F5A2E';
        ctx.beginPath();
        ctx.arc(m.x + 28, hy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.2)';
        ctx.stroke();
      }
    } else if (arena.matStyle === 'sketchpad') {
      // Subtle isometric/art grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      for (let gx = m.x + 32; gx < m.x + m.w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, m.y);
        ctx.lineTo(gx, m.y + m.h);
        ctx.stroke();
      }
      for (let gy = m.y + 32; gy < m.y + m.h; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(m.x, gy);
        ctx.lineTo(m.x + m.w, gy);
        ctx.stroke();
      }
    } else if (arena.matStyle === 'graph') {
      // Science lab bench green millimeter graph sheet
      ctx.fillStyle = 'rgba(236, 253, 245, 0.96)';
      ctx.fillRect(m.x, m.y, m.w, m.h);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.24)';
      ctx.lineWidth = 1;
      for (let gx = m.x + 24; gx < m.x + m.w; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, m.y);
        ctx.lineTo(gx, m.y + m.h);
        ctx.stroke();
      }
      for (let gy = m.y + 24; gy < m.y + m.h; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(m.x, gy);
        ctx.lineTo(m.x + m.w, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(5, 150, 105, 0.4)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(m.x + 14, m.y + 14, m.w - 28, m.h - 28);
    } else if (arena.matStyle === 'blueprint') {
      // Drafting architectural cobalt blueprint sheet
      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(m.x, m.y, m.w, m.h);
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.24)';
      ctx.lineWidth = 1;
      for (let gx = m.x + 28; gx < m.x + m.w; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, m.y);
        ctx.lineTo(gx, m.y + m.h);
        ctx.stroke();
      }
      for (let gy = m.y + 28; gy < m.y + m.h; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(m.x, gy);
        ctx.lineTo(m.x + m.w, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(219, 234, 254, 0.52)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(m.x + 14, m.y + 14, m.w - 28, m.h - 28);
    } else if (arena.matStyle === 'leather') {
      // Principal's dark burgundy leather desk blotter with brass corners
      ctx.fillStyle = '#3B1821';
      ctx.fillRect(m.x, m.y, m.w, m.h);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(m.x + 12, m.y + 12, m.w - 24, m.h - 24);
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(m.x + m.w * 0.5, m.y + 20);
      ctx.lineTo(m.x + m.w * 0.5, m.y + m.h - 20);
      ctx.stroke();
    } else {
      // Exam sheet border & subtle center crosshairs
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.3)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(m.x + 18, m.y + 18, m.w - 36, m.h - 36);
      ctx.beginPath();
      ctx.moveTo(m.x + m.w * 0.5, m.y + 24);
      ctx.lineTo(m.x + m.w * 0.5, m.y + m.h - 24);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ink puddles baked cleanly onto surface layer
  for (const puddle of arena.puddles) {
    drawInkPuddle(ctx, puddle);
  }

  // Desk edge crisp inner rim highlight
  ctx.strokeStyle = 'rgba(255, 243, 224, 0.35)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, deskRect.x + 1, deskRect.y + 1, deskRect.w - 2, deskRect.h - 2, 16);
  ctx.stroke();

  ctx.restore();

  deskCache.set(arena.id, offscreen);
  return offscreen;
}

function drawInkPuddle(ctx: CanvasRenderingContext2D, puddle: InkPuddle): void {
  ctx.save();
  ctx.translate(puddle.x, puddle.y);
  ctx.rotate(puddle.angle);

  // Irregular organic ink blot
  ctx.fillStyle = puddle.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, puddle.rx, puddle.ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(puddle.rx * 0.55, -puddle.ry * 0.28, puddle.rx * 0.42, puddle.ry * 0.38, 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(-puddle.rx * 0.58, puddle.ry * 0.32, puddle.rx * 0.35, puddle.ry * 0.3, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Glossy specular sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.ellipse(-puddle.rx * 0.25, -puddle.ry * 0.35, puddle.rx * 0.32, puddle.ry * 0.14, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawObstacle(ctx: CanvasRenderingContext2D, obs: ArenaObstacle): void {
  ctx.save();
  ctx.translate(obs.x, obs.y);

  if ('radius' in obs) {
    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.arc(4, 6, obs.radius, 0, Math.PI * 2);
    ctx.fill();

    // Brass disc body
    const grad = ctx.createRadialGradient(-10, -10, 6, 0, 0, obs.radius);
    grad.addColorStop(0, '#FDE68A');
    grad.addColorStop(0.65, obs.color);
    grad.addColorStop(1, '#78350F');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, obs.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, obs.radius - 6, 0, Math.PI * 2);
    ctx.stroke();

    // Center rivet
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawRectObstacle(ctx, obs);
  }

  ctx.restore();
}

function drawRectObstacle(ctx: CanvasRenderingContext2D, obs: RectObstacle): void {
  ctx.rotate(obs.angle);
  const hw = obs.w * 0.5;
  const hh = obs.h * 0.5;

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  roundRectPath(ctx, -hw + 4, -hh + 6, obs.w, obs.h, 6);
  ctx.fill();

  if (obs.kind === 'eraser') {
    // Classic two-tone pink/blue rubber eraser
    ctx.fillStyle = obs.color;
    roundRectPath(ctx, -hw, -hh, obs.w, obs.h, 6);
    ctx.fill();

    // Blue abrasive end
    ctx.save();
    roundRectPath(ctx, -hw, -hh, obs.w, obs.h, 6);
    ctx.clip();
    ctx.fillStyle = obs.accentColor;
    ctx.fillRect(hw * 0.25, -hh, hw * 0.75, obs.h);
    // Paper sleeve stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(-hw * 0.35, -hh, hw * 0.52, obs.h);
    ctx.restore();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, -hw, -hh, obs.w, obs.h, 6);
    ctx.stroke();
  } else {
    // Wooden ruler guardrail
    ctx.fillStyle = obs.color;
    roundRectPath(ctx, -hw, -hh, obs.w, obs.h, 3);
    ctx.fill();

    ctx.strokeStyle = obs.accentColor;
    ctx.lineWidth = 1.4;
    for (let y = -hh + 12; y <= hh - 12; y += 12) {
      const tickLen = y % 36 === 0 ? 9 : 5;
      ctx.beginPath();
      ctx.moveTo(-hw, y);
      ctx.lineTo(-hw + tickLen, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(69, 26, 3, 0.45)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, -hw, -hh, obs.w, obs.h, 3);
    ctx.stroke();
  }
}

export function drawPen(
  ctx: CanvasRenderingContext2D,
  pen: PenEntity,
  isActiveTurn: boolean,
  timeSec: number
): void {
  const scale = pen.falling ? Math.max(0.32, 1 - pen.fallProgress * 0.68) : 1;
  const alpha = pen.falling ? Math.max(0, 1 - Math.pow(pen.fallProgress, 2.2)) : 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(pen.x, pen.y);
  ctx.scale(scale, scale);

  // Overdrive Special charge ring & Ready/Active electric aura
  if (!pen.falling && (pen.specialCharge > 0 || pen.overdriveTimer > 0)) {
    const pct = pen.overdriveTimer > 0 ? 1 : Math.min(1, pen.specialCharge / 100);
    ctx.save();
    if (pen.overdriveTimer > 0 || pen.specialCharge >= 100) {
      const pulse = 0.8 + Math.sin(timeSec * 11) * 0.2;
      ctx.strokeStyle =
        pen.overdriveTimer > 0
          ? `rgba(251, 191, 36, ${0.95 * pulse})`
          : `rgba(245, 158, 11, ${0.85 * pulse})`;
      ctx.lineWidth = pen.overdriveTimer > 0 ? 5.5 : 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, pen.overdriveTimer > 0 ? 30 : 25, 0, Math.PI * 2);
      ctx.stroke();

      // Orbiting electric spark dots
      const orbitR = pen.overdriveTimer > 0 ? 34 : 28;
      ctx.fillStyle = '#FEF3C7';
      for (let i = 0; i < 3; i++) {
        const a = timeSec * (pen.overdriveTimer > 0 ? 10 : 4.5) + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * orbitR, Math.sin(a) * orbitR, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 22, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Active turn halo / power boost / heavy / bouncy aura underneath pen
  if (!pen.falling && (isActiveTurn || pen.powerBoostReady || pen.heavyTurns > 0 || pen.bouncyTurns > 0 || pen.overdriveTimer > 0)) {
    const pulse = 0.85 + Math.sin(timeSec * 5.2) * 0.15;
    ctx.save();
    ctx.rotate(pen.angle);
    ctx.strokeStyle = pen.overdriveTimer > 0
      ? `rgba(251, 191, 36, ${0.95 * pulse})`
      : pen.powerBoostReady
      ? `rgba(245, 158, 11, ${0.8 * pulse})`
      : pen.heavyTurns > 0
      ? `rgba(148, 163, 184, ${0.8 * pulse})`
      : pen.bouncyTurns > 0
      ? `rgba(16, 185, 129, ${0.8 * pulse})`
      : PLAYER_COLORS[pen.player].glow;
    ctx.lineWidth = pen.overdriveTimer > 0 || pen.powerBoostReady || pen.heavyTurns > 0 || pen.bouncyTurns > 0 ? 6 : 5;
    roundRectPath(
      ctx,
      -pen.halfLength - 7,
      -pen.radius - 7,
      pen.spec.length + 14,
      pen.radius * 2 + 14,
      pen.radius + 7
    );
    ctx.stroke();
    ctx.restore();
  }

  // Drop shadow
  const shadowOff = pen.falling ? 14 + pen.fallProgress * 28 : 5;
  ctx.save();
  ctx.translate(shadowOff * 0.65, shadowOff);
  ctx.rotate(pen.angle);
  ctx.fillStyle = pen.falling ? 'rgba(0, 0, 0, 0.18)' : 'rgba(0, 0, 0, 0.30)';
  roundRectPath(
    ctx,
    -pen.halfLength,
    -pen.radius,
    pen.spec.length,
    pen.radius * 2,
    pen.radius
  );
  ctx.fill();
  ctx.restore();

  // Pen body
  ctx.save();
  ctx.rotate(pen.angle);

  const hl = pen.halfLength;
  const r = pen.radius;
  const style = pen.spec.style;

  // Tip cone at +hl, end cap at -hl
  const bodyStart = -hl + 6;
  const bodyEnd = hl - 18;

  // Barrel base
  const barrelGrad = ctx.createLinearGradient(0, -r, 0, r);
  if (style === 'fountain') {
    barrelGrad.addColorStop(0, '#FDE68A');
    barrelGrad.addColorStop(0.32, '#D97706');
    barrelGrad.addColorStop(0.75, pen.primaryColor);
    barrelGrad.addColorStop(1, '#451A03');
  } else if (style === 'drafting') {
    barrelGrad.addColorStop(0, '#F1F5F9');
    barrelGrad.addColorStop(0.35, pen.primaryColor);
    barrelGrad.addColorStop(1, '#0F172A');
  } else {
    barrelGrad.addColorStop(0, '#FFFFFF');
    barrelGrad.addColorStop(0.24, pen.primaryColor);
    barrelGrad.addColorStop(0.85, pen.secondaryColor);
    barrelGrad.addColorStop(1, '#1E293B');
  }

  ctx.fillStyle = barrelGrad;
  roundRectPath(ctx, bodyStart, -r, bodyEnd - bodyStart, r * 2, style === 'marker' ? 5 : r * 0.45);
  ctx.fill();

  // Tip cone
  ctx.fillStyle = style === 'fountain' ? '#FBBF24' : '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(bodyEnd, -r * 0.88);
  ctx.lineTo(hl, 0);
  ctx.lineTo(bodyEnd, r * 0.88);
  ctx.closePath();
  ctx.fill();

  // Nib ink tip
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(hl - 2, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // End clicker / cap
  ctx.fillStyle = style === 'gel' ? '#F8FAFC' : '#334155';
  roundRectPath(ctx, -hl, -r * 0.78, 12, r * 1.56, 3);
  ctx.fill();

  // Rubber grip or brass ring band
  if (style === 'gel' || style === 'ballpoint') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.fillRect(bodyEnd - 24, -r, 18, r * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    for (let gx = bodyEnd - 21; gx <= bodyEnd - 9; gx += 4) {
      ctx.beginPath();
      ctx.moveTo(gx, -r + 1);
      ctx.lineTo(gx, r - 1);
      ctx.stroke();
    }
  } else if (style === 'fountain' || style === 'marker') {
    ctx.fillStyle = style === 'fountain' ? '#FDE68A' : '#F8FAFC';
    ctx.fillRect(-10, -r, 10, r * 2);
  }

  // Metallic pocket clip along top side
  ctx.fillStyle = style === 'fountain' ? '#FDE68A' : '#CBD5E1';
  roundRectPath(ctx, bodyStart + 6, -r - 2.5, 36, 4.5, 2);
  ctx.fill();

  // Crisp outer outline for instant silhouette clarity
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 1.4;
  roundRectPath(ctx, bodyStart, -r, bodyEnd - bodyStart, r * 2, style === 'marker' ? 5 : r * 0.45);
  ctx.stroke();

  ctx.restore();

  // Clean player tag pill-free floating marker (small crisp circle badge)
  if (!pen.falling) {
    ctx.fillStyle = pen.primaryColor;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FAF6EE';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`P${pen.player}`, 0, 0.5);
  }

  ctx.restore();
}

function drawAimPreview(ctx: CanvasRenderingContext2D, pen: PenEntity, aim: AimPreview): void {
  if (pen.falling) return;

  const power = Math.max(0.08, Math.min(1, aim.power01));
  const color = PLAYER_COLORS[pen.player].primary;
  const maxDist = 75 + power * 230;

  ctx.save();

  // Power ring around pen center
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(pen.x, pen.y, 28, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = power > 0.8 ? '#F59E0B' : color;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(
    pen.x,
    pen.y,
    28,
    -Math.PI * 0.5,
    -Math.PI * 0.5 + Math.PI * 2 * power
  );
  ctx.stroke();

  // Slingshot pullback tail indicator (opposite shot direction)
  const pullDist = 26 + power * 92;
  const pullX = pen.x - aim.dirX * pullDist;
  const pullY = pen.y - aim.dirY * pullDist;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(pen.x, pen.y);
  ctx.lineTo(pullX, pullY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(pullX, pullY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Forward dotted trajectory line
  const steps = 9;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const px = pen.x + aim.dirX * maxDist * t;
    const py = pen.y + aim.dirY * maxDist * t;
    const dotRadius = (1 - t * 0.55) * 5.2;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.92 - t * 0.58;
    ctx.beginPath();
    ctx.arc(px, py, dotRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Arrowhead at tip of trajectory
  const tipX = pen.x + aim.dirX * (maxDist + 14);
  const tipY = pen.y + aim.dirY * (maxDist + 14);
  const perpX = -aim.dirY;
  const perpY = aim.dirX;
  ctx.fillStyle = pen.powerBoostReady ? '#F59E0B' : color;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - aim.dirX * 14 + perpX * 8, tipY - aim.dirY * 14 + perpY * 8);
  ctx.lineTo(tipX - aim.dirX * 14 - perpX * 8, tipY - aim.dirY * 14 - perpY * 8);
  ctx.closePath();
  ctx.fill();

  // Power % label beside pullback handle
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, pullX - 24, pullY + 13, 48, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#FAF6EE';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.round(power * 100)}%`, pullX, pullY + 23.5);

  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;

    if (p.kind === 'star') {
      // Sharp 4-point comic impact spike
      const s = p.size;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? s : s * 0.38;
        const a = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillRect(-p.size, -p.size * 0.3, p.size * 2, p.size * 0.6);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawCallouts(ctx: CanvasRenderingContext2D, callouts: FloatingCallout[]): void {
  for (const c of callouts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, c.alpha);
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale);

    ctx.font = '800 24px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1E1610';
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);
    ctx.restore();
  }
}

function drawPowerUps(
  ctx: CanvasRenderingContext2D,
  powerUps: DeskPowerUp[],
  timeSec: number
): void {
  for (const pu of powerUps) {
    const bob = Math.sin(timeSec * 3.8 + pu.bobPhase) * 2.5;
    const pulse = 1 + Math.sin(timeSec * 5 + pu.bobPhase) * 0.06;
    ctx.save();
    ctx.translate(pu.x, pu.y + bob);
    ctx.scale(pulse, pulse);

    const palette =
      pu.kind === 'power'
        ? { bg: '#F59E0B', ring: '#FEF3C7', icon: '#1E1610', label: 'BOOST' }
        : pu.kind === 'heavy'
        ? { bg: '#475569', ring: '#E2E8F0', icon: '#FAF6EE', label: 'HEAVY' }
        : { bg: '#10B981', ring: '#D1FAE5', icon: '#052E16', label: 'BOUNCE' };

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.arc(3, 5, pu.radius, 0, Math.PI * 2);
    ctx.fill();

    // Outer glowing ring
    ctx.fillStyle = palette.bg;
    ctx.beginPath();
    ctx.arc(0, 0, pu.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.ring;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Crisp vector icon inside token
    ctx.fillStyle = palette.icon;
    ctx.strokeStyle = palette.icon;
    if (pu.kind === 'power') {
      // Lightning bolt
      ctx.beginPath();
      ctx.moveTo(2, -10);
      ctx.lineTo(-6, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-2, 10);
      ctx.lineTo(6, -1);
      ctx.lineTo(0, -1);
      ctx.closePath();
      ctx.fill();
    } else if (pu.kind === 'heavy') {
      // Shield / mass block
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, -6);
      ctx.lineTo(7, 3);
      ctx.lineTo(0, 10);
      ctx.lineTo(-7, 3);
      ctx.lineTo(-8, -6);
      ctx.closePath();
      ctx.fill();
    } else {
      // Bouncy spring / star
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 10 : 4.5;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Tiny readable label underneath
    ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1E1610';
    ctx.strokeText(palette.label, 0, pu.radius + 4);
    ctx.fillStyle = palette.ring;
    ctx.fillText(palette.label, 0, pu.radius + 4);

    ctx.restore();
  }
}

function drawPowerdrives(
  ctx: CanvasRenderingContext2D,
  effects: PowerdriveEffect[],
  timeSec: number
): void {
  for (const eff of effects) {
    const t = Math.max(0, eff.life / eff.maxLife);
    ctx.save();

    if (eff.kind === 'fireball') {
      if (eff.hitApplied) {
        const expR = eff.maxRadius * (1.2 - t * 0.65);
        ctx.globalAlpha = t * 0.9;
        const grad = ctx.createRadialGradient(eff.x, eff.y, 4, eff.x, eff.y, expR);
        grad.addColorStop(0, '#FEF08A');
        grad.addColorStop(0.45, '#F97316');
        grad.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(eff.x, eff.y, expR, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Blazing fireball orb + flame halo
        const grad = ctx.createRadialGradient(eff.x, eff.y, 3, eff.x, eff.y, eff.radius * 1.9);
        grad.addColorStop(0, '#FEF9C3');
        grad.addColorStop(0.45, '#F97316');
        grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(eff.x, eff.y, eff.radius * 1.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(eff.x, eff.y, eff.radius * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (eff.kind === 'thunderstrike') {
      ctx.globalAlpha = Math.min(1, t * 1.4);
      // Ground blast ring
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4 + t * 5;
      ctx.beginPath();
      ctx.arc(eff.x, eff.y, eff.maxRadius * (1.05 - t * 0.35), 0, Math.PI * 2);
      ctx.stroke();

      const glow = ctx.createRadialGradient(eff.x, eff.y, 4, eff.x, eff.y, eff.maxRadius);
      glow.addColorStop(0, 'rgba(254, 249, 195, 0.75)');
      glow.addColorStop(0.5, 'rgba(250, 204, 21, 0.35)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(eff.x, eff.y, eff.maxRadius, 0, Math.PI * 2);
      ctx.fill();

      // Jagged sky lightning bolt striking down to (x, y)
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 6 * t + 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(eff.x - 28, 0);
      ctx.lineTo(eff.x + 18, eff.y * 0.28);
      ctx.lineTo(eff.x - 16, eff.y * 0.56);
      ctx.lineTo(eff.x + 14, eff.y * 0.8);
      ctx.lineTo(eff.x, eff.y);
      ctx.stroke();
    } else if (eff.kind === 'shockwave') {
      ctx.globalAlpha = t * 0.92;
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 10 * t + 3;
      ctx.beginPath();
      ctx.arc(eff.x, eff.y, eff.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FAF5FF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(eff.x, eff.y, Math.max(8, eff.radius * 0.72), 0, Math.PI * 2);
      ctx.stroke();
    } else if (eff.kind === 'ricochet_orb') {
      ctx.translate(eff.x, eff.y);
      ctx.rotate(timeSec * 12);
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, eff.radius * 1.5);
      grad.addColorStop(0, '#ECFDF5');
      grad.addColorStop(0.5, '#10B981');
      grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, eff.radius * 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#A7F3D0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, eff.radius * 1.05, eff.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, eff.radius * 1.05, eff.radius * 0.55, Math.PI * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (eff.kind === 'rail_beam') {
      ctx.globalAlpha = Math.min(1, t * 1.5);
      ctx.lineCap = 'round';
      // Outer cyan beam glow
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 28 * t + 6;
      ctx.beginPath();
      ctx.moveTo(eff.x, eff.y);
      ctx.lineTo(eff.targetX, eff.targetY);
      ctx.stroke();

      // Inner bright core
      ctx.strokeStyle = '#F0F9FF';
      ctx.lineWidth = 7 * t + 2;
      ctx.beginPath();
      ctx.moveTo(eff.x, eff.y);
      ctx.lineTo(eff.targetX, eff.targetY);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export interface PowerdriveAimPreview {
  pen: PenEntity;
  targetX: number;
  targetY: number;
  holdingRight: boolean;
}

function drawPowerdriveAim(
  ctx: CanvasRenderingContext2D,
  aim: PowerdriveAimPreview,
  timeSec: number
): void {
  const { pen, targetX, targetY, holdingRight } = aim;
  const kind = pen.spec.powerdrive.kind;
  const color = pen.spec.powerdrive.color;
  const pulse = 0.78 + Math.sin(timeSec * 9) * 0.22;

  ctx.save();
  ctx.globalAlpha = holdingRight ? 0.95 : 0.62;

  if (kind === 'thunderstrike') {
    // Ground strike circle right under the cursor
    ctx.strokeStyle = color;
    ctx.lineWidth = holdingRight ? 3.2 : 2.2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(targetX, targetY, 112, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
    ctx.beginPath();
    ctx.arc(targetX, targetY, 112, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'shockwave') {
    // 360-degree pulse ring around player's pen
    ctx.strokeStyle = color;
    ctx.lineWidth = holdingRight ? 3.5 : 2.2;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(pen.x, pen.y, 235, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Directional line from pen directly to/through cursor
    const dx = targetX - pen.x;
    const dy = targetY - pen.y;
    const dist = Math.hypot(dx, dy);
    const nx = dist >= 14 ? dx / dist : Math.cos(pen.angle);
    const ny = dist >= 14 ? dy / dist : Math.sin(pen.angle);
    const endX = kind === 'rail_beam' ? pen.x + nx * 1300 : pen.x + nx * Math.max(dist, 260);
    const endY = kind === 'rail_beam' ? pen.y + ny * 1300 : pen.y + ny * Math.max(dist, 260);

    ctx.strokeStyle = color;
    ctx.lineWidth = holdingRight ? 4 : 2.5;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(pen.x, pen.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Crisp crosshair at cursor position
  if (kind !== 'shockwave') {
    const r = (holdingRight ? 16 : 12) * pulse;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(targetX, targetY, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(targetX - r - 5, targetY);
    ctx.lineTo(targetX + r + 5, targetY);
    ctx.moveTo(targetX, targetY - r - 5);
    ctx.lineTo(targetX, targetY + r + 5);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  arena: ArenaSpec,
  pens: [PenEntity, PenEntity],
  powerUps: DeskPowerUp[],
  aimPreviews: AimPreview[],
  particles: Particle[],
  callouts: FloatingCallout[],
  activeTurn: PlayerId | null,
  shakeX: number,
  shakeY: number,
  timeSec: number,
  powerdrives: PowerdriveEffect[] = [],
  powerdriveAim: PowerdriveAimPreview | null = null
): void {
  ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Cached desk + floor + notebook + puddles layer
  const deskCanvas = getOrCreateDeskLayer(arena);
  ctx.drawImage(deskCanvas, 0, 0);

  // Subtle edge danger glow if any pen is near the cliff
  for (const pen of pens) {
    if (!pen.falling && pen.nearEdge) {
      const pulse = 0.35 + Math.sin(timeSec * 8) * 0.25;
      ctx.save();
      ctx.strokeStyle = `rgba(245, 158, 11, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pen.x, pen.y, pen.halfLength * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Obstacles
  for (const obs of arena.obstacles) {
    drawObstacle(ctx, obs);
  }

  // Desk collectible power-ups
  drawPowerUps(ctx, powerUps, timeSec);

  // Live Powerdrive target reticle when charged
  if (powerdriveAim) {
    drawPowerdriveAim(ctx, powerdriveAim, timeSec);
  }

  // Pens (draw falling pens first so surviving pen stays crisp on top)
  const orderedPens = [...pens].sort((a, b) => Number(b.falling) - Number(a.falling));
  for (const pen of orderedPens) {
    drawPen(ctx, pen, activeTurn === pen.player, timeSec);
  }

  // Active Powerdrive projectiles, thunderbolts, shockwaves, and rail beams
  drawPowerdrives(ctx, powerdrives, timeSec);

  // Aim previews
  for (const aim of aimPreviews) {
    const pen = aim.player === 1 ? pens[0] : pens[1];
    drawAimPreview(ctx, pen, aim);
  }

  // Particles & comic callouts
  drawParticles(ctx, particles);
  drawCallouts(ctx, callouts);

  ctx.restore();
}
