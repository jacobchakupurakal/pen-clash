import { SoundEngine } from '../audio/SoundEngine';
import { PlayerProfile } from '../types/game';

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

interface CrazyGamesSDKv3 {
  environment?: 'crazygames' | 'local' | 'disabled' | string;
  init: () => Promise<void>;
  game: {
    loadingStart: () => void;
    loadingStop: () => void;
    gameplayStart: () => void;
    gameplayStop: () => void;
    happytime: () => Promise<void> | void;
  };
  ad: {
    requestAd: (
      type: 'midgame' | 'rewarded',
      callbacks: CrazyGamesAdCallbacks
    ) => Promise<void> | void;
  };
  data: {
    getItem: (key: string) => string | null;
    setItem: (key: string, value: string) => void;
    removeItem: (key: string) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKv3;
    };
  }
}

const PROFILE_KEY = 'pen_clash_profile_v1';

const DEFAULT_PROFILE: PlayerProfile = {
  coins: 40,
  wins: 0,
  streak: 0,
  bestStreak: 0,
  cpuLevel: 1,
  maxCpuLevelUnlocked: 1,
  unlockedPenIds: ['classic_ballpoint'],
  selectedP1Pen: 'classic_ballpoint',
  selectedP2Pen: 'classic_ballpoint',
  audioMuted: false,
};

type AdStateListener = (active: { type: 'midgame' | 'rewarded'; active: boolean } | null) => void;
type PauseCallback = (paused: boolean) => void;

class CrazyGamesManager {
  private initialized = false;
  private sdkActive = false;
  private initPromise: Promise<void> | null = null;
  private isGameplayActive = false;
  private adListener: AdStateListener | null = null;
  private pauseCallback: PauseCallback | null = null;

  private get sdk(): CrazyGamesSDKv3 | undefined {
    return typeof window !== 'undefined' ? window.CrazyGames?.SDK : undefined;
  }

  private get activeSdk(): CrazyGamesSDKv3 | undefined {
    if (!this.initialized || !this.sdkActive) return undefined;
    return this.sdk;
  }

  public isSDKAvailable(): boolean {
    return Boolean(this.activeSdk);
  }

  public setAdListener(listener: AdStateListener | null): void {
    this.adListener = listener;
  }

