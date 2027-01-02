// Sound effects for the big moments, built from a few small instruments.
// They only need an audio context and a destination, so they can also be rendered offline.
export type Stage = { ctx: BaseAudioContext; out: AudioNode; room?: AudioNode; hiss?: AudioBuffer };
type Play = (s: Stage, at: number) => void;

// A short synthetic hall gives the larger sounds some air.
function room(s: Stage) {
  if (!s.room) {
    const { ctx } = s;
    const length = Math.floor(ctx.sampleRate * 1.5);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let side = 0; side < 2; side++) {
      const data = impulse.getChannelData(side);
      for (let i = 0; i < length; i++)
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.4);
    }
    const hall = ctx.createConvolver();
    hall.buffer = impulse;
    const level = ctx.createGain();
    level.gain.value = 0.34;
    hall.connect(level).connect(s.out);
    s.room = hall;
  }
  return s.room;
}

interface Voice {
  gain?: number;
  type?: OscillatorType;
  attack?: number;
  to?: number; // glide to this pitch
  cut?: number; // low-pass cutoff
  cutTo?: number;
  wet?: boolean;
  hold?: number; // share of the length spent at full level
}
function note(s: Stage, hz: number, at: number, length: number, v: Voice = {}) {
  const { gain = 0.3, type = 'sine', attack = 0.006, hold = 0 } = v;
  const osc = s.ctx.createOscillator();
  const amp = s.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, at);
  if (v.to) osc.frequency.exponentialRampToValueAtTime(v.to, at + length);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.linearRampToValueAtTime(gain, at + attack);
  if (hold) amp.gain.setValueAtTime(gain, at + length * hold);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  let tail: AudioNode = osc;
  if (v.cut) {
    const filter = s.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(v.cut, at);
    if (v.cutTo) filter.frequency.exponentialRampToValueAtTime(v.cutTo, at + length * 0.7);
    tail.connect(filter);
    tail = filter;
  }
  tail.connect(amp);
  amp.connect(s.out);
  if (v.wet !== false) amp.connect(room(s));
  osc.start(at);
  osc.stop(at + length + 0.05);
}

