import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundEngine } from './audio/SoundEngine';
import { GameCanvas, GameCanvasHandle } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import {
  IntroOverlay,
  ModeSelectOverlay,
  OnlineRoomOverlay,
} from './components/IntroScreens';
import {
  AdPreviewOverlay,
  GameOverModal,
  HowToPlayModal,
  PauseModal,
  RoundSummaryModal,
} from './components/Overlays';
import { PenShopModal } from './components/PenShopModal';
import { TitleScreen } from './components/TitleScreen';
import { getCpuLevel } from './data/catalog';
import { CGManager } from './sdk/CGManager';
import { OnlineClient } from './sdk/OnlineClient';
import {
  ArenaId,
  GameState,
  HudSnapshot,
  MatchConfig,
  OnlineRoomInfo,
  PacingMode,
  PlayerId,
  PlayerProfile,
} from './types/game';

const INITIAL_CONFIG: MatchConfig = {
  mode: '1P_AI',
  pacing: 'SIMULTANEOUS',
  aiDifficulty: 'MEDIUM',
  arenaId: 'study',
  roundsToWin: 2,
};

const INITIAL_HUD: HudSnapshot = {
  p1Score: 0,
  p2Score: 0,
  currentRound: 1,
  roundsToWin: 2,
  activeTurn: 1,
  turnNumber: 1,
  isSettling: false,
  aiThinking: false,
  p1Stamina: 100,
  p2Stamina: 100,
  p1SpecialCharge: 0,
  p2SpecialCharge: 0,
  p1PowerBoost: false,
  p2PowerBoost: false,
  p1HeavyActive: false,
  p2HeavyActive: false,
  p1BouncyActive: false,
  p2BouncyActive: false,
  p1NearEdge: false,
  p2NearEdge: false,
  lastRoundWinner: null,
  lastKnockoutReason: '',
  reviveUsedThisMatch: false,
};

