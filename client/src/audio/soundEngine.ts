const MUTE_STORAGE_KEY = 'catanible_muted';

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let mutedState: boolean = readStoredMuteState();

function readStoredMuteState(): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return false;
}

function getAudioContext(): AudioContext | null {
  if (mutedState || typeof window === 'undefined') {
    return null;
  }

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtx) {
      return null;
    }

    if (!audioCtx) {
      audioCtx = new AudioCtx();
      masterGain = audioCtx.createGain();
      masterGain.connect(audioCtx.destination);
    }

    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        // Ignore autoplay restriction errors until user gesture
      });
    }

    return audioCtx.state === 'running' || audioCtx.state === 'suspended' ? audioCtx : null;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  options: {
    freq: number;
    endFreq?: number;
    type?: OscillatorType;
    startTime?: number;
    duration: number;
    gain: number;
  }
): void {
  const start = options.startTime ?? ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();

  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(options.freq, start);
  if (options.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFreq), start + options.duration);
  }

  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.linearRampToValueAtTime(options.gain, start + Math.min(0.012, options.duration * 0.2));
  amp.gain.exponentialRampToValueAtTime(0.0001, start + options.duration);

  osc.connect(amp);
  amp.connect(masterGain ?? ctx.destination);

  osc.start(start);
  osc.stop(start + options.duration + 0.02);
}

function playNoiseBurst(
  ctx: AudioContext,
  options: {
    startTime: number;
    duration: number;
    filterFreq: number;
    gain: number;
  }
): void {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * options.duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(options.filterFreq, options.startTime);
  filter.Q.setValueAtTime(2.5, options.startTime);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(options.gain, options.startTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, options.startTime + options.duration);

  source.connect(filter);
  filter.connect(amp);
  amp.connect(masterGain ?? ctx.destination);

  source.start(options.startTime);
  source.stop(options.startTime + options.duration + 0.01);
}

export function isMuted(): boolean {
  return mutedState;
}

export function setMuted(muted: boolean): void {
  mutedState = muted;
  if (masterGain && audioCtx) masterGain.gain.setValueAtTime(muted ? 0 : 1, audioCtx.currentTime);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
    }
  } catch {
    // Ignore storage access errors
  }
}

export function playClick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  playTone(ctx, {
    freq: 760,
    endFreq: 380,
    type: 'triangle',
    duration: 0.045,
    gain: 0.09,
  });
}

function pluck(ctx: AudioContext, freq: number, startTime: number, duration: number, gain: number): void {
  playTone(ctx, { freq, startTime, duration, gain, type: 'triangle' });
  playTone(ctx, { freq: freq * 2.01, startTime, duration: duration * 0.55, gain: gain * 0.34 });
}

function impact(ctx: AudioContext, startTime: number, body: number, texture: number, gain: number): void {
  playNoiseBurst(ctx, { startTime, duration: 0.055, filterFreq: texture, gain });
  playTone(ctx, { freq: body, endFreq: body * 0.78, startTime, duration: 0.085, gain: gain * 0.8 });
}

export function playDiceRoll(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  impact(ctx, now, 245, 2220, 0.13);
  impact(ctx, now + 0.064, 210, 1820, 0.1);
  impact(ctx, now + 0.123, 260, 2240, 0.08);
  impact(ctx, now + 0.177, 200, 1480, 0.09);
  impact(ctx, now + 0.236, 150, 1120, 0.08);
}

export function playBuild(piece: 'road' | 'settlement' | 'city' = 'settlement'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  if (piece === 'road') {
    impact(ctx, now, 205, 940, 0.14);
    impact(ctx, now + 0.082, 166, 730, 0.12);
  } else if (piece === 'city') {
    impact(ctx, now, 105, 730, 0.19);
    impact(ctx, now + 0.108, 134, 2540, 0.13);
    pluck(ctx, 392, now + 0.126, 0.25, 0.077);
    pluck(ctx, 523.25, now + 0.236, 0.36, 0.065);
  } else {
    impact(ctx, now, 163, 1350, 0.15);
    impact(ctx, now + 0.097, 184, 1870, 0.115);
    pluck(ctx, 392, now + 0.167, 0.23, 0.075);
  }
}

export function playResourceGain(delay = 0): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  pluck(ctx, 440, now, 0.16, 0.06);
  pluck(ctx, 587.33, now + 0.076, 0.24, 0.066);
}

export function playTradeOffer(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  pluck(ctx, 493.88, now, 0.21, 0.081);
  pluck(ctx, 369.99, now + 0.098, 0.13, 0.055);
  pluck(ctx, 587.33, now + 0.19, 0.32, 0.08);
}

export function playTradeSuccess(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  [392, 493.88, 587.33].forEach((freq, index) => pluck(ctx, freq, now + index * 0.067, 0.28, 0.08));
}

export function playRobber(delay = 0): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  impact(ctx, now, 93, 630, 0.13);
  playTone(ctx, { freq: 146.83, endFreq: 130.81, type: 'triangle', startTime: now + 0.075, duration: 0.33, gain: 0.10 });
}

export function playTurnStart(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, { freq: 261.63, type: 'triangle', startTime: now, duration: 0.27, gain: 0.105 });
  playTone(ctx, { freq: 392, type: 'triangle', startTime: now + 0.12, duration: 0.36, gain: 0.105 });
  playTone(ctx, { freq: 523.25, type: 'triangle', startTime: now + 0.26, duration: 0.43, gain: 0.111 });
  pluck(ctx, 659.25, now + 0.275, 0.41, 0.052);
}

export function playVictory(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const fanfare = [
    { freq: 523.25, offset: 0, dur: 0.18 }, // C5
    { freq: 659.25, offset: 0.12, dur: 0.18 }, // E5
    { freq: 783.99, offset: 0.24, dur: 0.18 }, // G5
    { freq: 1046.5, offset: 0.36, dur: 0.55 }, // C6
  ];
  fanfare.forEach(({ freq, offset, dur }) => {
    playTone(ctx, {
      freq,
      type: 'triangle',
      startTime: now + offset,
      duration: dur,
      gain: 0.14,
    });
    playTone(ctx, {
      freq: freq * 0.5,
      type: 'sine',
      startTime: now + offset,
      duration: dur,
      gain: 0.08,
    });
  });
}

export const soundEngine = {
  isMuted,
  setMuted,
  playClick,
  playDiceRoll,
  playBuild,
  playResourceGain,
  playTradeOffer,
  playTradeSuccess,
  playRobber,
  playTurnStart,
  playVictory,
};