interface Breath {
  from: number;
  to?: number;
  gain?: number;
  q?: number;
  type?: BiquadFilterType;
  swell?: boolean;
  wet?: boolean;
}
function air(s: Stage, at: number, length: number, b: Breath) {
  const { ctx } = s;
  if (!s.hiss) {
    s.hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = s.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = s.hiss;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = b.type ?? 'bandpass';
  filter.Q.value = b.q ?? 0.9;
  filter.frequency.setValueAtTime(b.from, at);
  if (b.to) filter.frequency.exponentialRampToValueAtTime(b.to, at + length);
  const amp = ctx.createGain();
  const gain = b.gain ?? 0.3;
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.linearRampToValueAtTime(gain, at + length * (b.swell ? 0.85 : 0.06));
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(amp);
  amp.connect(s.out);
  if (b.wet) amp.connect(room(s));
  source.start(at, Math.random());
  source.stop(at + length + 0.05);
}

// --- Instruments ------------------------------------------------------------------------------
const bell = (s: Stage, hz: number, at: number, gain = 0.3, length = 1.1) =>
  [
    [1, 1, 1],
    [2.76, 0.42, 0.62],
    [5.4, 0.2, 0.36],
    [8.93, 0.09, 0.2],
  ].forEach(([ratio, level, decay]) => {
    if (hz * ratio < 15000)
      note(s, hz * ratio, at, length * decay, { gain: gain * level, attack: 0.003 });
  });
const drum = (s: Stage, hz: number, at: number, gain = 1, length = 0.42) => {
  note(s, hz * 2.1, at, length, { gain, to: hz * 0.72, attack: 0.002 });
  air(s, at, 0.07, { from: 1800, to: 300, gain: gain * 0.4, wet: true });
};
const horn = (s: Stage, hz: number, at: number, length = 0.5, gain = 0.2) =>
  [-5, 4].forEach((cents) =>
    note(s, hz * 2 ** (cents / 1200), at, length, {
      type: 'sawtooth',
      gain,
      attack: 0.035,
      hold: 0.55,
      cut: hz * 2.2,
      cutTo: hz * 5,
    }),
  );
const gong = (s: Stage, hz: number, at: number, gain = 0.5) => {
  [1, 1.48, 2.02, 2.7, 3.76, 5.1].forEach((ratio, i) =>
    note(s, hz * ratio * (1 + Math.random() * 0.004), at, 2.6 - i * 0.3, {
      gain: gain / (1 + i * 0.55),
      attack: 0.008 + i * 0.012,
    }),
  );
  air(s, at, 0.5, { from: 900, to: 3600, gain: gain * 0.16, wet: true });
};
const shimmer = (
  s: Stage,
  at: number,
  count = 8,
  span = 0.6,
  gain = 0.1,
  low = 1500,
  high = 4200,
) => {
  for (let i = 0; i < count; i++) {
    const step = [1, 1.125, 1.25, 1.5, 1.667, 2][Math.floor(Math.random() * 6)];
    bell(
      s,
      Math.min(high, low * step * (Math.random() < 0.4 ? 2 : 1)),
      at + Math.random() * span,
      gain * (0.5 + Math.random() * 0.5),
      0.7,
    );
  }
};
const whoosh = (s: Stage, at: number, length = 0.34, low = 300, high = 2600, gain = 0.34) =>
  air(s, at, length, { from: low, to: high, gain, swell: true, wet: true });

// Notes of one pentatonic scale, so any handful of gems is a chord.
const notes: Record<string, number> = {
  onyx: 880,
  ruby: 1108.73,
  sapphire: 1318.51,
  emerald: 1479.98,
  diamond: 1760,
  pearl: 1975.53,
  gold: 2217.46,
  glass: 2637.02,
};
export function crystal(s: Stage, color: string, at: number, gain = 0.3) {
  const hz = notes[color] ?? 1318.51;
  bell(s, hz, at, gain, color === 'glass' ? 0.8 : 1.2);
  if (color === 'gold') bell(s, hz * 1.5, at + 0.055, gain * 0.6, 1);
  if (color === 'glass') bell(s, hz * 1.335, at + 0.03, gain * 0.55, 0.5);
}

// --- Moments -----------------------------------------------------------------------------------
const moments = {
  // A card lands, heavier for each level.
  buy1: (s, t) => {
    whoosh(s, t, 0.26);
    drum(s, 92, t + 0.22, 0.6, 0.24);
    bell(s, 1318.51, t + 0.24, 0.16);
  },
  buy2: (s, t) => {
    whoosh(s, t, 0.3, 260, 3200);
    drum(s, 76, t + 0.25, 0.8, 0.34);
    bell(s, 1108.73, t + 0.27, 0.18);
    bell(s, 1659.26, t + 0.34, 0.14);
  },
  buy3: (s, t) => {
    whoosh(s, t, 0.36, 180, 4200, 0.45);
    drum(s, 54, t + 0.3, 1.1, 0.7);
    [440, 554.37, 659.26, 880].forEach((hz, i) => horn(s, hz, t + 0.3 + i * 0.03, 0.75, 0.075));
    shimmer(s, t + 0.36, 9, 0.6, 0.11);
  },
  points: (s, t) => {
    bell(s, 1760, t, 0.16, 0.7);
    bell(s, 2217.46, t + 0.07, 0.16, 0.8);
  },
  // A noble arrives.
  noble: (s, t) => {
    [587.33, 739.99, 880, 1174.66].forEach((hz, i) =>
      horn(s, hz, t + i * 0.085, 0.5 + i * 0.06, 0.13),
    );
    drum(s, 73, t + 0.25, 0.6, 0.5);
    shimmer(s, t + 0.3, 8, 0.7, 0.1);
  },
  // Free cards fall out of the light.
  claim: (s, t) => {
    air(s, t, 0.4, { from: 500, to: 5200, gain: 0.26, swell: true, wet: true });
    [880, 1108.73, 1318.51, 1760].forEach((hz, i) => bell(s, hz, t + 0.3 + i * 0.05, 0.2));
  },
  gift: (s, t) => {
    bell(s, 1479.98, t, 0.2, 0.9);
    bell(s, 2217.46, t + 0.09, 0.16, 0.9);
  },
  // A trading post opens with a gong and a gust of sand.
  post: (s, t) => {
    gong(s, 110, t, 0.55);
    air(s, t + 0.05, 1.1, { from: 2600, to: 700, gain: 0.13, wet: true });
    shimmer(s, t + 0.25, 6, 0.6, 0.07);
  },
  // Stone hits the table.
  fort: (s, t) => {
    whoosh(s, t, 0.26, 2400, 260, 0.3);
    drum(s, 44, t + 0.28, 1.5, 0.55);
    drum(s, 66, t + 0.3, 0.7, 0.26);
    air(s, t + 0.29, 0.5, { from: 420, to: 130, gain: 0.55, type: 'lowpass', wet: true });
    for (let i = 0; i < 4; i++)
      note(s, 900 + Math.random() * 900, t + 0.36 + i * 0.05, 0.03, {
        gain: 0.07,
        type: 'square',
        cut: 2400,
        wet: false,
      });
  },
  raze: (s, t) => {
    drum(s, 50, t, 1.3, 0.5);
    for (let i = 0; i < 11; i++) {
      const at = t + 0.03 + Math.pow(i / 11, 1.5) * 0.75;
      drum(s, 90 + Math.random() * 130, at, 0.45 * (1 - i / 14), 0.12);
    }
    air(s, t, 0.95, { from: 900, to: 160, gain: 0.5, type: 'lowpass', wet: true });
  },
  // War drums and a rising call.
  conquest: (s, t) => {
    [0, 0.17, 0.34].forEach((d, i) => drum(s, 52 - i * 3, t + d, 1.2 + i * 0.25, 0.5));
    [
      [293.66, 440],
      [349.23, 523.25],
      [440, 587.33],
    ].forEach((pair, i) =>
      pair.forEach((hz) => horn(s, hz, t + 0.34 + i * 0.16, i === 2 ? 1 : 0.24, 0.15)),
    );
    air(s, t + 0.66, 1.1, { from: 7000, to: 3000, gain: 0.16, type: 'highpass', wet: true });
  },
  // Lanterns let go: soft fire and falling coins.
  lanterns: (s, t) => {
    air(s, t, 0.7, { from: 240, to: 1300, gain: 0.3, swell: true, wet: true });
    for (let i = 0; i < 9; i++)
      bell(s, 2400 - i * 95 + Math.random() * 80, t + 0.3 + i * 0.055, 0.13, 0.35);
  },
  // Something very large goes past.
  dragon: (s, t) => {
    [55, 58.3].forEach((hz) =>
      note(s, hz, t, 1.5, {
        type: 'sawtooth',
        gain: 0.5,
        attack: 0.3,
        hold: 0.4,
        to: hz * 0.78,
        cut: 180,
        cutTo: 900,
      }),
    );
    whoosh(s, t + 0.1, 1, 160, 1700, 0.5);
    gong(s, 82.4, t + 0.85, 0.4);
    shimmer(s, t + 0.95, 7, 0.5, 0.09);
  },
  // A creature grows: notes climb, hold their breath, and bloom.
  grow: (s, t) => {
    [440, 554.37, 659.26, 739.99, 880, 1108.73, 1318.51, 1479.98, 1760].forEach((hz, i) =>
      note(s, hz, t + Math.pow(i / 9, 0.85) * 1.02, 0.36, {
        type: 'triangle',
        gain: 0.12 + i * 0.012,
      }),
    );
    air(s, t, 1.12, { from: 300, to: 6000, gain: 0.24, swell: true, wet: true });
    const open = t + 1.14;
    drum(s, 62, open, 0.9, 0.6);
    [440, 659.26, 880, 1108.73, 1318.51].forEach((hz, i) => {
      horn(s, hz, open, 1.25, 0.055);
      bell(s, hz * 2, open + i * 0.05, 0.16, 1.5);
    });
    shimmer(s, open + 0.1, 14, 1, 0.1);
  },
  // Rare and legendary friends step out of the moonlight.
  legend: (s, t) => {
    [220, 277.18, 329.63, 440, 554.37].forEach((hz) =>
      [-7, 6].forEach((c) =>
        note(s, hz * 2 ** (c / 1200), t, 2.1, {
          type: 'sawtooth',
          gain: 0.045,
          attack: 0.5,
          hold: 0.45,
          cut: 420,
          cutTo: 2400,
        }),
      ),
    );
    shimmer(s, t + 0.25, 18, 1.3, 0.11);
    drum(s, 48, t + 0.5, 0.8, 0.8);
  },
  // The guild at work.
  hire: (s, t) => {
    air(s, t, 0.5, { from: 1600, to: 300, gain: 0.26, wet: true });
    bell(s, 2637.02, t + 0.06, 0.24, 0.5);
    bell(s, 3520, t + 0.13, 0.17, 0.5);
    note(s, 196, t + 0.1, 0.5, { type: 'triangle', gain: 0.24, to: 293.66 });
  },
  shatter: (s, t) => {
    air(s, t, 0.34, { from: 5200, gain: 0.5, type: 'highpass', wet: true });
    shimmer(s, t, 14, 0.26, 0.17, 2600, 6400);
  },
  steal: (s, t) => {
    note(s, 1400, t, 0.24, { type: 'triangle', gain: 0.3, to: 260 });
    whoosh(s, t, 0.26, 3000, 500, 0.34);
    drum(s, 150, t + 0.24, 0.5, 0.1);
  },
  // Time runs backward, then the hands snap into place.
  extra: (s, t) => {
    [0, 0.1, 0.19, 0.27, 0.34, 0.4].forEach((d, i) =>
      note(s, i % 2 ? 1900 : 2500, t + d, 0.03, {
        type: 'square',
        gain: 0.12,
        cut: 5000,
        wet: false,
      }),
    );
    air(s, t + 0.1, 0.5, { from: 400, to: 4800, gain: 0.34, swell: true, wet: true });
    bell(s, 1318.51, t + 0.58, 0.28);
    bell(s, 1975.53, t + 0.64, 0.24);
  },
  royal: (s, t) => {
    drum(s, 65, t, 1, 0.5);
    [523.25, 659.26, 783.99, 1046.5].forEach((hz, i) =>
      horn(s, hz, t + 0.05 + i * 0.1, i === 3 ? 0.9 : 0.24, 0.14),
    );
    shimmer(s, t + 0.45, 9, 0.7, 0.1);
  },
  privilege: (s, t) => {
    air(s, t, 0.16, { from: 2400, to: 900, gain: 0.3 });
    bell(s, 987.77, t + 0.08, 0.2, 0.8);
  },
  // The last round is called.
  final: (s, t) => {
    gong(s, 98, t, 0.6);
    gong(s, 98, t + 0.95, 0.5);
    note(s, 49, t, 2.6, { type: 'sawtooth', gain: 0.16, attack: 0.5, hold: 0.5, cut: 160 });
  },
  victory: (s, t) => {
    const lead: [number, number, number][] = [
      [523.25, 0, 0.17],
      [659.26, 0.16, 0.17],
      [783.99, 0.32, 0.17],
      [1046.5, 0.48, 0.42],
      [880, 0.86, 0.17],
      [1046.5, 1.02, 0.17],
      [1318.51, 1.18, 1.3],
    ];
    for (const [hz, d, l] of lead) {
      horn(s, hz, t + d, l + 0.12, 0.17);
      bell(s, hz * 2, t + d, 0.1);
    }
    for (const [d, chord] of [
      [0, [261.63, 329.63, 392]],
      [0.48, [349.23, 440, 523.25]],
      [0.86, [392, 493.88, 587.33]],
      [1.18, [261.63, 392, 523.25, 659.26]],
    ] as [number, number[]][])
      chord.forEach((hz) => horn(s, hz, t + d, d === 1.18 ? 1.5 : 0.36, 0.07));
    [0, 0.48, 0.86, 1.18].forEach((d) => drum(s, 56, t + d, 1, 0.45));
    shimmer(s, t + 1.2, 22, 1.4, 0.11);
    for (let i = 0; i < 6; i++)
      air(s, t + 1.1 + i * 0.3, 0.5, { from: 2600, to: 500, gain: 0.1, wet: true });
  },
  // Gracious in defeat.
  finish: (s, t) => {
    [
      [440, 554.37, 659.26],
      [369.99, 440, 554.37],
      [329.63, 415.3, 493.88],
    ].forEach((chord, i) =>
      chord.forEach((hz) =>
        note(s, hz, t + i * 0.42, 1, { type: 'triangle', gain: 0.13, attack: 0.03 }),
      ),
    );
    bell(s, 1318.51, t + 1.3, 0.16, 1.4);
  },
  timeout: (s, t) => {
    [0, 0.2].forEach((d) =>
      note(s, 185, t + d, 0.16, { type: 'square', gain: 0.2, hold: 0.7, cut: 900 }),
    );
  },
} satisfies Record<string, Play>;
export type Spectacle = keyof typeof moments;
export const spectacles: Record<Spectacle, Play> = moments;

// The bag empties onto the board, one rising ping per token.
export function cascade(s: Stage, at: number, count: number, gap = 0.05) {
  const scale = [1, 1.125, 1.25, 1.5, 1.667];
  for (let i = 0; i < count; i++) {
    const hz = 523.25 * scale[i % 5] * 2 ** Math.floor(i / 5 / 1.3);
    bell(s, Math.min(hz, 4200), at + i * gap, 0.16, 0.5);
  }
}
