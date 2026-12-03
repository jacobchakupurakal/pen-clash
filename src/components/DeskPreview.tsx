import { ArenaSpec } from '../types/game';

interface DeskPreviewProps {
  arena: ArenaSpec;
  className?: string;
}

export function DeskPreview({ arena, className = 'h-14 w-24' }: DeskPreviewProps) {
  const d = arena.deskRect;
  const mapX = (wx: number) => 9 + ((wx - d.x) / d.w) * 100;
  const mapY = (wy: number) => 6 + ((wy - d.y) / d.h) * 51;
  const mapW = (ww: number) => (ww / d.w) * 100;
  const mapH = (wh: number) => (wh / d.h) * 51;

  const matFill =
    arena.matStyle === 'blueprint'
      ? '#1E3A8A'
      : arena.matStyle === 'leather'
      ? '#3B1821'
      : arena.matStyle === 'graph'
      ? '#ECFDF5'
      : '#FAF6EE';

  return (
    <svg
      viewBox="0 0 120 72"
      className={className}
      role="img"
      aria-label={`${arena.name} preview`}
    >
      {/* Floor backdrop */}
      <rect x="0" y="0" width="120" height="72" rx="6" fill="#1E1610" />

      {/* Desk bevel & shadow */}
      <rect x="10" y="10" width="100" height="54" rx="5" fill="rgba(0,0,0,0.45)" />
      <rect x="9" y="8" width="100" height="53" rx="5" fill={arena.woodBevel} />

      {/* Oak surface */}
      <rect x="9" y="6" width="100" height="51" rx="5" fill={arena.woodBase} />

      {/* Plank subtle lines */}
      <line x1="9" y1="23" x2="109" y2="23" stroke={arena.woodGrain} strokeWidth="0.7" opacity="0.5" />
      <line x1="9" y1="40" x2="109" y2="40" stroke={arena.woodGrain} strokeWidth="0.7" opacity="0.5" />

      {/* Warning edge for Exam / Principal desks */}
      {arena.warningBorder && (
        <rect
          x="11"
          y="8"
          width="96"
          height="47"
          rx="4"
          fill="none"
          stroke="#E11D48"
          strokeWidth="2"
          strokeDasharray="4 3"
          opacity="0.75"
        />
      )}

      {/* Center Paper / Blueprint / Leather Mat */}
      <rect x="26" y="13" width="66" height="37" rx="2.5" fill={matFill} />

      {arena.matStyle === 'notebook' && (
        <g>
          <line x1="35" y1="13" x2="35" y2="50" stroke="#FDA4AF" strokeWidth="1" />
          <line x1="26" y1="22" x2="92" y2="22" stroke="#BAE6FD" strokeWidth="0.8" />
          <line x1="26" y1="31" x2="92" y2="31" stroke="#BAE6FD" strokeWidth="0.8" />
          <line x1="26" y1="40" x2="92" y2="40" stroke="#BAE6FD" strokeWidth="0.8" />
        </g>
      )}

      {(arena.matStyle === 'sketchpad' || arena.matStyle === 'graph') && (
        <g
          stroke={arena.matStyle === 'graph' ? '#6EE7B7' : '#CBD5E1'}
          strokeWidth="0.6"
          opacity="0.7"
        >
          <line x1="48" y1="13" x2="48" y2="50" />
          <line x1="70" y1="13" x2="70" y2="50" />
          <line x1="26" y1="31" x2="92" y2="31" />
        </g>
      )}

      {arena.matStyle === 'blueprint' && (
        <g stroke="#93C5FD" strokeWidth="0.6" opacity="0.45">
          <rect x="29" y="16" width="60" height="31" fill="none" />
          <line x1="59" y1="13" x2="59" y2="50" />
          <line x1="26" y1="31" x2="92" y2="31" />
        </g>
      )}

      {arena.matStyle === 'leather' && (
        <rect
          x="29"
          y="16"
          width="60"
          height="31"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="0.9"
          opacity="0.75"
        />
      )}

      {arena.matStyle === 'exam_sheet' && (
        <rect
          x="30"
          y="17"
          width="58"
          height="29"
          fill="none"
          stroke="#94A3B8"
          strokeWidth="0.8"
        />
      )}

      {/* Ink / Spill puddles */}
      {arena.puddles.map((p) => (
        <ellipse
          key={p.id}
          cx={mapX(p.x)}
          cy={mapY(p.y)}
          rx={Math.max(2, mapW(p.rx))}
          ry={Math.max(2, mapH(p.ry))}
          transform={`rotate(${(p.angle * 180) / Math.PI} ${mapX(p.x)} ${mapY(p.y)})`}
          fill={p.color}
        />
      ))}

      {/* Obstacles */}
      {arena.obstacles.map((obs) => {
        if ('radius' in obs) {
          return (
            <circle
              key={obs.id}
              cx={mapX(obs.x)}
              cy={mapY(obs.y)}
              r={Math.max(2.6, mapW(obs.radius))}
              fill={obs.color}
              stroke={obs.accentColor}
              strokeWidth="0.8"
            />
          );
        }
        const cx = mapX(obs.x);
        const cy = mapY(obs.y);
        const rw = Math.max(2.2, mapW(obs.w));
        const rh = Math.max(2.2, mapH(obs.h));
        return (
          <rect
            key={obs.id}
            x={cx - rw * 0.5}
            y={cy - rh * 0.5}
            width={rw}
            height={rh}
            rx={1}
            transform={`rotate(${(obs.angle * 180) / Math.PI} ${cx} ${cy})`}
            fill={obs.color}
          />
        );
      })}

      {/* Mini P1 & P2 pens */}
      <line x1="39" y1="26" x2="39" y2="37" stroke="#E11D48" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="79" y1="26" x2="79" y2="37" stroke="#2563EB" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
