import { PenSpec } from '../types/game';

interface PenIllustrationProps {
  spec: PenSpec;
  primaryColor?: string;
  secondaryColor?: string;
  className?: string;
}

export function PenIllustration({
  spec,
  primaryColor = '#E11D48',
  secondaryColor = '#9F1239',
  className = 'h-8 w-32',
}: PenIllustrationProps) {
  const style = spec.style;
  const barrelH = style === 'marker' ? 18 : style === 'fountain' ? 14 : style === 'drafting' ? 10 : 12;
  const barrelY = 18 - barrelH / 2;
  const lenScale = spec.length / 128; // normalize around longest pen
  const endX = 18 + Math.round(110 * lenScale);
  const bodyEnd = endX - 18;
  const gradId = `pen_grad_${spec.id}_${primaryColor.replace('#', '')}`;

  return (
    <svg
      viewBox="0 0 152 36"
      className={className}
      role="img"
      aria-label={`${spec.name} illustration`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          {style === 'fountain' ? (
            <>
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="35%" stopColor="#D97706" />
              <stop offset="80%" stopColor={primaryColor} />
              <stop offset="100%" stopColor="#451A03" />
            </>
          ) : style === 'drafting' ? (
            <>
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="40%" stopColor={primaryColor} />
              <stop offset="100%" stopColor="#0F172A" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="28%" stopColor={primaryColor} />
              <stop offset="85%" stopColor={secondaryColor} />
              <stop offset="100%" stopColor="#1E293B" />
            </>
          )}
        </linearGradient>
      </defs>

      {/* Subtle desk shadow */}
      <rect
        x="10"
        y={barrelY + 3}
        width={endX - 6}
        height={barrelH}
        rx={barrelH / 2}
        fill="rgba(0,0,0,0.35)"
      />

      {/* End clicker / cap */}
      <rect
        x="6"
        y={18 - barrelH * 0.36}
        width="12"
        height={barrelH * 0.72}
        rx="2.5"
        fill={style === 'gel' ? '#F8FAFC' : '#475569'}
      />

      {/* Main barrel */}
      <rect
        x="14"
        y={barrelY}
        width={bodyEnd - 14}
        height={barrelH}
        rx={style === 'marker' ? 4 : 3}
        fill={`url(#${gradId})`}
        stroke="rgba(15,23,42,0.6)"
        strokeWidth="1.2"
      />

      {/* Grip ridges or center accent band */}
      {(style === 'gel' || style === 'ballpoint') && (
        <g>
          <rect
            x={bodyEnd - 24}
            y={barrelY}
            width="18"
            height={barrelH}
            fill="rgba(15,23,42,0.38)"
          />
          {[0, 4, 8, 12].map((off) => (
            <line
              key={off}
              x1={bodyEnd - 21 + off}
              y1={barrelY + 1}
              x2={bodyEnd - 21 + off}
              y2={barrelY + barrelH - 1}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1"
            />
          ))}
        </g>
      )}

      {(style === 'fountain' || style === 'marker') && (
        <rect
          x="52"
          y={barrelY}
          width="9"
          height={barrelH}
          fill={style === 'fountain' ? '#FDE68A' : '#F8FAFC'}
        />
      )}

      {/* Metallic pocket clip */}
      <rect
        x="22"
        y={barrelY - 3}
        width="34"
        height="4.5"
        rx="2"
        fill={style === 'fountain' ? '#FDE68A' : '#CBD5E1'}
      />

      {/* Tip cone */}
      <polygon
        points={`${bodyEnd},${18 - barrelH * 0.44} ${endX},18 ${bodyEnd},${18 + barrelH * 0.44}`}
        fill={style === 'fountain' ? '#FBBF24' : '#E2E8F0'}
      />

      {/* Nib tip */}
      <circle cx={endX - 1} cy="18" r="2.2" fill="#0F172A" />
    </svg>
  );
}
