export interface SynthPlaybackHandle {
  stop: () => void;
  onEnded?: (cb: () => void) => void;
}

interface SynthMotif {
  notesHz: readonly number[];
  stepSec: number;
  noteDurSec: number;
  wave: OscillatorType;
  pauseSec: number;
}

const MOTIF_PRESETS: readonly SynthMotif[] = [
  // Reflection-inspired gentle chime arpeggio
  {
    notesHz: [523.25, 659.25, 783.99, 987.77, 783.99, 659.25],
    stepSec: 0.24,
    noteDurSec: 0.65,
    wave: 'sine',
    pauseSec: 0.85,
  },
  // Little Bird / bright airy plucks
  {
    notesHz: [783.99, 1046.5, 987.77, 1318.51, 1046.5],
    stepSec: 0.16,
    noteDurSec: 0.42,
    wave: 'triangle',
    pauseSec: 0.72,
  },
  // Classic Radar pulse
  {
    notesHz: [880, 1318.51, 880, 1318.51],
    stepSec: 0.15,
    noteDurSec: 0.18,
    wave: 'triangle',
    pauseSec: 0.55,
  },
  // Warm marimba cascade
  {
    notesHz: [392.0, 523.25, 659.25, 523.25, 783.99, 659.25],
    stepSec: 0.19,
    noteDurSec: 0.48,
    wave: 'sine',
    pauseSec: 0.65,
  },
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function selectMotif(soundId: string): SynthMotif {
  if (soundId === 'radar') return MOTIF_PRESETS[2];
  if (soundId === 'little-bird') return MOTIF_PRESETS[1];
  if (soundId.startsWith('reflection')) {
    const h = hashString(soundId);
    const transpose = 0.92 + ((h % 7) * 0.03);
    const base = MOTIF_PRESETS[0];
    return {
      ...base,
      notesHz: base.notesHz.map((f) => f * transpose),
    };
  }
  const h = hashString(soundId);
  const base = MOTIF_PRESETS[h % MOTIF_PRESETS.length];
  const transpose = 0.85 + ((h % 9) * 0.04);
  return {
    ...base,
    notesHz: base.notesHz.map((f) => f * transpose),
  };
}

export function startSynthPattern(
  ctx: AudioContext,
  destination: AudioNode,
  soundId: string,
  loop: boolean,
): SynthPlaybackHandle {
  const motif = selectMotif(soundId);
  let stopped = false;
  let endedCallback: (() => void) | null = null;
  let timerId: number | undefined;
  const activeNodes = new Set<OscillatorNode>();
  const activeGains = new Set<GainNode>();

  const scheduleCycle = () => {
    if (stopped) return;
    const baseTime = ctx.currentTime + 0.02;

    motif.notesHz.forEach((freq, idx) => {
      const startTime = baseTime + idx * motif.stepSec;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = motif.wave;
      osc.frequency.setValueAtTime(freq, startTime);

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(0.28, startTime + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + motif.noteDurSec);

      osc.connect(env);
      env.connect(destination);

      activeNodes.add(osc);
      activeGains.add(env);

      osc.onended = () => {
        activeNodes.delete(osc);
        activeGains.delete(env);
        try {
          osc.disconnect();
          env.disconnect();
        } catch {
          // ignore disconnect race
        }
        if (!stopped && !loop && activeNodes.size === 0) {
          const cb = endedCallback;
          endedCallback = null;
          cb?.();
        }
      };

      osc.start(startTime);
      osc.stop(startTime + motif.noteDurSec + 0.05);
    });

    if (loop) {
      const cycleMs = Math.round(
        (motif.notesHz.length * motif.stepSec + motif.pauseSec) * 1000,
      );
      timerId = window.setTimeout(scheduleCycle, cycleMs);
    }
  };

  scheduleCycle();

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
        timerId = undefined;
      }
      for (const osc of activeNodes) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // already stopped
        }
      }
      for (const gain of activeGains) {
        try {
          gain.disconnect();
        } catch {
          // already disconnected
        }
      }
      activeNodes.clear();
      activeGains.clear();
    },
    onEnded(cb) {
      endedCallback = cb;
    },
  };
}
