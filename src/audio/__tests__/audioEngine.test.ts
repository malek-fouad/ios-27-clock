import { describe, expect, it, vi } from 'vitest';
import { ClockAudioEngine } from '../audioEngine';
import {
  SOUND_ID_NONE,
  SOUND_ID_STOP_PLAYING,
  type RingtoneEntry,
} from '../ringtoneCatalog';

function createFakeAudioContext(initialState: AudioContextState = 'running') {
  let state: AudioContextState = initialState;
  const masterGain = {
    gain: { value: 1 },
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  const bufferSources: Array<{
    buffer: unknown;
    loop: boolean;
    onended: (() => void) | null;
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];

  const ctx = {
    get state() {
      return state;
    },
    setState(next: AudioContextState) {
      state = next;
    },
    destination: {},
    createGain: vi.fn(() => masterGain),
    createBufferSource: vi.fn(() => {
      const source = {
        buffer: null as unknown,
        loop: false,
        onended: null as (() => void) | null,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        disconnect: vi.fn(),
      };
      bufferSources.push(source);
      return source;
    }),
    decodeAudioData: vi.fn(async () => ({ duration: 2 }) as unknown as AudioBuffer),
    resume: vi.fn(async () => {
      state = 'running';
    }),
    close: vi.fn(async () => {
      state = 'closed';
    }),
  };

  return {
    ctx: ctx as unknown as AudioContext,
    rawCtx: ctx,
    masterGain,
    bufferSources,
  };
}

describe('ClockAudioEngine', () => {
  it('clamps and applies volume directly to dedicated master GainNode', async () => {
    const fake = createFakeAudioContext();
    const synthStop = vi.fn();
    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      startSynth: () => ({ stop: synthStop }),
    });

    engine.setVolume(0.35);
    expect(engine.getVolume()).toBe(0.35);

    await engine.previewSound('radar');
    expect(fake.masterGain.gain.value).toBe(0.35);

    engine.setVolume(2);
    expect(engine.getVolume()).toBe(1);
    expect(fake.masterGain.gain.value).toBe(1);

    engine.setVolume(-0.5);
    expect(engine.getVolume()).toBe(0);
    expect(fake.masterGain.gain.value).toBe(0);
    engine.dispose();
  });

  it('stops previous preview before starting next preview and stops on stopPreview()', async () => {
    const fake = createFakeAudioContext();
    const stops: Array<ReturnType<typeof vi.fn>> = [];
    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      startSynth: () => {
        const stop = vi.fn();
        stops.push(stop);
        return { stop };
      },
    });

    await engine.previewSound('reflection-default');
    expect(stops).toHaveLength(1);
    expect(stops[0]).not.toHaveBeenCalled();

    await engine.previewSound('little-bird');
    expect(stops).toHaveLength(2);
    expect(stops[0]).toHaveBeenCalledTimes(1);
    expect(stops[1]).not.toHaveBeenCalled();

    engine.stopPreview();
    expect(stops[1]).toHaveBeenCalledTimes(1);
    engine.dispose();
  });

  it('discards stale async preview loads when superseded by a newer call', async () => {
    const fake = createFakeAudioContext();
    let resolveFirst: ((value: Response) => void) | undefined;
    const fetchImpl = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFirst = resolve;
        }),
    ) as unknown as typeof fetch;
    const synthStart = vi.fn(() => ({ stop: vi.fn() }));
    const catalog: RingtoneEntry[] = [
      {
        id: 'radial',
        name: 'Radial',
        group: 'modern',
        file: '/audio/radial.mp3',
        hasAudioFile: true,
      },
      {
        id: 'radar',
        name: 'Radar',
        group: 'classic',
        file: '/audio/radar.mp3',
        hasAudioFile: false,
      },
    ];

    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      fetchImpl,
      startSynth: synthStart,
    });

    const first = engine.previewSound('radial', catalog);
    await engine.previewSound('radar', catalog);

    resolveFirst?.({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    } as Response);
    await first;

    expect(fake.bufferSources).toHaveLength(0);
    expect(synthStart).toHaveBeenCalledTimes(1);
    expect(synthStart).toHaveBeenCalledWith(
      fake.ctx,
      fake.masterGain,
      'radar',
      false,
    );
    engine.dispose();
  });

  it('produces zero playback for none and stop-playing', async () => {
    const fake = createFakeAudioContext();
    const synthStart = vi.fn(() => ({ stop: vi.fn() }));
    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      startSynth: synthStart,
    });

    await engine.previewSound(SOUND_ID_NONE);
    await engine.previewSound(SOUND_ID_STOP_PLAYING);
    await engine.startRinging(SOUND_ID_NONE);
    await engine.startRinging(SOUND_ID_STOP_PLAYING);

    expect(synthStart).not.toHaveBeenCalled();
    expect(fake.bufferSources).toHaveLength(0);
    engine.dispose();
  });

  it('falls back to synthesized pattern when local mp3 is absent or fetch fails', async () => {
    const fake = createFakeAudioContext();
    const synthStart = vi.fn(() => ({ stop: vi.fn() }));
    const fetchImpl = vi.fn(async () => ({ ok: false }) as Response) as unknown as typeof fetch;

    const catalog: RingtoneEntry[] = [
      {
        id: 'missing',
        name: 'Missing',
        group: 'modern',
        file: '/audio/missing.mp3',
        hasAudioFile: false,
      },
      {
        id: 'broken',
        name: 'Broken',
        group: 'modern',
        file: '/audio/broken.mp3',
        hasAudioFile: true,
      },
    ];

    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      fetchImpl,
      startSynth: synthStart,
    });

    await engine.previewSound('missing', catalog);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(synthStart).toHaveBeenCalledTimes(1);

    await engine.previewSound('broken', catalog);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(synthStart).toHaveBeenCalledTimes(2);
    engine.dispose();
  });

  it('surfaces autoplayBlocked and triggers vibration when AudioContext stays suspended, then recovers on unlockAndResume()', async () => {
    const fake = createFakeAudioContext('suspended');
    // First resume keeps context suspended to simulate strict autoplay block
    fake.rawCtx.resume.mockImplementationOnce(async () => undefined);
    const vibrate = vi.fn();
    const synthStart = vi.fn(() => ({ stop: vi.fn() }));
    const blockedStates: boolean[] = [];

    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      vibrate,
      startSynth: synthStart,
    });

    const unsub = engine.subscribeAutoplayBlocked((b) => blockedStates.push(b));

    await engine.startRinging('radar');
    expect(engine.isAutoplayBlocked()).toBe(true);
    expect(vibrate).toHaveBeenCalledWith([500, 300, 500]);
    expect(synthStart).not.toHaveBeenCalled();

    const unlocked = await engine.unlockAndResume();
    expect(unlocked).toBe(true);
    expect(engine.isAutoplayBlocked()).toBe(false);
    expect(synthStart).toHaveBeenCalledTimes(1);
    expect(synthStart).toHaveBeenCalledWith(
      fake.ctx,
      fake.masterGain,
      'radar',
      true,
    );
    expect(blockedStates).toEqual([false, true, false]);

    unsub();
    engine.dispose();
  });

  it('does not hang when AudioContext.resume() never settles (Chrome without user activation)', async () => {
    const fake = createFakeAudioContext('suspended');
    fake.rawCtx.resume.mockImplementation(() => new Promise<void>(() => undefined));
    const vibrate = vi.fn();
    const synthStart = vi.fn(() => ({ stop: vi.fn() }));
    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      vibrate,
      startSynth: synthStart,
      resumeTimeoutMs: 10,
    });

    await engine.startRinging('radar');
    expect(engine.isAutoplayBlocked()).toBe(true);
    expect(vibrate).toHaveBeenCalled();
    expect(synthStart).not.toHaveBeenCalled();

    engine.stopRinging();
    expect(engine.isAutoplayBlocked()).toBe(false);
    engine.dispose();
  });

  it('treats an interrupted (non-running) context as blocked instead of playing into silence', async () => {
    const fake = createFakeAudioContext('interrupted' as AudioContextState);
    fake.rawCtx.resume.mockImplementation(async () => undefined);
    const synthStart = vi.fn(() => ({ stop: vi.fn() }));
    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      vibrate: vi.fn(),
      startSynth: synthStart,
      resumeTimeoutMs: 10,
    });

    await engine.startRinging('radar');
    expect(engine.isAutoplayBlocked()).toBe(true);
    expect(synthStart).not.toHaveBeenCalled();
    engine.dispose();
  });

  it('toggles preview play/stop/replay on repeated taps and switches cleanly to another tone', async () => {
    const fake = createFakeAudioContext();
    const stops: Array<ReturnType<typeof vi.fn>> = [];
    const seen: Array<string | null> = [];
    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      startSynth: () => {
        const stop = vi.fn();
        stops.push(stop);
        return { stop };
      },
    });
    const unsub = engine.subscribeActivePreview((id) => seen.push(id));

    expect(await engine.togglePreview('radial')).toBe(true);
    expect(engine.getActivePreviewId()).toBe('radial');
    expect(stops).toHaveLength(1);
    expect(stops[0]).not.toHaveBeenCalled();

    // Second tap stops playback while clearing activePreviewId
    expect(await engine.togglePreview('radial')).toBe(false);
    expect(engine.getActivePreviewId()).toBeNull();
    expect(stops[0]).toHaveBeenCalledTimes(1);

    // Third tap replays
    expect(await engine.togglePreview('radial')).toBe(true);
    expect(engine.getActivePreviewId()).toBe('radial');
    expect(stops).toHaveLength(2);

    // Switching to another tone stops previous and plays new
    expect(await engine.togglePreview('little-bird')).toBe(true);
    expect(engine.getActivePreviewId()).toBe('little-bird');
    expect(stops[1]).toHaveBeenCalledTimes(1);
    expect(stops[2]).not.toHaveBeenCalled();

    expect(seen).toEqual([null, 'radial', null, 'radial', 'little-bird']);
    unsub();
    engine.dispose();
  });

  it('clears activePreviewId on natural buffer onended so the next tap plays immediately', async () => {
    const fake = createFakeAudioContext();
    const fetchImpl = vi.fn(
      async () =>
        ({
          ok: true,
          arrayBuffer: async () => new ArrayBuffer(8),
        }) as Response,
    ) as unknown as typeof fetch;
    const catalog: RingtoneEntry[] = [
      {
        id: 'radial',
        name: 'Radial',
        group: 'modern',
        file: '/audio/radial.mp3',
        hasAudioFile: true,
      },
    ];
    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      fetchImpl,
    });

    expect(await engine.togglePreview('radial', catalog)).toBe(true);
    expect(fake.bufferSources).toHaveLength(1);
    expect(engine.getActivePreviewId()).toBe('radial');

    // Simulate clip finishing naturally
    fake.bufferSources[0]!.onended?.();
    expect(engine.getActivePreviewId()).toBeNull();

    // Next tap starts playback immediately (no double-tap needed)
    expect(await engine.togglePreview('radial', catalog)).toBe(true);
    expect(fake.bufferSources).toHaveLength(2);
    engine.dispose();
  });

  it('aborts in-flight fetch on second tap and prevents overlap during rapid spam taps', async () => {
    const fake = createFakeAudioContext();
    const pending: Array<{
      signal?: AbortSignal;
      resolve: (r: Response) => void;
    }> = [];
    const fetchImpl = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((resolve) => {
          pending.push({ signal: init?.signal ?? undefined, resolve });
        }),
    ) as unknown as typeof fetch;
    const catalog: RingtoneEntry[] = [
      {
        id: 'radial',
        name: 'Radial',
        group: 'modern',
        file: '/audio/radial.mp3',
        hasAudioFile: true,
      },
      {
        id: 'buoyant',
        name: 'Buoyant',
        group: 'reflection',
        file: '/audio/buoyant.mp3',
        hasAudioFile: true,
      },
    ];
    const engine = new ClockAudioEngine({
      createAudioContext: () => fake.ctx,
      fetchImpl,
    });

    // First tap enters fetch; second tap cancels & aborts it while in flight
    const p1 = engine.togglePreview('radial', catalog);
    await Promise.resolve();
    expect(pending).toHaveLength(1);
    const p2 = engine.togglePreview('radial', catalog);
    expect(engine.getActivePreviewId()).toBeNull();
    expect(pending[0]?.signal?.aborted).toBe(true);

    // Spam additional rapid taps ending on stop
    const promises = [
      p1,
      p2,
      engine.togglePreview('radial', catalog),
      engine.togglePreview('buoyant', catalog),
      engine.togglePreview('radial', catalog),
      engine.togglePreview('buoyant', catalog),
      engine.togglePreview('buoyant', catalog),
    ];

    expect(engine.getActivePreviewId()).toBeNull();

    // Resolve all stale fetches out of order
    for (let i = pending.length - 1; i >= 0; i--) {
      pending[i]!.resolve({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(8),
      } as Response);
    }
    await Promise.all(promises);

    // Zero buffer sources created, zero lingering preview playback
    expect(fake.bufferSources).toHaveLength(0);
    expect(engine.getActivePreviewId()).toBeNull();
    engine.dispose();
  });
});