  public setPauseCallback(cb: PauseCallback | null): void {
    this.pauseCallback = cb;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        if (this.sdk?.init) {
          await this.sdk.init();
          const env = this.sdk.environment;
          this.sdkActive = env !== 'disabled';
        } else {
          this.sdkActive = false;
        }
      } catch {
        this.sdkActive = false;
      } finally {
        this.initialized = true;
      }
    })();

    return this.initPromise;
  }

  public loadingStart(): void {
    try {
      this.activeSdk?.game?.loadingStart();
    } catch {
      // ignore in fallback
    }
  }

  public loadingStop(): void {
    try {
      this.activeSdk?.game?.loadingStop();
    } catch {
      // ignore
    }
  }

  public gameplayStart(): void {
    if (this.isGameplayActive) return;
    this.isGameplayActive = true;
    try {
      this.activeSdk?.game?.gameplayStart();
    } catch {
      // ignore
    }
  }

  public gameplayStop(): void {
    if (!this.isGameplayActive) return;
    this.isGameplayActive = false;
    try {
      this.activeSdk?.game?.gameplayStop();
    } catch {
      // ignore
    }
  }

  public happytime(): void {
    try {
      const res = this.activeSdk?.game?.happytime();
      if (res && typeof (res as Promise<void>).catch === 'function') {
        (res as Promise<void>).catch(() => undefined);
      }
    } catch {
      // ignore
    }
  }

  public requestMidgameAd(): Promise<void> {
    return this.requestAdInternal('midgame').then(() => undefined);
  }

  public requestRewardedAd(): Promise<boolean> {
    return this.requestAdInternal('rewarded');
  }

  private requestAdInternal(type: 'midgame' | 'rewarded'): Promise<boolean> {
    return new Promise((resolve) => {
      const wasGameplayActive = this.isGameplayActive;
      const beginAdSideEffects = () => {
        SoundEngine.setAdMuted(true);
        this.pauseCallback?.(true);
        if (wasGameplayActive) {
          this.gameplayStop();
        }
      };

      const endAdSideEffects = () => {
        SoundEngine.setAdMuted(false);
        this.pauseCallback?.(false);
        this.adListener?.(null);
      };

      const sdk = this.activeSdk;
      if (sdk?.ad?.requestAd) {
        let settled = false;
        try {
          const maybePromise = sdk.ad.requestAd(type, {
            adStarted: () => {
              beginAdSideEffects();
            },
            adFinished: () => {
              if (settled) return;
              settled = true;
              endAdSideEffects();
              resolve(true);
            },
            adError: () => {
              if (settled) return;
              settled = true;
              endAdSideEffects();
              resolve(false);
            },
          });
          if (maybePromise && typeof (maybePromise as Promise<void>).catch === 'function') {
            (maybePromise as Promise<void>).catch(() => {
              if (settled) return;
              settled = true;
              endAdSideEffects();
              resolve(false);
            });
          }
        } catch {
          endAdSideEffects();
          resolve(false);
        }
        return;
      }

      // Safe fallback when running on localhost or when SDK environment is "disabled"
      beginAdSideEffects();
      this.adListener?.({ type, active: true });
      const delayMs = type === 'rewarded' ? 900 : 350;
      window.setTimeout(() => {
        endAdSideEffects();
        resolve(true);
      }, delayMs);
    });
  }

  public getItem(key: string): string | null {
    try {
      const sdk = this.activeSdk;
      if (sdk?.data?.getItem) {
        const val = sdk.data.getItem(key);
        if (val !== null && val !== undefined) return val;
      }
    } catch {
      // fallback below
    }
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  public setItem(key: string, value: string): void {
    try {
      this.activeSdk?.data?.setItem(key, value);
    } catch {
      // ignore
    }
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // ignore
    }
  }

  public removeItem(key: string): void {
    try {
      this.activeSdk?.data?.removeItem(key);
    } catch {
      // ignore
    }
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }

  public loadProfile(): PlayerProfile {
    const raw = this.getItem(PROFILE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    try {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      return {
        coins: typeof parsed.coins === 'number' ? parsed.coins : DEFAULT_PROFILE.coins,
        wins: typeof parsed.wins === 'number' ? parsed.wins : DEFAULT_PROFILE.wins,
        streak: typeof parsed.streak === 'number' ? parsed.streak : DEFAULT_PROFILE.streak,
        bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : DEFAULT_PROFILE.bestStreak,
        cpuLevel: typeof parsed.cpuLevel === 'number' ? Math.max(1, Math.min(10, parsed.cpuLevel)) : 1,
        maxCpuLevelUnlocked:
          typeof parsed.maxCpuLevelUnlocked === 'number'
            ? Math.max(1, Math.min(10, parsed.maxCpuLevelUnlocked))
            : 1,
        unlockedPenIds: Array.isArray(parsed.unlockedPenIds) && parsed.unlockedPenIds.length > 0
          ? Array.from(new Set(['classic_ballpoint', ...parsed.unlockedPenIds]))
          : [...DEFAULT_PROFILE.unlockedPenIds],
        selectedP1Pen: typeof parsed.selectedP1Pen === 'string' ? parsed.selectedP1Pen : DEFAULT_PROFILE.selectedP1Pen,
        selectedP2Pen: typeof parsed.selectedP2Pen === 'string' ? parsed.selectedP2Pen : DEFAULT_PROFILE.selectedP2Pen,
        audioMuted: Boolean(parsed.audioMuted),
      };
    } catch {
      return { ...DEFAULT_PROFILE };
    }
  }

  public saveProfile(profile: PlayerProfile): void {
    this.setItem(PROFILE_KEY, JSON.stringify(profile));
  }
}

export const CGManager = new CrazyGamesManager();
