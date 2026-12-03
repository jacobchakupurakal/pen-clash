import {
  ArenaId,
  OnlineNetEvent,
  OnlineRoomInfo,
  OnlineStateSync,
  PacingMode,
} from '../types/game';

export interface OnlineCallbacks {
  onConnectionChange?: (connected: boolean) => void;
  onRoomInfo?: (info: OnlineRoomInfo | null) => void;
  onStateSync?: (sync: OnlineStateSync, events: OnlineNetEvent[]) => void;
  onError?: (message: string) => void;
}

class OnlineMultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: OnlineCallbacks = {};
  private pendingQueue: unknown[] = [];

  public setCallbacks(cb: OnlineCallbacks): void {
    this.callbacks = cb;
  }

  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  public connect(): Promise<boolean> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(true);
    }

    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return new Promise((resolve) => {
        const check = () => {
          if (!this.ws || this.ws.readyState === WebSocket.CLOSED) resolve(false);
          else if (this.ws.readyState === WebSocket.OPEN) resolve(true);
          else setTimeout(check, 50);
        };
        check();
      });
    }

    return new Promise((resolve) => {
      if (typeof window === 'undefined') {
        resolve(false);
        return;
      }

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const customWsUrl = import.meta.env.VITE_WS_URL?.trim();
      const url = customWsUrl || `${proto}//${window.location.host}/ws`;

      let settled = false;
      try {
        const socket = new WebSocket(url);
        this.ws = socket;

        const timeout = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve(false);
          }
        }, 3500);

        socket.onopen = () => {
          window.clearTimeout(timeout);
          this.callbacks.onConnectionChange?.(true);
          while (this.pendingQueue.length > 0) {
            const payload = this.pendingQueue.shift();
            socket.send(JSON.stringify(payload));
          }
          if (!settled) {
            settled = true;
            resolve(true);
          }
        };

        socket.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as {
              type: string;
              info?: OnlineRoomInfo;
              sync?: OnlineStateSync;
              events?: OnlineNetEvent[];
              message?: string;
            };
            if (msg.type === 'room:info' && msg.info) {
              this.callbacks.onRoomInfo?.(msg.info);
            } else if (msg.type === 'state:sync' && msg.sync) {
              this.callbacks.onStateSync?.(msg.sync, msg.events ?? []);
            } else if (msg.type === 'room:error' && msg.message) {
              this.callbacks.onError?.(msg.message);
            } else if (msg.type === 'room:opponent_left' && msg.message) {
              this.callbacks.onError?.(msg.message);
            }
          } catch {
            // ignore malformed frames
          }
        };

        socket.onerror = () => {
          window.clearTimeout(timeout);
          this.callbacks.onConnectionChange?.(false);
          if (!settled) {
            settled = true;
            resolve(false);
          }
        };

        socket.onclose = () => {
          this.ws = null;
          this.callbacks.onConnectionChange?.(false);
        };
      } catch {
        resolve(false);
      }
    });
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else {
      this.pendingQueue.push(payload);
      void this.connect();
    }
  }

  public createRoom(
    arenaId: ArenaId,
    pacing: PacingMode,
    roundsToWin: number,
    penId: string
  ): void {
    this.send({ type: 'room:create', arenaId, pacing, roundsToWin, penId });
  }

  public joinRoom(code: string, penId: string): void {
    this.send({ type: 'room:join', code, penId });
  }

  public updateConfig(arenaId: ArenaId, pacing: PacingMode, roundsToWin: number): void {
    this.send({ type: 'room:config', arenaId, pacing, roundsToWin });
  }

  public selectPen(penId: string): void {
    this.send({ type: 'room:selectPen', penId });
  }

  public startMatch(): void {
    this.send({ type: 'room:start' });
  }

  public requestNextRound(): void {
    this.send({ type: 'room:nextRound' });
  }

  public sendFlick(
    dirX: number,
    dirY: number,
    power: number,
    grabOffset?: { x: number; y: number }
  ): void {
    this.send({ type: 'room:flick', dirX, dirY, power, grabOffset });
  }

  public sendSpecial(targetX: number, targetY: number): void {
    this.send({ type: 'room:special', targetX, targetY });
  }

  public leaveRoom(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    this.callbacks.onRoomInfo?.(null);
  }
}

export const OnlineClient = new OnlineMultiplayerClient();
