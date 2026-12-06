const MUTE_STORAGE_KEY = 'catanible_muted';

let audioCtx: AudioContext | null = null;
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
  amp.connect(ctx.destination);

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
  amp.connect(ctx.destination);

  source.start(options.startTime);
  source.stop(options.startTime + options.duration + 0.01);
}

export function isMuted(): boolean {
  return mutedState;
}

export function setMuted(muted: boolean): void {
  mutedState = muted;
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

export function playDiceRoll(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const offsets = [0, 0.055, 0.115, 0.175];
  offsets.forEach((offset, idx) => {
    playNoiseBurst(ctx, {
      startTime: now + offset,
      duration: 0.04,
      filterFreq: 950 + idx * 180,
      gain: 0.14 - idx * 0.02,
    });
    playTone(ctx, {
      freq: 260 + idx * 45,
      endFreq: 140,
      type: 'triangle',
      startTime: now + offset,
      duration: 0.045,
      gain: 0.08,
    });
  });
}

export function playBuild(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  playTone(ctx, {
    freq: 170,
    endFreq: 68,
    type: 'triangle',
    startTime: now,
    duration: 0.14,
    gain: 0.22,
  });
  playTone(ctx, {
    freq: 440,
    endFreq: 280,
    type: 'sine',
    startTime: now + 0.02,
    duration: 0.09,
    gain: 0.12,
  });
}

export function playResourceGain(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
  notes.forEach((freq, idx) => {
    playTone(ctx, {
      freq,
      type: 'sine',
      startTime: now + idx * 0.055,
      duration: 0.16,
      gain: 0.1,
    });
  });
}

export function playTradeOffer(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  playTone(ctx, {
    freq: 493.88, // B4
    type: 'sine',
    startTime: now,
    duration: 0.13,
    gain: 0.1,
  });
  playTone(ctx, {
    freq: 659.25, // E5
    type: 'sine',
    startTime: now + 0.09,
    duration: 0.18,
    gain: 0.11,
  });
}

export function playTradeSuccess(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [587.33, 739.99, 880]; // D5, F#5, A5
  notes.forEach((freq, idx) => {
    playTone(ctx, {
      freq,
      type: 'triangle',
      startTime: now + idx * 0.06,
      duration: 0.2,
      gain: 0.11,
    });
  });
}

export function playRobber(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  playTone(ctx, {
    freq: 190,
    endFreq: 82,
    type: 'sawtooth',
    startTime: now,
    duration: 0.28,
    gain: 0.11,
  });
  playTone(ctx, {
    freq: 110,
    endFreq: 55,
    type: 'triangle',
    startTime: now + 0.04,
    duration: 0.24,
    gain: 0.16,
  });
}

export function playTurnStart(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  playTone(ctx, {
    freq: 440,
    type: 'sine',
    startTime: now,
    duration: 0.14,
    gain: 0.1,
  });
  playTone(ctx, {
    freq: 659.25,
    type: 'sine',
    startTime: now + 0.08,
    duration: 0.24,
    gain: 0.12,
  });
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
