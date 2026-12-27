import { afterEach, expect, it, vi } from 'vitest';
import { createAudio } from '../src/platform/audio';

afterEach(() => vi.useRealTimers());

function fixture(decodeAudioData?: (bytes: ArrayBuffer, done: (buffer: AudioBuffer) => void,
  fail: (reason: unknown) => void) => unknown) {
  const gain = { gain: { value: 1 }, connect: vi.fn() };
  const createBufferSource = vi.fn(() => ({ buffer: null, start: vi.fn(), connect: vi.fn(), disconnect: vi.fn() }));
  const context = {
    sampleRate: 8_000, destination: {}, resume: vi.fn(),
    createGain: vi.fn(() => gain), createBufferSource,
    createBuffer: vi.fn((_channels: number, length: number, sampleRate: number) => {
      const samples = new Float32Array(length);
      return { duration: length / sampleRate, getChannelData: () => samples };
    }),
    decodeAudioData,
  };
  const makeContext = vi.fn(() => context as unknown as AudioContext);
  return { audio: createAudio(makeContext), context, makeContext, gain };
}

const clip = { duration: 0.18 } as AudioBuffer;

it('decodes via a native callback even when the return value has no callable then', async () => {
  let complete!: (buffer: AudioBuffer) => void;
  const decode = vi.fn((_bytes, done) => { complete = done; return { then: 7 }; });
  const { audio } = fixture(decode);
  const bytes = new ArrayBuffer(8);
  const ready = audio.decode(bytes);
  complete(clip);
  await expect(ready).resolves.toBe(clip);
  expect(decode).toHaveBeenCalledWith(bytes, expect.any(Function), expect.any(Function));
});

it('supports Promise decoding and both callback and Promise failure', async () => {
  const data = new ArrayBuffer(8);
  const error = new Error('invalid bytes');
  await expect(fixture(() => Promise.resolve(clip)).audio.decode(data)).resolves.toBe(clip);
  await expect(fixture(() => Promise.reject(error)).audio.decode(data)).rejects.toBe(error);
  await expect(fixture((_bytes, _done, fail) => fail(error)).audio.decode(data)).rejects.toBe(error);
});

it('unlocks with a native void resume, mutes output, and disconnects a source after playback', () => {
  vi.useFakeTimers();
  const { audio, context, makeContext, gain } = fixture();
  expect(makeContext).not.toHaveBeenCalled();
  audio.unlock();
  expect(context.resume).toHaveBeenCalledOnce();
  audio.play(clip);
  const source = context.createBufferSource.mock.results[0].value;
  expect(source.buffer).toBe(clip);
  expect(source.connect).toHaveBeenCalledWith(gain);
  expect(source.start).toHaveBeenCalledOnce();
  audio.setMuted(true);
  expect(gain.gain.value).toBe(0);
  audio.play(clip);
  expect(context.createBufferSource).toHaveBeenCalledOnce();
  audio.setMuted(false);
  expect(gain.gain.value).toBe(1);
  vi.advanceTimersByTime(179);
  expect(source.disconnect).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(source.disconnect).toHaveBeenCalledOnce();
  expect(makeContext).toHaveBeenCalledOnce();
});

it('reuses an audible short synthetic effect and skips synthesis while muted', () => {
  vi.useFakeTimers();
  const { audio, context } = fixture();
  audio.setMuted(true);
  audio.pop();
  expect(context.createBuffer).not.toHaveBeenCalled();
  audio.setMuted(false);
  audio.pop();
  audio.pop();
  expect(context.createBuffer).toHaveBeenCalledOnce();
  const buffer = context.createBuffer.mock.results[0].value;
  expect(buffer.duration).toBeCloseTo(0.09);
  const samples: Float32Array = buffer.getChannelData();
  expect(samples.some(sample => Math.abs(sample) > 0.01)).toBe(true);
  expect(context.createBufferSource.mock.results.map(({ value }) => value.buffer)).toEqual([buffer, buffer]);
  vi.runAllTimers();
});

it('continues silently when no audio context can be opened', async () => {
  const audio = createAudio(() => { throw new Error('unsupported'); });
  expect(() => { audio.unlock(); audio.pop(); audio.play(clip); audio.setMuted(true); }).not.toThrow();
  await expect(audio.decode(new ArrayBuffer(8))).rejects.toThrow('Audio unavailable');
});
