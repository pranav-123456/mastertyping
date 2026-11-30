/**
 * All sounds are synthesised with the Web Audio API — no audio files to download.
 */
export type KeySound = 'off' | 'click' | 'typewriter' | 'pop' | 'soft';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let volume = 0.5;
let keySound: KeySound = 'click';
let errorSound = true;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function configureSound(opts: { volume?: number; keySound?: KeySound; errorSound?: boolean }) {
  if (opts.volume !== undefined) {
    volume = opts.volume;
    if (master) master.gain.value = volume;
  }
  if (opts.keySound) keySound = opts.keySound;
  if (opts.errorSound !== undefined) errorSound = opts.errorSound;
}

function noiseBurst(c: AudioContext, { freq, q, dur, gain, type = 'bandpass' as BiquadFilterType }: { freq: number; q: number; dur: number; gain: number; type?: BiquadFilterType }) {
  const src = c.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq * (0.92 + Math.random() * 0.16);
  f.Q.value = q;
  const g = c.createGain();
  const t = c.currentTime;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(t, Math.random() * 0.3, dur + 0.02);
}

function tone(c: AudioContext, { freq, to, dur, gain, type = 'sine' as OscillatorType, delay = 0 }: { freq: number; to?: number; dur: number; gain: number; type?: OscillatorType; delay?: number }) {
  const o = c.createOscillator();
  o.type = type;
  const g = c.createGain();
  const t = c.currentTime + delay;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function playKey(isSpace = false) {
  if (keySound === 'off') return;
  const c = audio();
  if (!c) return;
  switch (keySound) {
    case 'click':
      noiseBurst(c, { freq: isSpace ? 1800 : 3200, q: 1.2, dur: 0.035, gain: 0.5 });
      tone(c, { freq: isSpace ? 160 : 220, dur: 0.03, gain: 0.15, type: 'triangle' });
      break;
    case 'typewriter':
      noiseBurst(c, { freq: 2400, q: 0.8, dur: 0.05, gain: 0.7 });
      tone(c, { freq: 120, to: 60, dur: 0.06, gain: 0.35, type: 'square' });
      break;
    case 'pop':
      tone(c, { freq: isSpace ? 500 : 700 + Math.random() * 120, to: 300, dur: 0.06, gain: 0.35 });
      break;
    case 'soft':
      noiseBurst(c, { freq: 900, q: 0.6, dur: 0.04, gain: 0.35, type: 'lowpass' });
      break;
  }
}

export function playError() {
  if (!errorSound) return;
  const c = audio();
  if (!c) return;
  tone(c, { freq: 140, to: 90, dur: 0.12, gain: 0.18, type: 'sawtooth' });
}

export const sfx = {
  laser() {
    const c = audio();
    if (c) tone(c, { freq: 1400, to: 300, dur: 0.09, gain: 0.12, type: 'square' });
  },
  explosion() {
    const c = audio();
    if (c) noiseBurst(c, { freq: 600, q: 0.5, dur: 0.4, gain: 0.8, type: 'lowpass' });
  },
  pop() {
    const c = audio();
    if (c) {
      noiseBurst(c, { freq: 2500, q: 2, dur: 0.06, gain: 0.6 });
      tone(c, { freq: 900, to: 1500, dur: 0.08, gain: 0.2 });
    }
  },
  success() {
    const c = audio();
    if (!c) return;
    [523, 659, 784, 1046].forEach((f, i) => tone(c, { freq: f, dur: 0.18, gain: 0.18, type: 'triangle', delay: i * 0.08 }));
  },
  levelUp() {
    const c = audio();
    if (!c) return;
    [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(c, { freq: f, dur: 0.22, gain: 0.16, type: 'triangle', delay: i * 0.07 }));
  },
  beep(high = false) {
    const c = audio();
    if (c) tone(c, { freq: high ? 880 : 440, dur: 0.15, gain: 0.2, type: 'square' });
  },
  tick() {
    const c = audio();
    if (c) tone(c, { freq: 1200, dur: 0.03, gain: 0.08, type: 'square' });
  },
  lose() {
    const c = audio();
    if (!c) return;
    [392, 330, 262, 196].forEach((f, i) => tone(c, { freq: f, dur: 0.25, gain: 0.18, type: 'triangle', delay: i * 0.12 }));
  },
  hurt() {
    const c = audio();
    if (c) tone(c, { freq: 220, to: 80, dur: 0.25, gain: 0.25, type: 'sawtooth' });
  },
};
