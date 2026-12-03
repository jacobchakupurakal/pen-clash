import {
  Award,
  Coins,
  Flame,
  Home,
  Play,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PEN_CATALOG } from '../data/catalog';
import { HudSnapshot, MatchConfig, PlayerId, PlayerProfile } from '../types/game';

interface PauseModalProps {
  muted: boolean;
  exitLabel?: string;
  onToggleMute: () => void;
  onResume: () => void;
  onRestart: () => void;
  onExitToLobby: () => void;
}

export function PauseModal({
  muted,
  exitLabel = 'Back to Desk Lobby',
  onToggleMute,
  onResume,
  onRestart,
  onExitToLobby,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#140E0A]/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#FAF6EE]/15 bg-[#231A13] p-6 shadow-2xl">
        <h2 className="font-display text-2xl font-extrabold text-[#FAF6EE]">
          Match Paused
        </h2>
        <p className="mt-1 text-sm text-[#D6C7B2]">
          Catch your breath before the next flick.
        </p>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E11D48] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#F43F5E] cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Resume Duel</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FAF6EE]/15 bg-[#2E231A] px-4 py-3 text-sm font-bold text-[#FAF6EE] transition-colors hover:bg-[#3B2D22] cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-[#FB7185]" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
            <span>{muted ? 'Unmute Audio' : 'Mute Audio'}</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FAF6EE]/15 bg-[#2E231A] px-4 py-3 text-sm font-bold text-[#FAF6EE] transition-colors hover:bg-[#3B2D22] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Restart Match</span>
          </button>

          <button
            type="button"
            onClick={onExitToLobby}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FAF6EE]/10 bg-transparent px-4 py-3 text-sm font-bold text-[#D6C7B2] transition-colors hover:bg-[#2E231A] hover:text-[#FAF6EE] cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>{exitLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface RoundSummaryModalProps {
  hud: HudSnapshot;
  config: MatchConfig;
  isMatchOver: boolean;
  onNextRound: () => void;
  onReviveSecondWind: () => void;
}

