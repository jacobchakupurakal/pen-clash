class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private userMuted = false;
  private adMuted = false;
  private lastCollisionSoundAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.syncGain();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public isMuted(): boolean {
    return this.userMuted;
  }

  public setMuted(muted: boolean): void {
    this.userMuted = muted;
    this.syncGain();
  }

  public setAdMuted(muted: boolean): void {
    this.adMuted = muted;
    this.syncGain();
  }

  private syncGain(): void {
    if (!this.masterGain || !this.ctx) return;
    const target = this.userMuted || this.adMuted ? 0 : 0.72;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public playFlick(power01: number, mass = 1): void {
    if (this.userMuted || this.adMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const clampedPower = Math.max(0.15, Math.min(1, power01));

    // Crisp finger snap transient
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = (240 + clampedPower * 210) / Math.sqrt(mass);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.085);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24 * clampedPower, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);

    // Subtle paper slide whoosh
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 + clampedPower * 1200, now);
    filter.Q.value = 1.4;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.14 * clampedPower, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  public playPenClash(
    impactSpeed: number,
    matA: 'plastic' | 'brass' | 'rubber',
    matB: 'plastic' | 'brass' | 'rubber'
  ): void {
    if (this.userMuted || this.adMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const nowMs = performance.now();
    if (nowMs - this.lastCollisionSoundAt < 28) return;
    this.lastCollisionSoundAt = nowMs;

    const now = ctx.currentTime;
    const intensity = Math.max(0.18, Math.min(1, impactSpeed / 950));
    const hasBrass = matA === 'brass' || matB === 'brass';
    const hasRubber = matA === 'rubber' || matB === 'rubber';

    // Primary resonant clack
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = hasBrass ? 'sine' : 'triangle';

    const startHz = hasBrass ? 1320 : hasRubber ? 420 : 880;
    const endHz = hasBrass ? 680 : hasRubber ? 170 : 280;
    const dur = hasBrass ? 0.16 : 0.075;

    osc.frequency.setValueAtTime(startHz * (0.94 + Math.random() * 0.12), now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + dur);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.36 * intensity, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.01);

    // Secondary bright plastic/metal click
    const overtone = ctx.createOscillator();
    const oGain = ctx.createGain();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(hasBrass ? 2460 : 1760, now);
    overtone.frequency.exponentialRampToValueAtTime(hasBrass ? 1840 : 620, now + 0.045);

    oGain.gain.setValueAtTime(0.18 * intensity, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

    overtone.connect(oGain);
    oGain.connect(this.masterGain);
    overtone.start(now);
    overtone.stop(now + 0.052);
  }

  public playObstacleBounce(kind: 'eraser' | 'ruler' | 'compass_pivot' | 'sharpener', speed: number): void {
    if (this.userMuted || this.adMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const intensity = Math.max(0.2, Math.min(1, speed / 800));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (kind === 'eraser') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.13);
      gain.gain.setValueAtTime(0.28 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (kind === 'compass_pivot') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.18);
      gain.gain.setValueAtTime(0.26 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.2);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.07);
      gain.gain.setValueAtTime(0.22 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.08);
    }
  }

  public playInkSplash(): void {
    if (this.userMuted || this.adMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.13);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  public playFallOff(): void {
    if (this.userMuted || this.adMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.34);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.37);

    // Distant floor clatter
    const clatter = ctx.createOscillator();
    const cGain = ctx.createGain();
    clatter.type = 'triangle';
    clatter.frequency.setValueAtTime(210, now + 0.35);
    clatter.frequency.exponentialRampToValueAtTime(85, now + 0.43);
    cGain.gain.setValueAtTime(0.001, now + 0.34);
    cGain.gain.linearRampToValueAtTime(0.2, now + 0.355);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    clatter.connect(cGain);
    cGain.connect(this.masterGain);
    clatter.start(now + 0.34);
    clatter.stop(now + 0.45);
  }

  public playRoundWin(isMatchWin = false): void {
    if (this.userMuted || this.adMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const notes = isMatchWin ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playClick(): void {
    if (this.userMuted || this.adMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.035);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playSpecialLaunch(kind: 'fireball' | 'thunderstrike' | 'shockwave' | 'ricochet_orb' | 'rail_beam' = 'fireball'): void {
    if (this.userMuted || this.adMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;

    if (kind === 'thunderstrike') {
      // Sharp lightning crackle + thunder rumble
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.28);
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.26);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.32, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now);
      return;
    }

    if (kind === 'rail_beam') {
      // Crisp high-tech railgun zap
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1420, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.16);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.19);
      return;
    }

    if (kind === 'shockwave') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
      gain.gain.setValueAtTime(0.36, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.31);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'ricochet_orb' ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(kind === 'ricochet_orb' ? 540 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(kind === 'ricochet_orb' ? 980 : 620, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playSpecialSlam(): void {
    if (this.userMuted || this.adMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    sGain.gain.setValueAtTime(0.42, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    sub.connect(sGain);
    sGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.28);

    const clang = ctx.createOscillator();
    const cGain = ctx.createGain();
    clang.type = 'square';
    clang.frequency.setValueAtTime(1120, now);
    clang.frequency.exponentialRampToValueAtTime(310, now + 0.12);
    cGain.gain.setValueAtTime(0.18, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    clang.connect(cGain);
    cGain.connect(this.masterGain);
    clang.start(now);
    clang.stop(now + 0.15);
  }

  public playUnlock(): void {
    if (this.userMuted || this.adMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }
}

export const SoundEngine = new ProceduralSoundEngine();
