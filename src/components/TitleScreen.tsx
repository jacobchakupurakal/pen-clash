import {
  Activity,
  ArrowLeft,
  Bot,
  Check,
  Coins,
  Gauge,
  HelpCircle,
  Keyboard,
  Lock,
  Play,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Weight,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { ARENA_CATALOG, PEN_CATALOG, PLAYER_COLORS } from '../data/catalog';
import {
  AIDifficulty,
  ArenaId,
  GameMode,
  MatchConfig,
  PacingMode,
  PlayerProfile,
} from '../types/game';
import { DeskPreview } from './DeskPreview';
import { PenIllustration } from './PenIllustration';

interface TitleScreenProps {
  config: MatchConfig;
  profile: PlayerProfile;
  sessionUnlockedPens: string[];
  muted: boolean;
  onChangeConfig: (next: MatchConfig) => void;
  onSelectPen: (player: 1 | 2, penId: string) => void;
  onUnlockPenWithCoins: (penId: string, cost: number) => void;
  onTrialPenWithAd: (penId: string) => void;
  onStartMatch: () => void;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onBackToModes: () => void;
}

function StatMeter({
  icon,
  label,
  value,
  colorClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  colorClass: string;
}) {
  return (
    <div className="flex items-center gap-1.5" title={`${label}: ${value}/5`} aria-label={`${label} ${value} out of 5`}>
      <span className="text-[#D6C7B2]">{icon}</span>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((pip) => (
          <span
            key={pip}
            className={`h-1.5 w-2.5 rounded-xs ${
              pip <= value ? colorClass : 'bg-[#FAF6EE]/15'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export function TitleScreen({
  config,
  profile,
  sessionUnlockedPens,
  muted,
  onChangeConfig,
  onSelectPen,
  onUnlockPenWithCoins,
  onTrialPenWithAd,
  onStartMatch,
  onToggleMute,
  onOpenHelp,
  onBackToModes,
}: TitleScreenProps) {
  const [activeLoadoutPlayer, setActiveLoadoutPlayer] = useState<1 | 2>(1);

  const selectedPenId =
    activeLoadoutPlayer === 1 ? profile.selectedP1Pen : profile.selectedP2Pen;
  const activeColor = PLAYER_COLORS[activeLoadoutPlayer];

  const isPenAvailable = (penId: string) =>
    profile.unlockedPenIds.includes(penId) || sessionUnlockedPens.includes(penId);

  const setMode = (mode: GameMode) => onChangeConfig({ ...config, mode });
  const setPacing = (pacing: PacingMode) => onChangeConfig({ ...config, pacing });
  const setDifficulty = (aiDifficulty: AIDifficulty) =>
    onChangeConfig({ ...config, aiDifficulty });
  const setArena = (arenaId: ArenaId) => onChangeConfig({ ...config, arenaId });
  const setRounds = (roundsToWin: number) =>
    onChangeConfig({ ...config, roundsToWin });

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1E1610]/70 p-3 backdrop-blur-[3px] sm:p-6">
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#FAF6EE]/15 bg-[#231A13]/95 shadow-2xl">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-[#FAF6EE]/10 px-5 py-3.5 sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToModes}
              aria-label="Back to mode select"
              title="Back to Server Home"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#FAF6EE]/15 bg-[#2E231A] text-[#FAF6EE] transition-colors hover:bg-[#3B2D22] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="flex items-baseline gap-3">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#FAF6EE] sm:text-3xl">
                Pen Clash!
              </h1>
              <span className="hidden text-xs font-medium text-[#D6C7B2] sm:inline">
                Desk Lobby
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-semibold text-[#D6C7B2]">
            <span className="flex items-center gap-1.5 font-mono-tabular text-[#FCD34D]">
              <Coins className="h-4 w-4" />
              {profile.coins} Coins
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden font-mono-tabular sm:inline">
              {profile.wins} Wins · Best Streak {profile.bestStreak}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenHelp}
              aria-label="How to play"
              title="How to play"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#FAF6EE]/15 bg-[#2E231A] text-[#FAF6EE] transition-colors hover:bg-[#3B2D22] cursor-pointer"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#FAF6EE]/15 bg-[#2E231A] text-[#FAF6EE] transition-colors hover:bg-[#3B2D22] cursor-pointer"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-[#FB7185]" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Main 2-Column Setup Body */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-5 lg:grid-cols-12 sm:p-7">
          {/* Left Column: Match Rules & 3 Selectable Desks with Desk Pics */}
          <div className="flex flex-col gap-5 lg:col-span-6">
            <section className="space-y-3">
              <h2 className="font-display text-base font-bold text-[#FAF6EE]">
                01. Match Rules
              </h2>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#1A130D] p-1.5">
                <button
                  type="button"
                  onClick={() => setMode('1P_AI')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    config.mode === '1P_AI'
                      ? 'bg-[#E11D48] text-white shadow-sm'
                      : 'text-[#D6C7B2] hover:text-[#FAF6EE]'
                  }`}
                >
                  <Bot className="h-4 w-4" />
                  <span>1P vs CPU</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('2P_LOCAL')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    config.mode === '2P_LOCAL'
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-[#D6C7B2] hover:text-[#FAF6EE]'
                  }`}
                >
                  <Users className="h-4 w-4" />
                  <span>2P Same-Device</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#1A130D] p-1.5">
                <button
                  type="button"
                  onClick={() => setPacing('SIMULTANEOUS')}
                  className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    config.pacing === 'SIMULTANEOUS'
                      ? 'bg-[#FAF6EE] text-[#1E1610]'
                      : 'text-[#D6C7B2] hover:text-[#FAF6EE]'
                  }`}
                >
                  Frenzy Mode (Real-Time)
                </button>
                <button
                  type="button"
                  onClick={() => setPacing('TURN_BASED')}
                  className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    config.pacing === 'TURN_BASED'
                      ? 'bg-[#FAF6EE] text-[#1E1610]'
                      : 'text-[#D6C7B2] hover:text-[#FAF6EE]'
                  }`}
                >
                  Turn-Based Duel
                </button>
              </div>

              {config.mode === '2P_LOCAL' && config.pacing === 'SIMULTANEOUS' && (
                <div className="flex items-center gap-2 rounded-xl border border-[#2563EB]/35 bg-[#192234] px-3 py-2 text-xs text-[#BFDBFE]">
                  <Keyboard className="h-4 w-4 shrink-0 text-[#60A5FA]" />
                  <span>
                    2P Frenzy uses Keyboard: <strong>P1: WASD + Space</strong> vs{' '}
                    <strong>P2: Arrows + Enter</strong>
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {config.mode === '1P_AI' && (
                  <div className="flex items-center gap-1.5 rounded-lg bg-[#1A130D] p-1">
                    {(['EASY', 'MEDIUM', 'HARD'] as AIDifficulty[]).map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setDifficulty(diff)}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          config.aiDifficulty === diff
                            ? 'bg-[#F59E0B] text-[#1E1610]'
                            : 'text-[#D6C7B2] hover:text-[#FAF6EE]'
                        }`}
                      >
                        {diff === 'EASY' ? 'Chill' : diff === 'MEDIUM' ? 'Varsity' : 'Champ'}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5 rounded-lg bg-[#1A130D] p-1">
                  {[2, 3].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRounds(r)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        config.roundsToWin === r
                          ? 'bg-[#3B2D22] text-[#FAF6EE]'
                          : 'text-[#D6C7B2] hover:text-[#FAF6EE]'
                      }`}
                    >
                      Best of {r * 2 - 1}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* 3 Selectable Desks with Desk Pic Thumbnails */}
            <section className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-[#FAF6EE]">
                02. Choose Classroom Desk
              </h2>
              <div className="space-y-2">
                {ARENA_CATALOG.map((arena) => {
                  const selected = config.arenaId === arena.id;
                  return (
                    <button
                      key={arena.id}
                      type="button"
                      onClick={() => setArena(arena.id)}
                      className={`flex w-full items-center gap-3.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#F59E0B] bg-[#332519]'
                          : 'border-[#FAF6EE]/10 bg-[#1B140E] hover:border-[#FAF6EE]/25'
                      }`}
                    >
                      <DeskPreview
                        arena={arena}
                        className="h-14 w-24 shrink-0 rounded-lg border border-[#FAF6EE]/10"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-display text-sm font-bold text-[#FAF6EE]">
                            {arena.name}
                          </span>
                          <span className="shrink-0 text-xs font-semibold text-[#F59E0B]">
                            {selected ? 'Selected' : 'Select'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#D6C7B2]">{arena.subtitle}</p>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-[#A89680]">
                          {arena.hazardSummary}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Pen Arsenal with Visual Pen Pictures & Icon Stats */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-6">
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#FAF6EE]">
                  03. Pen Loadout
                </h2>
                <div className="flex items-center gap-1 rounded-lg bg-[#1A130D] p-1">
                  <button
                    type="button"
                    onClick={() => setActiveLoadoutPlayer(1)}
                    className={`rounded-md px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                      activeLoadoutPlayer === 1
                        ? 'bg-[#E11D48] text-white'
                        : 'text-[#D6C7B2] hover:text-[#FAF6EE]'
                    }`}
                  >
                    P1 Pen
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveLoadoutPlayer(2)}
                    className={`rounded-md px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                      activeLoadoutPlayer === 2
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#D6C7B2] hover:text-[#FAF6EE]'
                    }`}
                  >
                    {config.mode === '1P_AI' ? 'CPU Pen' : 'P2 Pen'}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {PEN_CATALOG.map((pen) => {
                  const unlocked = isPenAvailable(pen.id);
                  const isTrial =
                    !profile.unlockedPenIds.includes(pen.id) &&
                    sessionUnlockedPens.includes(pen.id);
                  const isSelected = selectedPenId === pen.id;
                  const canAfford = profile.coins >= pen.unlockCost;

                  return (
                    <div
                      key={pen.id}
                      className={`rounded-xl border p-2.5 transition-colors ${
                        isSelected
                          ? 'border-[#FAF6EE]/60 bg-[#332519]'
                          : 'border-[#FAF6EE]/10 bg-[#1B140E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div className="flex h-12 w-32 shrink-0 items-center justify-center rounded-lg bg-[#2A1F17] px-1.5">
                            <PenIllustration
                              spec={pen}
                              primaryColor={activeColor.primary}
                              secondaryColor={activeColor.secondary}
                              className="h-9 w-28"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-display text-sm font-bold text-[#FAF6EE]">
                                {pen.name}
                              </span>
                              {isTrial && (
                                <span className="text-[11px] font-bold text-[#F59E0B] whitespace-nowrap">
                                  · Trial
                                </span>
                              )}
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                              <StatMeter
                                icon={<Weight className="h-3.5 w-3.5 text-[#FCD34D]" />}
                                label="Mass"
                                value={pen.statPower}
                                colorClass="bg-[#F59E0B]"
                              />
                              <StatMeter
                                icon={<Gauge className="h-3.5 w-3.5 text-[#38BDF8]" />}
                                label="Speed"
                                value={pen.statSpeed}
                                colorClass="bg-[#38BDF8]"
                              />
                              <StatMeter
                                icon={<Activity className="h-3.5 w-3.5 text-[#34D399]" />}
                                label="Bounce"
                                value={pen.statBounce}
                                colorClass="bg-[#10B981]"
                              />
                            </div>
                            <div className="mt-1 flex items-center gap-1 text-[11px] text-[#FCD34D]">
                              <Zap className="h-3 w-3 shrink-0 text-[#F59E0B]" />
                              <span className="font-bold whitespace-nowrap">
                                {pen.powerdrive.name}
                              </span>
                              <span className="truncate text-[#A89680]">
                                — {pen.powerdrive.description}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          {unlocked ? (
                            <button
                              type="button"
                              onClick={() => onSelectPen(activeLoadoutPlayer, pen.id)}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                                isSelected
                                  ? 'bg-[#10B981] text-[#052E16]'
                                  : 'bg-[#3B2D22] text-[#FAF6EE] hover:bg-[#4D3B2D]'
                              }`}
                            >
                              {isSelected && <Check className="h-3.5 w-3.5" />}
                              <span>{isSelected ? 'Equipped' : 'Equip'}</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => onUnlockPenWithCoins(pen.id, pen.unlockCost)}
                                title={canAfford ? `Unlock for ${pen.unlockCost} Coins` : `Need ${pen.unlockCost} Coins`}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                                  canAfford
                                    ? 'bg-[#F59E0B] text-[#1E1610] hover:bg-[#FBBF24] cursor-pointer'
                                    : 'bg-[#2A2017] text-[#7D6D5B] cursor-not-allowed'
                                }`}
                              >
                                <Lock className="h-3 w-3" />
                                <span>{pen.unlockCost}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onTrialPenWithAd(pen.id)}
                                title="Test this pen free for this session"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1.5 text-xs font-bold text-[#FCD34D] transition-colors hover:bg-[#F59E0B]/20 whitespace-nowrap cursor-pointer"
                              >
                                <Sparkles className="h-3 w-3" />
                                <span>Try (Ad)</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <button
              type="button"
              onClick={onStartMatch}
              className="mt-1 flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#E11D48] px-6 py-4 font-display text-lg font-extrabold text-white shadow-lg transition-transform hover:bg-[#F43F5E] active:scale-[0.99] cursor-pointer"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Start Desk Duel</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
