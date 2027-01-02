import { getCustomRingtoneBlob } from './customRingtoneDb';
import {
  CUSTOM_SOUND_PREFIX,
  DEFAULT_RINGTONE_CATALOG,
  SOUND_ID_NONE,
  SOUND_ID_STOP_PLAYING,
  resolvePublicUrl,
  type RingtoneEntry,
} from './ringtoneCatalog';
import { startSynthPattern, type SynthPlaybackHandle } from './synthFallback';

export type AutoplayListener = (blocked: boolean) => void;
export type PreviewListener = (activeSoundId: string | null) => void;

export interface AudioEngineDependencies {
  createAudioContext?: () => AudioContext;
  fetchImpl?: typeof fetch;
  loadCustomBlob?: (id: string) => Promise<Blob | null>;
  vibrate?: (pattern: number[]) => void;
  startSynth?: (
    ctx: AudioContext,
    destination: AudioNode,
    soundId: string,
    loop: boolean,
  ) => SynthPlaybackHandle;
  /** Max wait for AudioContext.resume(); Chrome leaves it pending without user activation. */
  resumeTimeoutMs?: number;
}

interface ActivePlayback {
  stop: () => void;
}

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.85;
  return Math.min(1, Math.max(0, volume));
}

function isSilentSoundId(soundId: string): boolean {
  return soundId === SOUND_ID_NONE || soundId === SOUND_ID_STOP_PLAYING;
}

// resume() can stay pending forever when autoplay is disallowed, so never await it unbounded.
async function resumeBounded(ctx: AudioContext, timeoutMs: number): Promise<void> {
  if (ctx.state === 'running') return;
  let timerId: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      ctx.resume().catch(() => undefined),
      new Promise<void>((resolve) => {
        timerId = globalThis.setTimeout(resolve, timeoutMs);
      }),
    ]);
  } finally {
    if (timerId !== undefined) globalThis.clearTimeout(timerId);
  }
}

