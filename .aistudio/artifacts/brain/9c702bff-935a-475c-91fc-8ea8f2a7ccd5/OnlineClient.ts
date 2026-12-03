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
  private clientSeq = 0;
  private pingTimer: number | null = null;
  private rttMs = 80;
  private clockOffsetMs = 0;
  private hasClockSync = false;

  public setCallbacks(cb: OnlineCallbacks): void {
    this.callbacks = cb;
  }

  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  public getRttMs(): number {
    return this.rttMs;
  }

  public getClockOffsetMs(): number {
    return this.clockOffsetMs;
  }

  public hasSyncedClock(): boolean {
    return this.hasClockSync;
  }

  private sendPing(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'net:ping',
          clientTs: Math.round(performance.now()),
        })
      );
    }
  }

  private startPingLoop(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
    }
    this.sendPing();
    window.setTimeout(() => this.sendPing(), 160);
    window.setTimeout(() => this.sendPing(), 420);
    this.pingTimer = window.setInterval(() => this.sendPing(), 2500);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.hasClockSync = false;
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
          this.startPingLoop();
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
              clientTs?: number;
              serverTs?: number;
            };
            if (msg.type === 'net:pong') {
              const now = performance.now();
              const rtt = Math.max(1, now - (msg.clientTs ?? now));
              const estimatedOffset = (msg.serverTs ?? 0) + rtt * 0.5 - now;
              if (!this.hasClockSync) {
                this.rttMs = rtt;
                this.clockOffsetMs = estimatedOffset;
                this.hasClockSync = true;
              } else {
                // Favor lowest-RTT samples so network spikes don't skew clock offset
                const weight = rtt <= this.rttMs * 1.15 ? 0.35 : 0.08;
                this.rttMs = this.rttMs * (1 - weight) + rtt * weight;
                this.clockOffsetMs =
                  this.clockOffsetMs * (1 - weight) + estimatedOffset * weight;
              }
            } else if (msg.type === 'room:info' && msg.info) {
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
          this.stopPingLoop();
          this.callbacks.onConnectionChange?.(false);
          if (!settled) {
            settled = true;
            resolve(false);
          }
        };

        socket.onclose = () => {
          this.ws = null;
          this.stopPingLoop();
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
  ): number {
    this.clientSeq += 1;
    this.send({
      type: 'room:flick',
      dirX,
      dirY,
      power,
      grabOffset,
      clientSeq: this.clientSeq,
    });
    return this.clientSeq;
  }

  public sendSpecial(targetX: number, targetY: number): number {
    this.clientSeq += 1;
    this.send({
      type: 'room:special',
      targetX,
      targetY,
      clientSeq: this.clientSeq,
    });
    return this.clientSeq;
  }

  public leaveRoom(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    this.callbacks.onRoomInfo?.(null);
  }
}

export const OnlineClient = new OnlineMultiplayerClient();
