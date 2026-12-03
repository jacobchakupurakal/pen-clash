import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Globe,
  HelpCircle,
  Keyboard,
  Play,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import { ARENA_CATALOG, PEN_CATALOG } from '../data/catalog';
import {
  ArenaId,
  OnlineRoomInfo,
  PacingMode,
  PlayerProfile,
} from '../types/game';
import { DeskPreview } from './DeskPreview';
import { PenIllustration } from './PenIllustration';

interface IntroOverlayProps {
  muted: boolean;
  onPlay: () => void;
  onToggleMute: () => void;
  onOpenHelp: () => void;
}

export function IntroOverlay({
  muted,
  onPlay,
  onToggleMute,
  onOpenHelp,
}: IntroOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6">
      {/* Discreet top-right utility buttons */}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onOpenHelp}
          aria-label="How to play"
          title="How to play"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FAF6EE]/20 bg-[#1E1610]/85 text-[#FAF6EE] backdrop-blur-sm transition-colors hover:bg-[#2E231A] cursor-pointer"
        >
          <HelpCircle className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          title={muted ? 'Unmute audio' : 'Mute audio'}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FAF6EE]/20 bg-[#1E1610]/85 text-[#FAF6EE] backdrop-blur-sm transition-colors hover:bg-[#2E231A] cursor-pointer"
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-[#FB7185]" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Minimal Center Play CTA over live desk */}
      <div className="mx-auto flex flex-col items-center text-center">
        <div className="rounded-3xl border border-[#FAF6EE]/15 bg-[#1E1610]/75 px-8 py-7 shadow-2xl backdrop-blur-sm sm:px-12 sm:py-9">
          <h1 className="font-display text-5xl font-extrabold tracking-tight text-[#FAF6EE] drop-shadow sm:text-6xl">
            Pen Clash!
          </h1>
          <p className="mt-2 text-sm font-medium text-[#D6C7B2]">
            Physics Desk Duel · Flick, Spin &amp; Knock Out!
          </p>
          <button
            type="button"
            onClick={onPlay}
            className="mt-6 inline-flex items-center justify-center gap-3 rounded-2xl bg-[#E11D48] px-12 py-4 font-display text-2xl font-extrabold text-white shadow-xl transition-transform hover:scale-[1.03] hover:bg-[#F43F5E] active:scale-[0.98] cursor-pointer"
          >
            <Play className="h-6 w-6 fill-current" />
            <span>PLAY</span>
          </button>
        </div>
      </div>

      <div />
    </div>
  );
}

interface ModeSelectOverlayProps {
  muted: boolean;
  cpuLevel: number;
  onSelectCPU: () => void;
  onSelectOnline: () => void;
  onSelectLocal2P: () => void;
  onBack: () => void;
  onToggleMute: () => void;
}