export class ClockAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.85;

  private previewToken = 0;
  private activePreview: ActivePlayback | null = null;
  private activePreviewId: string | null = null;
  private previewAbortController: AbortController | null = null;
  private previewListeners = new Set<PreviewListener>();

  private ringToken = 0;
  private activeRinging: ActivePlayback | null = null;
  private pendingRingingSoundId: string | null = null;
  private pendingRingingCatalog: readonly RingtoneEntry[] =
    DEFAULT_RINGTONE_CATALOG;
  private vibrateIntervalId: ReturnType<typeof setInterval> | undefined;

  private autoplayBlocked = false;
  private autoplayListeners = new Set<AutoplayListener>();

  private readonly deps: Required<AudioEngineDependencies>;

  constructor(deps: AudioEngineDependencies = {}) {
    this.deps = {
      createAudioContext:
        deps.createAudioContext ??
        (() => {
          const Ctor =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext })
              .webkitAudioContext;
          return new Ctor();
        }),
      fetchImpl: deps.fetchImpl ?? ((input, init) => fetch(input, init)),
      loadCustomBlob: deps.loadCustomBlob ?? getCustomRingtoneBlob,
      vibrate:
        deps.vibrate ??
        ((pattern) => {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(pattern);
          }
        }),
      startSynth: deps.startSynth ?? startSynthPattern,
      resumeTimeoutMs: deps.resumeTimeoutMs ?? 400,
    };
  }

  private ensureGraph(): { ctx: AudioContext; gain: GainNode } | null {
    if (this.ctx && this.masterGain) {
      return { ctx: this.ctx, gain: this.masterGain };
    }
    try {
      const ctx = this.deps.createAudioContext();
      const gain = ctx.createGain();
      gain.gain.value = this.volume;
      gain.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = gain;
      return { ctx, gain };
    } catch {
      return null;
    }
  }

  getVolume(): number {
    return this.volume;
  }

  setVolume(volume: number): void {
    this.volume = clampVolume(volume);
    if (this.masterGain) {
      this.masterGain.gain.value = this.volume;
    }
  }

  isAutoplayBlocked(): boolean {
    return this.autoplayBlocked;
  }

  getActivePreviewId(): string | null {
    return this.activePreviewId;
  }

  subscribeActivePreview(listener: PreviewListener): () => void {
    this.previewListeners.add(listener);
    listener(this.activePreviewId);
    return () => {
      this.previewListeners.delete(listener);
    };
  }

  private setActivePreviewId(soundId: string | null): void {
    if (this.activePreviewId === soundId) return;
    this.activePreviewId = soundId;
    for (const listener of this.previewListeners) {
      listener(soundId);
    }
  }

  subscribeAutoplayBlocked(listener: AutoplayListener): () => void {
    this.autoplayListeners.add(listener);
    listener(this.autoplayBlocked);
    return () => {
      this.autoplayListeners.delete(listener);
    };
  }

  private setAutoplayBlocked(blocked: boolean): void {
    if (this.autoplayBlocked === blocked) return;
    this.autoplayBlocked = blocked;
    for (const listener of this.autoplayListeners) {
      listener(blocked);
    }
  }

  private startVibrationLoop(): void {
    this.stopVibrationLoop();
    this.deps.vibrate([500, 300, 500]);
    this.vibrateIntervalId = globalThis.setInterval(() => {
      this.deps.vibrate([500, 300, 500]);
    }, 1800);
  }

  private stopVibrationLoop(): void {
    if (this.vibrateIntervalId !== undefined) {
      globalThis.clearInterval(this.vibrateIntervalId);
      this.vibrateIntervalId = undefined;
    }
  }

  async unlockAndResume(): Promise<boolean> {
    const graph = this.ensureGraph();
    if (!graph) return false;
    try {
      await resumeBounded(graph.ctx, this.deps.resumeTimeoutMs);
      const unlocked = graph.ctx.state === 'running';
      if (unlocked) {
        this.setAutoplayBlocked(false);
        if (this.pendingRingingSoundId && !this.activeRinging) {
          const id = this.pendingRingingSoundId;
          const catalog = this.pendingRingingCatalog;
          this.pendingRingingSoundId = null;
          await this.startRinging(id, catalog);
        }
      }
      return unlocked;
    } catch {
      return false;
    }
  }

  attachUnlockListeners(): () => void {
    if (typeof window === 'undefined') return () => undefined;
    // Stay attached: the context can be re-suspended/interrupted later (e.g. iOS Safari).
    const onGesture = () => {
      if (this.ctx?.state === 'running' && !this.pendingRingingSoundId) return;
      void this.unlockAndResume();
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }

  private async resolveAudioBuffer(
    ctx: AudioContext,
    soundId: string,
    catalog: readonly RingtoneEntry[],
    signal?: AbortSignal,
  ): Promise<AudioBuffer | null> {
    if (soundId.startsWith(CUSTOM_SOUND_PREFIX)) {
      const customId = soundId.slice(CUSTOM_SOUND_PREFIX.length);
      try {
        const blob = await this.deps.loadCustomBlob(customId);
        if (!blob || signal?.aborted) return null;
        const raw = await blob.arrayBuffer();
        if (signal?.aborted) return null;
        return await ctx.decodeAudioData(raw.slice(0));
      } catch {
        return null;
      }
    }

    const entry = catalog.find((item) => item.id === soundId);
    if (!entry || !entry.hasAudioFile) {
      return null;
    }

    try {
      const response = await this.deps.fetchImpl(
        resolvePublicUrl(entry.file),
        signal ? { signal } : undefined,
      );
      if (!response.ok || signal?.aborted) return null;
      const raw = await response.arrayBuffer();
      if (signal?.aborted) return null;
      return await ctx.decodeAudioData(raw.slice(0));
    } catch {
      return null;
    }
  }

  private playBuffer(
    ctx: AudioContext,
    destination: AudioNode,
    buffer: AudioBuffer,
    loop: boolean,
    onEnded?: () => void,
  ): ActivePlayback {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(destination);
    let stopped = false;
    source.onended = () => {
      if (stopped) return;
      stopped = true;
      try {
        source.disconnect();
      } catch {
        // already disconnected
      }
      onEnded?.();
    };
    source.start(0);
    return {
      stop() {
        if (stopped) return;
        stopped = true;
        try {
          source.stop();
          source.disconnect();
        } catch {
          // already ended
        }
      },
    };
  }

  async previewSound(
    soundId: string,
    catalog: readonly RingtoneEntry[] = DEFAULT_RINGTONE_CATALOG,
  ): Promise<void> {
    const token = ++this.previewToken;
    this.previewAbortController?.abort();
    this.previewAbortController = null;
    this.activePreview?.stop();
    this.activePreview = null;

    if (isSilentSoundId(soundId)) {
      this.setActivePreviewId(null);
      return;
    }

    // Track loading/decoding synchronously so a rapid second tap cancels immediately.
    this.setActivePreviewId(soundId);

    const graph = this.ensureGraph();
    if (!graph) {
      if (token === this.previewToken) this.setActivePreviewId(null);
      return;
    }

    const abortController =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    this.previewAbortController = abortController;

    await resumeBounded(graph.ctx, this.deps.resumeTimeoutMs);
    if (token !== this.previewToken) return;

    const buffer = await this.resolveAudioBuffer(
      graph.ctx,
      soundId,
      catalog,
      abortController?.signal,
    );
    if (token !== this.previewToken) return;

    if (this.previewAbortController === abortController) {
      this.previewAbortController = null;
    }

    const onNaturalEnd = () => {
      if (token === this.previewToken) {
        this.activePreview = null;
        this.setActivePreviewId(null);
      }
    };

    if (buffer) {
      this.activePreview = this.playBuffer(
        graph.ctx,
        graph.gain,
        buffer,
        false,
        onNaturalEnd,
      );
    } else {
      const handle = this.deps.startSynth(
        graph.ctx,
        graph.gain,
        soundId,
        false,
      );
      handle.onEnded?.(onNaturalEnd);
      this.activePreview = handle;
    }
  }

  async togglePreview(
    soundId: string,
    catalog: readonly RingtoneEntry[] = DEFAULT_RINGTONE_CATALOG,
  ): Promise<boolean> {
    if (isSilentSoundId(soundId) || this.activePreviewId === soundId) {
      this.stopPreview();
      return false;
    }
    await this.previewSound(soundId, catalog);
    return this.activePreviewId === soundId;
  }

  stopPreview(): void {
    this.previewToken++;
    this.previewAbortController?.abort();
    this.previewAbortController = null;
    this.activePreview?.stop();
    this.activePreview = null;
    this.setActivePreviewId(null);
  }

  async startRinging(
    soundId: string,
    catalog: readonly RingtoneEntry[] = DEFAULT_RINGTONE_CATALOG,
  ): Promise<void> {
    this.stopPreview();
    const token = ++this.ringToken;
    this.activeRinging?.stop();
    this.activeRinging = null;
    this.pendingRingingSoundId = null;

    if (isSilentSoundId(soundId)) {
      this.stopVibrationLoop();
      this.setAutoplayBlocked(false);
      return;
    }

    const graph = this.ensureGraph();
    if (!graph) {
      this.setAutoplayBlocked(true);
      this.startVibrationLoop();
      return;
    }

    await resumeBounded(graph.ctx, this.deps.resumeTimeoutMs);
    if (token !== this.ringToken) return;

    // Treat 'suspended' and Safari's 'interrupted' alike: no audible output.
    if (graph.ctx.state !== 'running') {
      this.pendingRingingSoundId = soundId;
      this.pendingRingingCatalog = catalog;
      this.setAutoplayBlocked(true);
      this.startVibrationLoop();
      return;
    }

    this.setAutoplayBlocked(false);
    this.stopVibrationLoop();

    const buffer = await this.resolveAudioBuffer(graph.ctx, soundId, catalog);
    if (token !== this.ringToken) return;

    if (buffer) {
      this.activeRinging = this.playBuffer(graph.ctx, graph.gain, buffer, true);
    } else {
      this.activeRinging = this.deps.startSynth(
        graph.ctx,
        graph.gain,
        soundId,
        true,
      );
    }
  }

  stopRinging(): void {
    this.ringToken++;
    this.pendingRingingSoundId = null;
    this.activeRinging?.stop();
    this.activeRinging = null;
    this.stopVibrationLoop();
    this.setAutoplayBlocked(false);
  }

  stopAll(): void {
    this.stopPreview();
    this.stopRinging();
  }

  dispose(): void {
    this.stopAll();
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
      this.masterGain = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}

export const audioEngine = new ClockAudioEngine();
