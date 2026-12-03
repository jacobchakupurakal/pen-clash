import { Activity, Pause, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import { getArenaById, getCpuLevel, getPenById } from '../data/catalog';
import { HudSnapshot, MatchConfig, PlayerId, PlayerProfile } from '../types/game';

interface GameHUDProps {
  hud: HudSnapshot;
  config: MatchConfig;
  profile: PlayerProfile;
  onlineMyPlayer?: PlayerId;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRequestPowerBoost: (player: PlayerId) => void;
  onTriggerSpecial?: (player: PlayerId) => void;
}

export function GameHUD({
  hud,
  config,
  profile,
  onlineMyPlayer = 1,
  muted,
  onToggleMute,
  onPause,
  onRequestPowerBoost,
  onTriggerSpecial,
}: GameHUDProps) {
  const arena = getArenaById(config.arenaId);
  const cpuLevelSpec = getCpuLevel(profile.cpuLevel);
  const p1Pen = getPenById(profile.selectedP1Pen);
  const p2Pen = getPenById(profile.selectedP2Pen);
  const p1Label =
    config.mode === 'ONLINE'
      ? onlineMyPlayer === 1
        ? 'You (P1)'
        : 'Friend (P1)'
      : 'Player 1';
  const p2Label =
    config.mode === '1P_AI'
      ? `CPU Lv.${cpuLevelSpec.level}`
      : config.mode === 'ONLINE'
      ? onlineMyPlayer === 2
        ? 'You (P2)'
        : 'Friend (P2)'
      : 'Player 2';

  const canOfferBoost =
    config.mode !== 'ONLINE' &&
    config.pacing === 'TURN_BASED' &&
    !hud.isSettling &&
    !(config.mode === '1P_AI' && hud.activeTurn === 2) &&
    !(hud.activeTurn === 1 ? hud.p1PowerBoost : hud.p2PowerBoost);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Unobtrusive Match Bar */}
      <header className="pointer-events-auto mx-auto flex w-full max-w-6xl items-center justify-between gap-3 rounded-xl border border-[#FAF6EE]/10 bg-[#1E1610]/90 px-3 py-2 shadow-lg backdrop-blur-sm sm:px-5">
        {/* Player 1 Zone */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E11D48] font-display text-sm font-extrabold text-white">
            P1
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-bold text-[#FAF6EE]">
                {p1Label}
              </span>
              {config.pacing === 'TURN_BASED' && hud.activeTurn === 1 && !hud.isSettling && (
                <span className="text-[11px] font-bold tracking-wide text-[#FB7185] whitespace-nowrap">
                  · YOUR TURN
                </span>
              )}
              {hud.p1PowerBoost && (
                <span title="Power Shot Ready"><Zap className="h-3.5 w-3.5 text-[#F59E0B]" /></span>
              )}
              {hud.p1HeavyActive && (
                <span title="Heavy Mass Active"><Shield className="h-3.5 w-3.5 text-[#CBD5E1]" /></span>
              )}
              {hud.p1BouncyActive && (
                <span title="Bouncy Grip Active"><Activity className="h-3.5 w-3.5 text-[#34D399]" /></span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-[#D6C7B2]">
              <span className="truncate">{p1Pen.name}</span>
              <span aria-hidden="true">·</span>
              <div className="flex items-center gap-1" aria-label={`Player 1 score ${hud.p1Score}`}>
                {Array.from({ length: hud.roundsToWin }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full border ${
                      idx < hud.p1Score
                        ? 'border-[#FB7185] bg-[#E11D48]'
                        : 'border-[#FAF6EE]/30 bg-transparent'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="mt-1 flex items-center gap-2">
              {config.pacing === 'SIMULTANEOUS' && (
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#FAF6EE]/15" title="Flick Stamina">
                  <div
                    className="h-full bg-[#E11D48] transition-all duration-75"
                    style={{ width: `${Math.round(hud.p1Stamina)}%` }}
                  />
                </div>
              )}
              <div
                className="h-1.5 w-16 overflow-hidden rounded-full bg-[#FAF6EE]/15"
                title={`Powerdrive (${p1Pen.powerdrive.name}): ${Math.round(hud.p1SpecialCharge)}%`}
              >
                <div
                  className={`h-full transition-all duration-100 ${
                    hud.p1SpecialCharge >= 100 ? 'bg-[#FCD34D] animate-pulse' : 'bg-[#F59E0B]'
                  }`}
                  style={{ width: `${Math.min(100, Math.round(hud.p1SpecialCharge))}%` }}
                />
              </div>
              {hud.p1SpecialCharge >= 100 && onTriggerSpecial && (config.mode !== 'ONLINE' || onlineMyPlayer === 1) && (
                <button
                  type="button"
                  onClick={() => onTriggerSpecial(1)}
                  className="rounded-md bg-[#F59E0B] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1E1610] hover:bg-[#FBBF24] cursor-pointer whitespace-nowrap animate-pulse"
                  title={`Right-Click anywhere on the desk (or press E / Shift) for ${p1Pen.powerdrive.name}: ${p1Pen.powerdrive.description}`}
                >
                  R-CLICK: {p1Pen.powerdrive.name.toUpperCase()}!
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Center Round & Arena Telemetry */}
        <div className="hidden flex-col items-center text-center md:flex">
          <div className="font-display text-sm font-extrabold tracking-tight text-[#FAF6EE]">
            {config.mode === '1P_AI'
              ? `Level ${cpuLevelSpec.level}/10 · Round ${hud.currentRound}`
              : `Round ${hud.currentRound} · First to ${hud.roundsToWin}`}
          </div>
          <div className="text-xs text-[#D6C7B2]">
            {config.mode === '1P_AI'
              ? `${cpuLevelSpec.name} · ${arena.name}`
              : `${arena.name} · ${config.pacing === 'TURN_BASED' ? 'Turn-Based' : 'Frenzy Mode'}`}
          </div>
        </div>

        {/* Right Controls + Player 2 Zone */}
        <div className="flex min-w-0 items-center gap-3">
          {canOfferBoost && (
            <button
              type="button"
              onClick={() => onRequestPowerBoost(hud.activeTurn)}
              title="Watch a short ad for a 1.38x Power Shot"
              className="hidden items-center gap-1.5 rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-3 py-1.5 text-xs font-bold text-[#FCD34D] transition-colors hover:bg-[#F59E0B]/25 whitespace-nowrap shrink-0 sm:inline-flex cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Power Shot (Ad)</span>
            </button>
          )}

          <div className="min-w-0 text-right">
            <div className="flex items-center justify-end gap-2">
              {hud.p2BouncyActive && (
                <span title="Bouncy Grip Active"><Activity className="h-3.5 w-3.5 text-[#34D399]" /></span>
              )}
              {hud.p2HeavyActive && (
                <span title="Heavy Mass Active"><Shield className="h-3.5 w-3.5 text-[#CBD5E1]" /></span>
              )}
              {hud.p2PowerBoost && (
                <span title="Power Shot Ready"><Zap className="h-3.5 w-3.5 text-[#F59E0B]" /></span>
              )}
              {config.pacing === 'TURN_BASED' && hud.activeTurn === 2 && !hud.isSettling && (
                <span className="text-[11px] font-bold tracking-wide text-[#60A5FA] whitespace-nowrap">
                  {hud.aiThinking ? 'AIMING ·' : 'TURN ·'}
                </span>
              )}
              <span className="truncate text-sm font-bold text-[#FAF6EE]">
                {p2Label}
              </span>
            </div>
            <div className="flex items-center justify-end gap-2 text-xs text-[#D6C7B2]">
              <div className="flex items-center gap-1" aria-label={`Player 2 score ${hud.p2Score}`}>
                {Array.from({ length: hud.roundsToWin }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full border ${
                      idx < hud.p2Score
                        ? 'border-[#60A5FA] bg-[#2563EB]'
                        : 'border-[#FAF6EE]/30 bg-transparent'
                    }`}
                  />
                ))}
              </div>
              <span aria-hidden="true">·</span>
              <span className="truncate">{p2Pen.name}</span>
            </div>
            <div className="mt-1 flex items-center justify-end gap-2">
              {hud.p2SpecialCharge >= 100 && (
                config.mode === 'ONLINE' && onlineMyPlayer === 2 && onTriggerSpecial ? (
                  <button
                    type="button"
                    onClick={() => onTriggerSpecial(2)}
                    className="rounded-md bg-[#F59E0B] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1E1610] hover:bg-[#FBBF24] cursor-pointer whitespace-nowrap animate-pulse"
                    title={`Right-Click anywhere on the desk (or press E / Shift) for ${p2Pen.powerdrive.name}: ${p2Pen.powerdrive.description}`}
                  >
                    R-CLICK: {p2Pen.powerdrive.name.toUpperCase()}!
                  </button>
                ) : (
                  <span className="text-[10px] font-extrabold text-[#FCD34D] animate-pulse whitespace-nowrap">
                    {p2Pen.powerdrive.name.toUpperCase()} READY!
                  </span>
                )
              )}
              <div
                className="h-1.5 w-16 overflow-hidden rounded-full bg-[#FAF6EE]/15"
                title={`Powerdrive (${p2Pen.powerdrive.name}): ${Math.round(hud.p2SpecialCharge)}%`}
              >
                <div
                  className={`h-full transition-all duration-100 ${
                    hud.p2SpecialCharge >= 100 ? 'bg-[#FCD34D] animate-pulse' : 'bg-[#F59E0B]'
                  }`}
                  style={{ width: `${Math.min(100, Math.round(hud.p2SpecialCharge))}%` }}
                />
              </div>
              {config.pacing === 'SIMULTANEOUS' && (
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#FAF6EE]/15" title="Flick Stamina">
                  <div
                    className="h-full bg-[#2563EB] transition-all duration-75"
                    style={{ width: `${Math.round(hud.p2Stamina)}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] font-display text-sm font-extrabold text-white">
            {config.mode === '1P_AI' ? 'CPU' : 'P2'}
          </div>

          <div className="ml-1 flex items-center gap-1.5 border-l border-[#FAF6EE]/15 pl-2.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#FAF6EE]/15 bg-[#2B2018] text-[#FAF6EE] transition-colors hover:bg-[#3A2C21] cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-[#FB7185]" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              title="Pause"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#FAF6EE]/15 bg-[#2B2018] text-[#FAF6EE] transition-colors hover:bg-[#3A2C21] cursor-pointer"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Bottom Subtle Controls Hint */}
      <footer className="mx-auto flex items-center gap-3 rounded-lg bg-[#1E1610]/80 px-4 py-1.5 text-xs text-[#D6C7B2] backdrop-blur-sm">
        <span>
          {config.mode === '2P_LOCAL' && config.pacing === 'SIMULTANEOUS'
            ? 'Keyboard Frenzy: P1 WASD + Space (Shift: Powerdrive) · P2 Arrows + Enter (R-Shift: Powerdrive)'
            : 'Left-Drag to flick · Right-Click (or E) at cursor when charged for Powerdrive!'}
        </span>
        {(hud.p1NearEdge || hud.p2NearEdge) && (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-bold text-[#F59E0B]">DANGER: NEAR EDGE!</span>
          </>
        )}
      </footer>
    </div>
  );
}