export function ModeSelectOverlay({
  muted,
  cpuLevel,
  onSelectCPU,
  onSelectOnline,
  onSelectLocal2P,
  onBack,
  onToggleMute,
}: ModeSelectOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1E1610]/75 p-4 backdrop-blur-[3px]">
      <div className="w-full max-w-3xl rounded-2xl border border-[#FAF6EE]/15 bg-[#231A13]/95 p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-[#FAF6EE]/10 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to intro"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#FAF6EE]/15 bg-[#2E231A] text-[#FAF6EE] hover:bg-[#3B2D22] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#FAF6EE]">
                Choose How to Duel
              </h2>
              <p className="text-xs text-[#D6C7B2]">
                Jump straight into 10-Level CPU Frenzy, battle friends online, or share a keyboard
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#FAF6EE]/15 bg-[#2E231A] text-[#FAF6EE] hover:bg-[#3B2D22] cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-[#FB7185]" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {/* Play vs CPU - Straight to game */}
          <button
            type="button"
            onClick={onSelectCPU}
            className="group flex flex-col justify-between rounded-2xl border border-[#FAF6EE]/15 bg-[#1B140E] p-5 text-left transition-all hover:border-[#E11D48] hover:bg-[#2C1D19] cursor-pointer"
          >
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E11D48] text-white shadow-md">
                <Bot className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-extrabold text-[#FAF6EE]">
                Play vs CPU
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#D6C7B2]">
                10 Frenzy Mode levels. Jump straight onto the desk—unlock pens in the shop after each match!
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#FB7185] group-hover:translate-x-0.5 transition-transform">
              Play Level {cpuLevel}/10 →
            </span>
          </button>

          {/* Play Online with Friends */}
          <button
            type="button"
            onClick={onSelectOnline}
            className="group flex flex-col justify-between rounded-2xl border border-[#F59E0B]/35 bg-[#1B140E] p-5 text-left transition-all hover:border-[#F59E0B] hover:bg-[#2D2315] cursor-pointer"
          >
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F59E0B] text-[#1E1610] shadow-md">
                <Globe className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-extrabold text-[#FAF6EE]">
                Play Online
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#D6C7B2]">
                Create or join a Room Code to battle friends live in Frenzy Mode with mouse or touch!
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#FCD34D] group-hover:translate-x-0.5 transition-transform">
              Create / Join Room →
            </span>
          </button>

          {/* 2P Same-Device */}
          <button
            type="button"
            onClick={onSelectLocal2P}
            className="group flex flex-col justify-between rounded-2xl border border-[#FAF6EE]/15 bg-[#1B140E] p-5 text-left transition-all hover:border-[#2563EB] hover:bg-[#192234] cursor-pointer"
          >
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-md">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-extrabold text-[#FAF6EE]">
                2P Same-Device
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#D6C7B2]">
                Duel side-by-side on one keyboard (Frenzy) or share mouse &amp; touch (Turn-Based).
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#60A5FA] group-hover:translate-x-0.5 transition-transform">
              Open Desk Lobby →
            </span>
          </button>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-xs text-[#A89680]">
          <Keyboard className="h-3.5 w-3.5" />
          <span>Tip: Same-device Frenzy Mode uses P1 WASD + Space &amp; P2 Arrows + Enter.</span>
        </div>
      </div>
    </div>
  );
}

interface OnlineRoomOverlayProps {
  connected: boolean;
  roomInfo: OnlineRoomInfo | null;
  errorMsg: string | null;
  profile: PlayerProfile;
  sessionUnlockedPens: string[];
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onUpdateConfig: (arenaId: ArenaId, pacing: PacingMode, roundsToWin: number) => void;
  onSelectPen: (penId: string) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onBack: () => void;
}

export function OnlineRoomOverlay({
  connected,
  roomInfo,
  errorMsg,
  profile,
  sessionUnlockedPens,
  onCreateRoom,
  onJoinRoom,
  onUpdateConfig,
  onSelectPen,
  onStartMatch,
  onLeaveRoom,
  onBack,
}: OnlineRoomOverlayProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const isPenAvailable = (penId: string) =>
    profile.unlockedPenIds.includes(penId) || sessionUnlockedPens.includes(penId);

  const handleCopyCode = () => {
    if (!roomInfo?.roomCode) return;
    void navigator.clipboard?.writeText(roomInfo.roomCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1E1610]/75 p-4 backdrop-blur-[3px]">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#FAF6EE]/15 bg-[#231A13]/95 shadow-2xl">
        {/* Header */}
        <header className="flex items-center justify-between gap-3 border-b border-[#FAF6EE]/10 px-5 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={roomInfo ? onLeaveRoom : onBack}
              aria-label="Back"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#FAF6EE]/15 bg-[#2E231A] text-[#FAF6EE] hover:bg-[#3B2D22] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#FAF6EE]">
                Online Friends Arena
              </h2>
              <p className="text-xs text-[#D6C7B2]">
                Real-time WebSocket multiplayer · Play from separate devices
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-semibold">
            {connected ? (
              <span className="flex items-center gap-1.5 text-[#34D399]">
                <Wifi className="h-4 w-4" />
                <span>Server Live</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-[#FB7185]">
                <WifiOff className="h-4 w-4" />
                <span>Connecting...</span>
              </span>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-5 sm:p-7">
          {errorMsg && (
            <div className="mb-4 rounded-xl border border-[#FB7185]/40 bg-[#E11D48]/15 px-4 py-2.5 text-xs font-semibold text-[#FECDD3]">
              {errorMsg}
            </div>
          )}

          {!roomInfo ? (
            <div className="grid gap-5 sm:grid-cols-2">
              {/* Create Room */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#FAF6EE]/15 bg-[#1B140E] p-6">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-[#FAF6EE]">
                    Host a Friend Room
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#D6C7B2]">
                    Generate a private 5-letter room code, pick your favorite classroom
                    desk, and battle in Frenzy Mode.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCreateRoom}
                  className="mt-6 w-full rounded-xl bg-[#E11D48] px-5 py-3.5 font-display text-base font-extrabold text-white transition-colors hover:bg-[#F43F5E] cursor-pointer"
                >
                  Create Online Room
                </button>
              </div>

              {/* Join Room */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#FAF6EE]/15 bg-[#1B140E] p-6">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-[#FAF6EE]">
                    Join with Room Code
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#D6C7B2]">
                    Enter the 5-character code your friend shared to join their desk.
                  </p>
                  <input
                    type="text"
                    maxLength={5}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="E.G. A7K2P"
                    className="mt-4 w-full rounded-xl border border-[#FAF6EE]/20 bg-[#231A13] px-4 py-3 text-center font-mono-tabular text-xl font-bold tracking-widest text-[#FAF6EE] placeholder:text-[#7D6D5B] focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={joinCode.trim().length < 4}
                  onClick={() => onJoinRoom(joinCode.trim())}
                  className={`mt-4 w-full rounded-xl px-5 py-3.5 font-display text-base font-extrabold transition-colors ${
                    joinCode.trim().length >= 4
                      ? 'bg-[#2563EB] text-white hover:bg-[#3B82F6] cursor-pointer'
                      : 'bg-[#2A2017] text-[#7D6D5B] cursor-not-allowed'
                  }`}
                >
                  Join Room
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left: Room Status & Desk Settings */}
              <div className="space-y-5 lg:col-span-6">
                <div className="rounded-xl border border-[#F59E0B]/40 bg-[#1B140E] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold text-[#D6C7B2]">
                        Share Room Code
                      </span>
                      <div className="font-mono-tabular text-3xl font-extrabold tracking-widest text-[#FCD34D]">
                        {roomInfo.roomCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#FAF6EE]/15 bg-[#2E231A] px-3 py-2 text-xs font-bold text-[#FAF6EE] hover:bg-[#3B2D22] cursor-pointer"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-[#231A13] p-2.5">
                      <div className="font-bold text-[#FB7185]">
                        Player 1 (Host) {roomInfo.myPlayer === 1 ? '· You' : ''}
                      </div>
                      <div className="mt-0.5 text-[#D6C7B2]">
                        {roomInfo.hostConnected ? 'Connected' : 'Disconnected'}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#231A13] p-2.5">
                      <div className="font-bold text-[#60A5FA]">
                        Player 2 (Guest) {roomInfo.myPlayer === 2 ? '· You' : ''}
                      </div>
                      <div className="mt-0.5 text-[#D6C7B2]">
                        {roomInfo.guestConnected ? 'Joined & Ready' : 'Waiting for friend...'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Arena selector with Desk Pics */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#FAF6EE]">
                      Classroom Desk {roomInfo.myPlayer === 2 ? '(Host Picks)' : ''}
                    </span>
                    <div className="flex items-center gap-1 rounded-lg bg-[#1A130D] p-1">
                      {(['SIMULTANEOUS', 'TURN_BASED'] as PacingMode[]).map((p) => (
                        <button
                          key={p}
                          type="button"
                          disabled={roomInfo.myPlayer !== 1}
                          onClick={() =>
                            onUpdateConfig(roomInfo.arenaId, p, roomInfo.roundsToWin)
                          }
                          className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                            roomInfo.pacing === p
                              ? 'bg-[#FAF6EE] text-[#1E1610]'
                              : 'text-[#D6C7B2]'
                          } ${roomInfo.myPlayer === 1 ? 'cursor-pointer' : 'opacity-70'}`}
                        >
                          {p === 'SIMULTANEOUS' ? 'Frenzy' : 'Turn-Based'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {ARENA_CATALOG.map((arena) => {
                      const selected = roomInfo.arenaId === arena.id;
                      return (
                        <button
                          key={arena.id}
                          type="button"
                          disabled={roomInfo.myPlayer !== 1}
                          onClick={() =>
                            onUpdateConfig(arena.id, roomInfo.pacing, roomInfo.roundsToWin)
                          }
                          className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                            selected
                              ? 'border-[#F59E0B] bg-[#332519]'
                              : 'border-[#FAF6EE]/10 bg-[#1B140E]'
                          } ${roomInfo.myPlayer === 1 ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          <DeskPreview arena={arena} className="h-12 w-20 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="font-display text-sm font-bold text-[#FAF6EE]">
                              {arena.name}
                            </div>
                            <div className="text-xs text-[#A89680]">{arena.subtitle}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Choose Your Pen & Start */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-6">
                <div className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[#FAF6EE]">
                    Your Pen ({roomInfo.myPlayer === 1 ? 'P1 Crimson' : 'P2 Cobalt'})
                  </h3>
                  {PEN_CATALOG.map((pen) => {
                    const unlocked = isPenAvailable(pen.id);
                    const myPenId =
                      roomInfo.myPlayer === 1 ? roomInfo.p1PenId : roomInfo.p2PenId;
                    const selected = myPenId === pen.id;
                    return (
                      <button
                        key={pen.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onSelectPen(pen.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                          selected
                            ? 'border-[#10B981] bg-[#332519]'
                            : unlocked
                            ? 'border-[#FAF6EE]/10 bg-[#1B140E] hover:border-[#FAF6EE]/30 cursor-pointer'
                            : 'border-[#FAF6EE]/5 bg-[#16100B] opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-24 shrink-0 items-center justify-center rounded-lg bg-[#2A1F17] px-1">
                            <PenIllustration
                              spec={pen}
                              primaryColor={roomInfo.myPlayer === 1 ? '#E11D48' : '#2563EB'}
                              secondaryColor={roomInfo.myPlayer === 1 ? '#9F1239' : '#1E40AF'}
                              className="h-7 w-22"
                            />
                          </div>
                          <div>
                            <div className="font-display text-sm font-bold text-[#FAF6EE]">
                              {pen.name}
                            </div>
                            <div className="text-[11px] text-[#A89680]">
                              {unlocked ? 'Ready to equip' : `Unlock in Lobby (${pen.unlockCost} coins)`}
                            </div>
                          </div>
                        </div>
                        {selected && (
                          <span className="text-xs font-bold text-[#34D399]">Equipped</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {roomInfo.myPlayer === 1 ? (
                  <button
                    type="button"
                    disabled={!roomInfo.guestConnected}
                    onClick={onStartMatch}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 font-display text-lg font-extrabold transition-colors ${
                      roomInfo.guestConnected
                        ? 'bg-[#E11D48] text-white hover:bg-[#F43F5E] cursor-pointer'
                        : 'bg-[#2A2017] text-[#7D6D5B] cursor-not-allowed'
                    }`}
                  >
                    <Play className="h-5 w-5 fill-current" />
                    <span>
                      {roomInfo.guestConnected
                        ? 'Start Online Frenzy Duel'
                        : 'Waiting for Friend to Join...'}
                    </span>
                  </button>
                ) : (
                  <div className="rounded-xl border border-[#2563EB]/40 bg-[#1B140E] px-4 py-3.5 text-center text-sm font-bold text-[#60A5FA]">
                    Connected! Waiting for Host to start the duel...
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
