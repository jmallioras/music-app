/**
 * A small piano-like synthesiser on Web Audio. No samples: works offline
 * and weighs nothing. `scheduleNote` takes any BaseAudioContext, so the same
 * voice can be rendered offline in tests.
 */

/** Relative amplitude of each harmonic; higher ones fade faster. */
const PARTIALS = [1, 0.55, 0.32, 0.2, 0.12, 0.08, 0.05];
/** Slight stretch of the upper partials, like real piano strings. */
const INHARMONICITY = 0.0004;

export function scheduleNote(ctx: BaseAudioContext, dest: AudioNode, freq: number, when: number, dur = 1.4, velocity = 0.8) {
  const out = ctx.createGain();
  // Lower notes ring longer.
  const decay = Math.max(0.9, 2.6 - Math.log2(freq / 130) * 0.55);
  out.gain.setValueAtTime(0.0001, when);
  out.gain.exponentialRampToValueAtTime(velocity * 0.32, when + 0.006);
  out.gain.exponentialRampToValueAtTime(velocity * 0.14, when + 0.25);
  out.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(dur, 0.3) + decay * 0.35);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.4;
  filter.frequency.setValueAtTime(Math.min(freq * 14, 12000), when);
  filter.frequency.exponentialRampToValueAtTime(Math.min(freq * 4, 6000), when + decay);
  filter.connect(out);
  out.connect(dest);

  const end = when + Math.max(dur, 0.3) + decay * 0.35 + 0.05;
  PARTIALS.forEach((amp, i) => {
    const n = i + 1;
    const f = freq * n * Math.sqrt(1 + INHARMONICITY * n * n);
    if (f > 16000) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, when);
    g.gain.exponentialRampToValueAtTime(amp * 0.02, when + decay / (1 + i * 0.6));
    osc.connect(g).connect(filter);
    osc.start(when);
    osc.stop(end);
  });
  return end;
}

let ctx: AudioContext | undefined;
let master: GainNode | undefined;

/** Must be called from a tap/click: iOS only starts audio inside a user gesture. */
export async function unlockAudio(): Promise<AudioContext> {
  // iOS 16.4+: play even when the silent switch is on.
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  if (nav.audioSession) {
    try {
      nav.audioSession.type = 'playback';
    } catch {}
  }
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp).connect(ctx.destination);
    // A silent buffer inside the gesture fully unlocks older iOS versions.
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
  }
  if (ctx.state !== 'running') await ctx.resume();
  return ctx;
}

let playing: GainNode | undefined;
let session = 0;

/** Fade out and cancel whatever is playing. */
export function stopAudio() {
  session++;
  if (playing && ctx) {
    const old = playing;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    setTimeout(() => old.disconnect(), 300);
  }
  playing = undefined;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

export interface PlayOptions {
  /** Seconds between groups. */
  gap?: number;
  /** Seconds each note is held. */
  dur?: number;
  /** Called when group `i` starts sounding. */
  onStep?: (i: number) => void;
}

/**
 * Play groups of frequencies one after another; notes in a group sound together.
 * Stops whatever was playing before. Each group is built just before it sounds,
 * so a long sequence never floods the audio thread (phones glitch otherwise).
 * Resolves true when the last note ends, false if stopped or replaced.
 */
export async function playSequence(groups: number[][], { gap = 0.9, dur = 1.1, onStep }: PlayOptions = {}): Promise<boolean> {
  const c = await unlockAudio();
  stopAudio();
  const me = session;
  const bus = c.createGain();
  bus.connect(master!);
  playing = bus;
  const t0 = c.currentTime + 0.1;
  let end = t0;
  for (let i = 0; i < groups.length; i++) {
    const at = t0 + i * gap;
    await sleep((at - 0.15 - c.currentTime) * 1000);
    if (me !== session) return false;
    const when = Math.max(at, c.currentTime + 0.03);
    for (const f of groups[i]) end = Math.max(end, scheduleNote(c, bus, f, when, dur, groups[i].length > 1 ? 0.65 : 0.8));
    if (onStep) setTimeout(() => me === session && onStep(i), (when - c.currentTime) * 1000);
  }
  await sleep((t0 + (groups.length - 1) * gap + dur - c.currentTime) * 1000);
  return me === session;
}
