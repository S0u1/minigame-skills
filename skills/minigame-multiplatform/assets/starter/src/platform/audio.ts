import type { AudioPort } from './types';

export function createAudio(makeContext: () => AudioContext | null): AudioPort {
  let context: AudioContext | null = null;
  let output: GainNode | undefined;
  let popBuffer: AudioBuffer | undefined;
  let muted = false;

  function getContext() {
    try { return context ??= makeContext(); }
    catch { return null; }
  }

  function play(buffer: AudioBuffer) {
    if (muted) return;
    const ctx = getContext();
    if (!ctx) return;

    let source: AudioBufferSourceNode | undefined;
    const disconnect = () => {
      try { source?.disconnect(); } catch { /* Optional audio. */ }
    };
    try {
      if (!output) {
        const gain = ctx.createGain();
        gain.gain.value = 1;
        gain.connect(ctx.destination);
        output = gain;
      }
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(output);
      source.start();
      // Some hosts do not provide a reliable ended event on buffer sources.
      const duration = Number.isFinite(buffer.duration) ? Math.max(0, buffer.duration) : 0;
      setTimeout(disconnect, duration * 1_000 + 50);
    } catch {
      disconnect();
    }
  }

  return {
    setMuted(value) {
      muted = value;
      try { if (output) output.gain.value = muted ? 0 : 1; }
      catch { /* Optional audio. */ }
    },
    unlock() {
      const ctx = getContext();
      if (!ctx) return;
      try { void Promise.resolve(ctx.resume()).catch(() => {}); }
      catch { /* Optional audio. */ }
    },
    play,
    pop() {
      if (muted) return;
      const ctx = getContext();
      if (!ctx) return;
      try {
        if (!popBuffer) {
          const length = Math.max(1, Math.round(ctx.sampleRate * 0.09));
          const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
          const samples = buffer.getChannelData(0);
          let phase = 0;
          for (let i = 0; i < samples.length; i++) {
            const progress = i / samples.length;
            phase += 2 * Math.PI * (520 - 340 * progress) / ctx.sampleRate;
            const envelope = Math.min(1, progress * 20) * (1 - progress) ** 2;
            samples[i] = Math.sin(phase) * envelope * 0.32;
          }
          popBuffer = buffer;
        }
        play(popBuffer);
      } catch { /* Optional audio. */ }
    },
    decode(bytes) {
      const ctx = getContext();
      if (!ctx) return Promise.reject(new Error('Audio unavailable'));
      return new Promise<AudioBuffer>((resolve, reject) => {
        const result: unknown = ctx.decodeAudioData(bytes, resolve, reject);
        const pending = result as PromiseLike<AudioBuffer> | null | undefined;
        // Native hosts may return void or an object while invoking the callback later.
        if (typeof pending?.then === 'function') void pending.then(resolve, reject);
      });
    },
  };
}
