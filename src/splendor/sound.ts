// Synthesize every sound locally. No audio downloads or autoplay.
// Small, dry tabletop sounds are sampled below. Larger moments are played by sound effects
// in spectacles.ts, so what you hear always matches what the table is doing.
import { cascade, crystal, spectacles, type Spectacle, type Stage } from './spectacles';
import type { Move } from './types';

let context: AudioContext | undefined;
let output: GainNode | undefined;
let enabled = localStorage.getItem('splendor.sound') !== 'off';
export const soundEnabled = () => enabled;

export function unlockSound() {
  if (!enabled || !window.AudioContext) return;
  try {
    if (!context) {
      context = new AudioContext();
      output = context.createGain();
      output.gain.value = 0.085;
      output.connect(context.destination);
    }
    if (context.state === 'suspended') void context.resume().catch(() => {});
  } catch {
    // Audio is optional on devices where it is unavailable.
  }
}

export function setSound(on: boolean) {
  enabled = on;
  localStorage.setItem('splendor.sound', on ? 'on' : 'off');
  if (on) unlockSound();
  if (context && output) output.gain.setTargetAtTime(on ? 0.085 : 0, context.currentTime, 0.008);
  if (on) playSound('select');
}

type Cue = Move['action'] | 'select' | 'deal' | 'turn' | Spectacle;
export function playSound(cue: Cue, delay = 0) {
  if (!enabled || !context || !output || (document.hidden && cue !== 'turn')) return;
  if (Object.hasOwn(spectacles, cue)) {
    spectacles[cue as Spectacle](
      stageFor(context, output),
      context.currentTime + Math.max(0, delay) / 1000,
    );
    return;
  }
  delay = Math.max(0, delay);
  const ctx = context;
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * 0.44), rate);
  const samples = buffer.getChannelData(0);
  // Damped, slightly irregular impacts with a brief noisy attack.
  function tap(at: number, hz: number, volume: number, decay = 0.009) {
    const start = Math.floor(at * rate);
    const pitch = 2 * Math.PI * hz * (0.97 + Math.random() * 0.06);
    let noise = 0;
    for (let i = start; i < Math.min(samples.length, start + rate * decay * 7); i++) {
      const t = (i - start) / rate;
      const body = 0.68 * Math.sin(t * pitch) + 0.24 * Math.sin(t * pitch * 2.71);
      noise += 0.5 * (Math.random() - 0.5 - noise);
      const hit = (2 * noise + 0.32 * Math.sin(t * pitch * 4.18)) * Math.exp(-t * 225);
      samples[i] += volume * Math.min(1, t * 2500) * (body * Math.exp(-t / decay) + hit);
    }
  }
  if (cue === 'turn') {
    tap(0, 740, 0.53, 0.069);
    tap(0.137, 1100, 0.6, 0.101);
  } else if (cue === 'buy' || cue === 'reserve' || cue === 'deal') {
    // Paper sliding on felt, with a firmer landing when a card is purchased.
    let filtered = 0;
    for (let i = 0; i < rate * 0.18; i++) {
      const t = i / (rate * 0.18);
      filtered += 0.2 * (Math.random() - 0.5 - filtered);
      samples[i] = filtered * Math.sin(Math.PI * t) * (1.1 - t * 0.5);
    }
    tap(0.146, cue === 'buy' ? 200 : 310, 0.42, 0.014);
    if (cue === 'buy') tap(0.202, 680, 0.25);
  } else if (cue === 'noble') {
    tap(0, 475, 0.35, 0.036);
    tap(0.08, 1460, 0.2, 0.048);
  } else {
    tap(0, cue === 'return' ? 415 : 620, cue === 'select' ? 0.23 : 0.39);
    if (cue !== 'select') tap(0.051, 790, 0.23, 0.008);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(output);
  source.start(ctx.currentTime + delay / 1000);
}

let stage: Stage | undefined;
function stageFor(ctx: AudioContext, out: AudioNode): Stage {
  stage ??= { ctx, out };
  return stage;
}

// Each gem color rings its own note, and every note belongs to one scale.
export function playGems(colors: string[], delay = 0, gap = 82) {
  if (!enabled || !context || !output || document.hidden) return;
  const now = context.currentTime + delay / 1000;
  colors.forEach((c, i) => crystal(stageFor(context!, output!), c, now + (i * gap) / 1000));
}
export function playCascade(count: number, delay = 0) {
  if (!enabled || !context || !output || document.hidden) return;
  cascade(stageFor(context, output), context.currentTime + delay / 1000, count);
}