export default function App() {
  const canvasHandleRef = useRef<GameCanvasHandle | null>(null);

  const [gameState, setGameState] = useState<GameState>('INTRO');
  const [config, setConfig] = useState<MatchConfig>(INITIAL_CONFIG);
  const [profile, setProfile] = useState<PlayerProfile>(() => CGManager.loadProfile());
  const [sessionUnlockedPens, setSessionUnlockedPens] = useState<string[]>([]);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  const [matchWinner, setMatchWinner] = useState<PlayerId>(1);
  const [lastCoinsEarned, setLastCoinsEarned] = useState<number>(0);
  const [pendingMatchOver, setPendingMatchOver] = useState<boolean>(false);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [showPenShop, setShowPenShop] = useState<boolean>(false);
  const [adOverlay, setAdOverlay] = useState<{
    type: 'midgame' | 'rewarded';
    active: boolean;
  } | null>(null);

  // Online multiplayer state
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomInfo | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const configRef = useRef(config);
  configRef.current = config;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const onlineRoomRef = useRef(onlineRoom);
  onlineRoomRef.current = onlineRoom;

  const updateProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      CGManager.saveProfile(next);
      return next;
    });
  }, []);

  const finalizeMatchVictory = useCallback(
    (winner: PlayerId, myPlayer: PlayerId = 1) => {
      const iWon = winner === myPlayer;
      const isCpu = configRef.current.mode === '1P_AI';
      const currentLevel = profileRef.current.cpuLevel;
      const levelSpec = getCpuLevel(currentLevel);
      const myRounds = myPlayer === 1 ? hudRef.current.p1Score : hudRef.current.p2Score;
      const earned = isCpu
        ? iWon
          ? levelSpec.coinReward
          : 20 + myRounds * 12
        : iWon
        ? 40
        : 20 + myRounds * 10;
      setLastCoinsEarned(earned);

      updateProfile((prev) => {
        const nextStreak = iWon ? prev.streak + 1 : 0;
        const nextBest = Math.max(prev.bestStreak, nextStreak);
        const nextMaxCpu =
          isCpu && iWon
            ? Math.max(prev.maxCpuLevelUnlocked, Math.min(10, prev.cpuLevel + 1))
            : prev.maxCpuLevelUnlocked;
        return {
          ...prev,
          coins: prev.coins + earned,
          wins: iWon ? prev.wins + 1 : prev.wins,
          streak: nextStreak,
          bestStreak: nextBest,
          maxCpuLevelUnlocked: nextMaxCpu,
        };
      });
      setShowPenShop(false);
      setGameState('GAME_OVER');
    },
    [updateProfile]
  );

  // Boot CrazyGames SDK v3 & global scroll-lock
  useEffect(() => {
    let active = true;

    CGManager.setAdListener((info) => {
      if (active) setAdOverlay(info);
    });

    CGManager.setPauseCallback((paused) => {
      if (!active) return;
      if (paused && gameStateRef.current === 'PLAYING' && configRef.current.mode !== 'ONLINE') {
        setGameState('PAUSED');
      }
    });

    void (async () => {
      await CGManager.init();
      if (!active) return;
      CGManager.loadingStart();
      const loaded = CGManager.loadProfile();
      setProfile(loaded);
      SoundEngine.setMuted(loaded.audioMuted);
      CGManager.loadingStop();
    })();

    const preventScrollWheel = (e: WheelEvent) => {
      e.preventDefault();
    };
    const preventScrollKeys = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(
          e.code
        ) ||
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)
      ) {
        e.preventDefault();
      }
      if (e.code === 'Escape') {
        if (gameStateRef.current === 'PLAYING' && configRef.current.mode !== 'ONLINE') {
          CGManager.gameplayStop();
          setGameState('PAUSED');
        } else if (gameStateRef.current === 'PAUSED') {
          CGManager.gameplayStart();
          setGameState('PLAYING');
        }
      }
    };

    window.addEventListener('wheel', preventScrollWheel, { passive: false });
    window.addEventListener('keydown', preventScrollKeys, { passive: false });

    return () => {
      active = false;
      CGManager.setAdListener(null);
      CGManager.setPauseCallback(null);
      window.removeEventListener('wheel', preventScrollWheel);
      window.removeEventListener('keydown', preventScrollKeys);
    };
  }, []);

  // Wire WebSocket OnlineClient callbacks
  useEffect(() => {
    OnlineClient.setCallbacks({
      onConnectionChange: (connected) => {
        setWsConnected(connected);
      },
      onRoomInfo: (info) => {
        setOnlineRoom(info);
        if (!info) return;
        setOnlineError(null);
        setConfig((prev) => ({
          ...prev,
          mode: 'ONLINE',
          arenaId: info.arenaId,
          pacing: info.pacing,
          roundsToWin: info.roundsToWin,
        }));
        setProfile((prev) => ({
          ...prev,
          selectedP1Pen: info.p1PenId,
          selectedP2Pen: info.p2PenId,
        }));

        if (info.phase === 'WAITING' && gameStateRef.current !== 'ONLINE_LOBBY') {
          CGManager.gameplayStop();
          setGameState('ONLINE_LOBBY');
        } else if (info.phase === 'PLAYING' && gameStateRef.current !== 'PLAYING') {
          setPendingMatchOver(false);
          setGameState('PLAYING');
          CGManager.gameplayStart();
        }
      },
      onStateSync: (sync, events) => {
        canvasHandleRef.current?.applyOnlineSync(sync, events);

        if (sync.phase === 'ROUND_SUMMARY' && gameStateRef.current === 'PLAYING') {
          CGManager.gameplayStop();
          const winner = sync.lastRoundWinner ?? 1;
          setMatchWinner(winner);
          setPendingMatchOver(false);
          SoundEngine.playRoundWin(false);
          setGameState('ROUND_SUMMARY');
        } else if (sync.phase === 'GAME_OVER' && gameStateRef.current === 'PLAYING') {
          CGManager.gameplayStop();
          const winner = sync.lastRoundWinner ?? 1;
          setMatchWinner(winner);
          setPendingMatchOver(true);
          SoundEngine.playRoundWin(true);
          const myId = onlineRoomRef.current?.myPlayer ?? 1;
          if (winner === myId) CGManager.happytime();
          finalizeMatchVictory(winner, myId);
        }
      },
      onError: (message) => {
        setOnlineError(message);
      },
    });
  }, [finalizeMatchVictory]);

  const handleBonusCoins = useCallback(
    (amount: number) => {
      updateProfile((prev) => ({
        ...prev,
        coins: prev.coins + amount,
      }));
    },
    [updateProfile]
  );

  const handleToggleMute = useCallback(() => {
    SoundEngine.unlock();
    updateProfile((prev) => {
      const nextMuted = !prev.audioMuted;
      SoundEngine.setMuted(nextMuted);
      if (!nextMuted) SoundEngine.playClick();
      return { ...prev, audioMuted: nextMuted };
    });
  }, [updateProfile]);

  const handleSelectPen = useCallback(
    (player: 1 | 2, penId: string) => {
      SoundEngine.unlock();
      SoundEngine.playClick();
      updateProfile((prev) => ({
        ...prev,
        selectedP1Pen: player === 1 ? penId : prev.selectedP1Pen,
        selectedP2Pen: player === 2 ? penId : prev.selectedP2Pen,
      }));
    },
    [updateProfile]
  );

  const handleUnlockPenWithCoins = useCallback(
    (penId: string, cost: number) => {
      SoundEngine.unlock();
      updateProfile((prev) => {
        if (prev.coins < cost || prev.unlockedPenIds.includes(penId)) return prev;
        SoundEngine.playUnlock();
        return {
          ...prev,
          coins: prev.coins - cost,
          unlockedPenIds: [...prev.unlockedPenIds, penId],
          selectedP1Pen: penId,
        };
      });
    },
    [updateProfile]
  );

  const handleTrialPenWithAd = useCallback(
    async (penId: string) => {
      SoundEngine.unlock();
      const rewarded = await CGManager.requestRewardedAd();
      if (!rewarded) return;
      SoundEngine.playUnlock();
      setSessionUnlockedPens((prev) =>
        prev.includes(penId) ? prev : [...prev, penId]
      );
      updateProfile((prev) => ({
        ...prev,
        selectedP1Pen: penId,
      }));
    },
    [updateProfile]
  );

  const handleStartMatch = useCallback(() => {
    SoundEngine.unlock();
    SoundEngine.playClick();
    setPendingMatchOver(false);
    setLastCoinsEarned(0);
    canvasHandleRef.current?.resetMatch();
    setGameState('PLAYING');
    CGManager.gameplayStart();
  }, []);

  const handlePause = useCallback(() => {
    SoundEngine.playClick();
    CGManager.gameplayStop();
    setGameState('PAUSED');
  }, []);

  const handleResume = useCallback(() => {
    SoundEngine.playClick();
    setGameState('PLAYING');
    CGManager.gameplayStart();
  }, []);

  const handleExitToLobby = useCallback(() => {
    SoundEngine.playClick();
    CGManager.gameplayStop();
    setShowPenShop(false);
    if (config.mode === 'ONLINE') {
      OnlineClient.leaveRoom();
      setGameState('MODE_SELECT');
      return;
    }
    if (config.mode === '1P_AI') {
      setGameState('MODE_SELECT');
      return;
    }
    setGameState('TITLE_MENU');
  }, [config.mode]);

  const handleRoundEnd = useCallback(
    (winner: PlayerId, _reason: string, isMatchOver: boolean) => {
      CGManager.gameplayStop();
      setMatchWinner(winner);
      setPendingMatchOver(isMatchOver);
      setGameState('ROUND_SUMMARY');
    },
    []
  );

  const handleNextRound = useCallback(async () => {
    SoundEngine.playClick();
    if (config.mode === 'ONLINE') {
      OnlineClient.requestNextRound();
      return;
    }

    if (pendingMatchOver) {
      await CGManager.requestMidgameAd();
      finalizeMatchVictory(matchWinner, 1);
      return;
    }

    canvasHandleRef.current?.startNextRound();
    setGameState('PLAYING');
    CGManager.gameplayStart();
  }, [config.mode, finalizeMatchVictory, matchWinner, pendingMatchOver]);

  const handleReviveSecondWind = useCallback(async () => {
    SoundEngine.playClick();
    const ok = await CGManager.requestRewardedAd();
    if (!ok) return;
    setPendingMatchOver(false);
    canvasHandleRef.current?.reviveCurrentLoser();
    setGameState('PLAYING');
    CGManager.gameplayStart();
  }, []);

  const handleRequestPowerBoost = useCallback(async (player: PlayerId) => {
    SoundEngine.playClick();
    CGManager.gameplayStop();
    const ok = await CGManager.requestRewardedAd();
    if (ok) {
      canvasHandleRef.current?.grantPowerBoost(player);
    }
    setGameState('PLAYING');
    CGManager.gameplayStart();
  }, []);

  const launchCpuLevel = useCallback(
    (levelNum: number) => {
      const clamped = Math.max(1, Math.min(10, levelNum));
      const levelSpec = getCpuLevel(clamped);
      const nextConfig: MatchConfig = {
        mode: '1P_AI',
        pacing: 'SIMULTANEOUS',
        arenaId: levelSpec.arenaId,
        aiDifficulty: levelSpec.aiDifficulty,
        roundsToWin: levelSpec.roundsToWin,
        cpuLevel: clamped,
      };
      setConfig(nextConfig);
      updateProfile((prev) => ({
        ...prev,
        cpuLevel: clamped,
        selectedP2Pen: levelSpec.cpuPenId,
      }));
      setShowPenShop(false);
      setPendingMatchOver(false);
      setLastCoinsEarned(0);
      canvasHandleRef.current?.resetMatch(nextConfig, levelSpec.cpuPenId);
      setGameState('PLAYING');
      CGManager.gameplayStart();
    },
    [updateProfile]
  );

  const handlePlayAgain = useCallback(async () => {
    SoundEngine.playClick();
    if (config.mode === 'ONLINE') {
      OnlineClient.requestNextRound();
      return;
    }
    await CGManager.requestMidgameAd();
    if (config.mode === '1P_AI') {
      const nextLvl =
        matchWinner === 1 && profileRef.current.cpuLevel < 10
          ? profileRef.current.cpuLevel + 1
          : profileRef.current.cpuLevel;
      launchCpuLevel(nextLvl);
      return;
    }
    setPendingMatchOver(false);
    setLastCoinsEarned(0);
    canvasHandleRef.current?.resetMatch();
    setGameState('PLAYING');
    CGManager.gameplayStart();
  }, [config.mode, launchCpuLevel, matchWinner]);

  // Navigation handlers for Intro -> Mode Select -> Straight into CPU Frenzy / Online / 2P Lobby
  const handleSelectCPU = useCallback(() => {
    SoundEngine.unlock();
    SoundEngine.playClick();
    launchCpuLevel(profileRef.current.cpuLevel);
  }, [launchCpuLevel]);

  const handleSelectLocal2P = useCallback(() => {
    SoundEngine.unlock();
    SoundEngine.playClick();
    setConfig((prev) => ({
      ...prev,
      mode: '2P_LOCAL',
      pacing: 'SIMULTANEOUS',
    }));
    setGameState('TITLE_MENU');
  }, []);

  const handleSelectOnline = useCallback(() => {
    SoundEngine.unlock();
    SoundEngine.playClick();
    setOnlineError(null);
    setConfig((prev) => ({
      ...prev,
      mode: 'ONLINE',
      pacing: 'SIMULTANEOUS',
    }));
    setGameState('ONLINE_LOBBY');
    void OnlineClient.connect();
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#1E1610]">
      <GameCanvas
        ref={canvasHandleRef}
        gameState={gameState}
        config={config}
        profile={profile}
        sessionUnlockedPens={sessionUnlockedPens}
        onlineMyPlayer={onlineRoom?.myPlayer ?? 1}
        onHudUpdate={setHud}
        onRoundEnd={handleRoundEnd}
        onBonusCoins={handleBonusCoins}
      />

      {(gameState === 'PLAYING' ||
        gameState === 'PAUSED' ||
        gameState === 'ROUND_SUMMARY' ||
        gameState === 'GAME_OVER') && (
        <GameHUD
          hud={hud}
          config={config}
          profile={profile}
          onlineMyPlayer={onlineRoom?.myPlayer ?? 1}
          muted={profile.audioMuted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onRequestPowerBoost={handleRequestPowerBoost}
          onTriggerSpecial={(player) => canvasHandleRef.current?.triggerSpecial(player)}
        />
      )}

      {gameState === 'INTRO' && (
        <IntroOverlay
          muted={profile.audioMuted}
          onPlay={() => {
            SoundEngine.unlock();
            SoundEngine.playClick();
            setGameState('MODE_SELECT');
          }}
          onToggleMute={handleToggleMute}
          onOpenHelp={() => {
            SoundEngine.unlock();
            SoundEngine.playClick();
            setShowHelp(true);
          }}
        />
      )}

      {gameState === 'MODE_SELECT' && (
        <ModeSelectOverlay
          muted={profile.audioMuted}
          cpuLevel={profile.cpuLevel}
          onSelectCPU={handleSelectCPU}
          onSelectOnline={handleSelectOnline}
          onSelectLocal2P={handleSelectLocal2P}
          onBack={() => {
            SoundEngine.playClick();
            setGameState('INTRO');
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {gameState === 'ONLINE_LOBBY' && (
        <OnlineRoomOverlay
          connected={wsConnected}
          roomInfo={onlineRoom}
          errorMsg={onlineError}
          profile={profile}
          sessionUnlockedPens={sessionUnlockedPens}
          onCreateRoom={() => {
            SoundEngine.playClick();
            setOnlineError(null);
            OnlineClient.createRoom(
              config.arenaId,
              'SIMULTANEOUS',
              config.roundsToWin,
              profile.selectedP1Pen
            );
          }}
          onJoinRoom={(code) => {
            SoundEngine.playClick();
            setOnlineError(null);
            OnlineClient.joinRoom(code, profile.selectedP1Pen);
          }}
          onUpdateConfig={(arenaId: ArenaId, pacing: PacingMode, roundsToWin: number) => {
            SoundEngine.playClick();
            OnlineClient.updateConfig(arenaId, pacing, roundsToWin);
          }}
          onSelectPen={(penId) => {
            SoundEngine.playClick();
            OnlineClient.selectPen(penId);
          }}
          onStartMatch={() => {
            SoundEngine.playClick();
            OnlineClient.startMatch();
          }}
          onLeaveRoom={() => {
            SoundEngine.playClick();
            OnlineClient.leaveRoom();
          }}
          onBack={() => {
            SoundEngine.playClick();
            OnlineClient.leaveRoom();
            setGameState('MODE_SELECT');
          }}
        />
      )}

      {gameState === 'TITLE_MENU' && (
        <TitleScreen
          config={config}
          profile={profile}
          sessionUnlockedPens={sessionUnlockedPens}
          muted={profile.audioMuted}
          onChangeConfig={(next) => {
            SoundEngine.unlock();
            SoundEngine.playClick();
            setConfig(next);
          }}
          onSelectPen={handleSelectPen}
          onUnlockPenWithCoins={handleUnlockPenWithCoins}
          onTrialPenWithAd={handleTrialPenWithAd}
          onStartMatch={handleStartMatch}
          onToggleMute={handleToggleMute}
          onOpenHelp={() => {
            SoundEngine.unlock();
            SoundEngine.playClick();
            setShowHelp(true);
          }}
          onBackToModes={() => {
            SoundEngine.playClick();
            setGameState('MODE_SELECT');
          }}
        />
      )}

      {gameState === 'PAUSED' && !adOverlay && (
        <PauseModal
          muted={profile.audioMuted}
          exitLabel={config.mode === '1P_AI' ? 'Back to Mode Select' : 'Back to Desk Lobby'}
          onToggleMute={handleToggleMute}
          onResume={handleResume}
          onRestart={handleStartMatch}
          onExitToLobby={handleExitToLobby}
        />
      )}

      {gameState === 'ROUND_SUMMARY' && !adOverlay && (
        <RoundSummaryModal
          hud={hud}
          config={config}
          isMatchOver={pendingMatchOver}
          onNextRound={handleNextRound}
          onReviveSecondWind={handleReviveSecondWind}
        />
      )}

      {gameState === 'GAME_OVER' && !adOverlay && !showPenShop && (
        <GameOverModal
          winner={matchWinner}
          hud={hud}
          config={config}
          profile={profile}
          coinsEarned={lastCoinsEarned}
          onPlayAgain={handlePlayAgain}
          onChangeDesk={handleExitToLobby}
          onOpenShop={() => {
            SoundEngine.playClick();
            setShowPenShop(true);
          }}
          onSelectCpuLevel={(lvl) => {
            SoundEngine.playClick();
            launchCpuLevel(lvl);
          }}
        />
      )}

      {showPenShop && !adOverlay && (
        <PenShopModal
          profile={profile}
          sessionUnlockedPens={sessionUnlockedPens}
          onSelectPen={(penId) => handleSelectPen(1, penId)}
          onUnlockPenWithCoins={handleUnlockPenWithCoins}
          onTrialPenWithAd={handleTrialPenWithAd}
          onClose={() => {
            SoundEngine.playClick();
            setShowPenShop(false);
          }}
        />
      )}

      {showHelp && (
        <HowToPlayModal
          onClose={() => {
            SoundEngine.playClick();
            setShowHelp(false);
          }}
        />
      )}

      {adOverlay?.active && <AdPreviewOverlay type={adOverlay.type} />}
    </main>
  );
}