export function RoundSummaryModal({
  hud,
  config,
  isMatchOver,
  onNextRound,
  onReviveSecondWind,
}: RoundSummaryModalProps) {
  const winner = hud.lastRoundWinner ?? 1;
  const winnerName =
    winner === 1
      ? 'Player 1'
      : config.mode === '1P_AI'
      ? 'CPU'
      : 'Player 2';

  // Offer Second Wind Revive in solo/local modes only
  const canSecondWind =
    config.mode !== 'ONLINE' &&
    !hud.reviveUsedThisMatch &&
    (isMatchOver || hud.p1Score === hud.roundsToWin - 1 || hud.p2Score === hud.roundsToWin - 1);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#140E0A]/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#FAF6EE]/15 bg-[#231A13] p-6 text-center shadow-2xl">
        <div
          className={`mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl ${
            winner === 1 ? 'bg-[#E11D48]' : 'bg-[#2563EB]'
          } text-white`}
        >
          <Award className="h-6 w-6" />
        </div>

        <h2 className="mt-3 font-display text-2xl font-extrabold text-[#FAF6EE]">
          {winnerName} Takes Round {hud.currentRound}!
        </h2>
        <p className="mt-1 text-sm text-[#D6C7B2]">{hud.lastKnockoutReason}</p>

        <div className="mt-4 flex items-center justify-center gap-6 font-mono-tabular text-lg font-bold text-[#FAF6EE]">
          <span className="text-[#FB7185]">P1: {hud.p1Score}</span>
          <span className="text-[#7D6D5B]">—</span>
          <span className="text-[#60A5FA]">
            {config.mode === '1P_AI' ? 'CPU' : 'P2'}: {hud.p2Score}
          </span>
        </div>

        <div className="mt-6 space-y-2.5">
          {canSecondWind && (
            <button
              type="button"
              onClick={onReviveSecondWind}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#F59E0B]/60 bg-[#F59E0B]/15 px-4 py-3 text-sm font-bold text-[#FCD34D] transition-colors hover:bg-[#F59E0B]/25 cursor-pointer"
            >
              <ShieldAlert className="h-4 w-4" />
              <span>Second Wind Revive + Power Shot (Ad)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNextRound}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FAF6EE] px-4 py-3.5 font-display text-base font-extrabold text-[#1E1610] transition-colors hover:bg-white cursor-pointer"
          >
            <span>{isMatchOver ? 'See Final Results' : `Start Round ${hud.currentRound + 1}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  winner: PlayerId;
  hud: HudSnapshot;
  config: MatchConfig;
  profile: PlayerProfile;
  coinsEarned: number;
  onPlayAgain: () => void;
  onChangeDesk: () => void;
  onOpenShop?: () => void;
  onSelectCpuLevel?: (level: number) => void;
}

export function GameOverModal({
  winner,
  hud,
  config,
  profile,
  coinsEarned,
  onPlayAgain,
  onChangeDesk,
  onOpenShop,
  onSelectCpuLevel,
}: GameOverModalProps) {
  const isCpuMode = config.mode === '1P_AI';
  const cpuLevel = profile.cpuLevel;
  const maxUnlocked = profile.maxCpuLevelUnlocked;
  const cpuCompletedAll = isCpuMode && winner === 1 && cpuLevel >= 10;

  const winnerLabel = isCpuMode
    ? winner === 1
      ? cpuCompletedAll
        ? 'All 10 Levels Cleared!'
        : `Level ${cpuLevel} Complete!`
      : `Defeated on Level ${cpuLevel}`
    : winner === 1
    ? 'Player 1 Wins the Match!'
    : 'Player 2 Wins the Match!';

  const primaryCta = isCpuMode
    ? winner === 1 && cpuLevel < 10
      ? `Next Level (Level ${cpuLevel + 1})`
      : cpuCompletedAll
      ? 'Replay Level 10'
      : `Retry Level ${cpuLevel}`
    : 'Play Again';

  const lockedPens = PEN_CATALOG.filter((p) => !profile.unlockedPenIds.includes(p.id));
  const affordablePen = lockedPens.find((p) => profile.coins >= p.unlockCost) ?? null;
  const nextLockedPen = lockedPens[0] ?? null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#140E0A]/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#FAF6EE]/15 bg-[#231A13] p-6 text-center shadow-2xl">
        <div
          className={`mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl ${
            winner === 1 ? 'bg-[#E11D48]' : 'bg-[#2563EB]'
          } text-white shadow-lg`}
        >
          <Award className="h-7 w-7" />
        </div>

        <h2 className="mt-4 font-display text-2xl font-extrabold text-[#FAF6EE] sm:text-3xl">
          {winnerLabel}
        </h2>
        <p className="mt-1 text-sm text-[#D6C7B2]">
          Final Score: {hud.p1Score} – {hud.p2Score}
        </p>
        {isCpuMode && winner !== 1 && nextLockedPen && (
          <p className="mt-2 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-1.5 text-xs font-semibold text-[#FCD34D]">
            {affordablePen
              ? `Ready to upgrade! Buy ${affordablePen.name} (${affordablePen.unlockCost} Coins) in the Pen Shop!`
              : `Earn ${nextLockedPen.unlockCost - profile.coins} more coins to unlock ${nextLockedPen.name} in the Pen Shop!`}
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#1A130D] p-3.5">
          <div className="flex flex-col items-center">
            <span className="flex items-center gap-1.5 text-xs text-[#D6C7B2]">
              <Coins className="h-3.5 w-3.5 text-[#FCD34D]" />
              Coins Earned
            </span>
            <span className="mt-1 font-mono-tabular text-xl font-bold text-[#FCD34D]">
              +{coinsEarned}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="flex items-center gap-1.5 text-xs text-[#D6C7B2]">
              <Flame className="h-3.5 w-3.5 text-[#FB7185]" />
              Current Streak
            </span>
            <span className="mt-1 font-mono-tabular text-xl font-bold text-[#FAF6EE]">
              {profile.streak}
            </span>
          </div>
        </div>

        {isCpuMode && onSelectCpuLevel && (
          <div className="mt-4 rounded-xl bg-[#1A130D] p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-[#D6C7B2]">
              <span>CPU Levels</span>
              <span className="font-mono-tabular text-[#FCD34D]">
                {maxUnlocked}/10 Unlocked
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: 10 }, (_, idx) => idx + 1).map((lvl) => {
                const unlocked = lvl <= maxUnlocked;
                const current = lvl === cpuLevel;
                return (
                  <button
                    key={lvl}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectCpuLevel(lvl)}
                    className={`rounded-lg py-1.5 font-mono-tabular text-xs font-bold transition-colors ${
                      current
                        ? 'bg-[#E11D48] text-white'
                        : unlocked
                        ? 'bg-[#2E231A] text-[#FAF6EE] hover:bg-[#3B2D22] cursor-pointer'
                        : 'bg-[#140E0A] text-[#5C4E41] cursor-not-allowed'
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E11D48] px-5 py-3.5 font-display text-base font-extrabold text-white transition-colors hover:bg-[#F43F5E] cursor-pointer"
          >
            {isCpuMode && winner === 1 && cpuLevel < 10 ? (
              <Play className="h-4 w-4 fill-current" />
            ) : (
              <RotateCcw className="h-4 w-4" />
            )}
            <span>{primaryCta}</span>
          </button>

          {isCpuMode && onOpenShop && (
            <button
              type="button"
              onClick={onOpenShop}
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold transition-colors cursor-pointer ${
                affordablePen
                  ? 'bg-[#F59E0B] text-[#1E1610] hover:bg-[#FBBF24] shadow-md'
                  : 'border border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FCD34D] hover:bg-[#F59E0B]/25'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>
                {affordablePen
                  ? `Pen Shop · Unlock ${affordablePen.name}! (${profile.coins} Coins)`
                  : nextLockedPen
                  ? `Pen Shop · ${profile.coins}/${nextLockedPen.unlockCost} Coins`
                  : `Pen Shop · ${profile.coins} Coins`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onChangeDesk}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FAF6EE]/15 bg-[#2E231A] px-5 py-3 text-sm font-bold text-[#FAF6EE] transition-colors hover:bg-[#3B2D22] cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>{isCpuMode ? 'Mode Select' : 'Change Desk or Pen'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140E0A]/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-[#FAF6EE]/15 bg-[#231A13] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold text-[#FAF6EE]">
            How to Play Pen Clash!
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close instructions"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2E231A] text-[#FAF6EE] hover:bg-[#3B2D22] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm text-[#D6C7B2]">
          <p>
            <strong className="text-[#FAF6EE]">Goal:</strong> Knock your rival&apos;s pen
            completely off the oak classroom desk. Clip the ends of a rival&apos;s pen to
            send it spinning wildly!
          </p>
          <p>
            <strong className="text-[#FAF6EE]">Mouse &amp; Touch:</strong> Click or touch
            anywhere on the desk, pull backward like a slingshot to aim and set power,
            then release to flick.
          </p>
          <p>
            <strong className="text-[#FAF6EE]">Keyboard:</strong> Player 1 uses{' '}
            <span className="font-mono-tabular text-[#FAF6EE]">A / D</span> to aim and{' '}
            <span className="font-mono-tabular text-[#FAF6EE]">Space</span> (hold &amp;
            release) to flick. In 2P mode, Player 2 uses{' '}
            <span className="font-mono-tabular text-[#FAF6EE]">Arrows</span> and{' '}
            <span className="font-mono-tabular text-[#FAF6EE]">Enter</span>.
          </p>
          <p>
            <strong className="text-[#FAF6EE]">Right-Click Powerdrive:</strong> Clash pens 3
            times to charge your gold Powerdrive meter, then{' '}
            <span className="font-mono-tabular text-[#FCD34D]">Right-Click</span> anywhere on
            the desk (or press{' '}
            <span className="font-mono-tabular text-[#FCD34D]">E / Shift</span>) to fire your
            pen&apos;s unique ability — Fireball, Thunderstrike, Seismic Wave, Ricochet Orb, or
            Rail Beam!
          </p>
          <p>
            <strong className="text-[#FAF6EE]">Power-Ups &amp; Hazards:</strong> Flick
            through glowing desk tokens (Boost, Heavy Mass, Bouncy +10 Coins) to gain an
            edge, bounce off erasers and brass pivots, and watch out for sticky ink spills!
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-[#FAF6EE] px-4 py-3 font-display text-sm font-extrabold text-[#1E1610] hover:bg-white cursor-pointer"
        >
          Got It
        </button>
      </div>
    </div>
  );
}

export function AdPreviewOverlay({ type }: { type: 'midgame' | 'rewarded' }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="rounded-2xl border border-[#FAF6EE]/20 bg-[#1E1610] px-7 py-5 text-center shadow-2xl">
        <p className="font-display text-lg font-extrabold text-[#FAF6EE]">
          {type === 'rewarded' ? 'Rewarded Perk Break' : 'Match Break'}
        </p>
        <p className="mt-1 text-xs text-[#D6C7B2]">
          Audio muted &amp; gameplay paused while CrazyGames ad runs...
        </p>
      </div>
    </div>
  );
}
