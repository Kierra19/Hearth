import { getAudioObjectUrl } from "@/lib/study/audio-store";

export type AmbientKind = "off" | "rain" | "brown" | "crackle" | "custom";

export const AMBIENT_OPTIONS: { id: AmbientKind; label: string; hint: string }[] = [
  { id: "off", label: "Off", hint: "Silence" },
  { id: "rain", label: "Soft rain", hint: "Filtered Web Audio rain (0 MB)" },
  { id: "brown", label: "Brown noise", hint: "Deep warm focus hum (0 MB)" },
  { id: "crackle", label: "Cozy crackle", hint: "Subtle hearth fire texture (0 MB)" },
  { id: "custom", label: "Custom track", hint: "Plays your uploaded ambient clip" },
];

let ctx: AudioContext | null = null;
let noiseSource: AudioBufferSourceNode | null = null;
let masterGain: GainNode | null = null;
let customAudio: HTMLAudioElement | null = null;
let customUrl: string | null = null;
let currentKind: AmbientKind = "off";
let currentTrackId: string | undefined;

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

export function stopAmbient(): void {
  if (noiseSource) {
    try {
      noiseSource.stop();
      noiseSource.disconnect();
    } catch {
      // Already stopped.
    }
    noiseSource = null;
  }
  if (masterGain) {
    try {
      masterGain.disconnect();
    } catch {
      // Already disconnected.
    }
    masterGain = null;
  }
  if (customAudio) {
    try {
      customAudio.pause();
      customAudio.src = "";
    } catch {
      // Ignore cleanup errors.
    }
    customAudio = null;
  }
  if (customUrl) {
    URL.revokeObjectURL(customUrl);
    customUrl = null;
  }
  currentKind = "off";
  currentTrackId = undefined;
}

function buildNoiseBuffer(audioCtx: AudioContext, kind: "rain" | "brown" | "crackle"): AudioBuffer {
  const seconds = 3;
  const length = audioCtx.sampleRate * seconds;
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);

  if (kind === "brown") {
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  if (kind === "crackle") {
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.015 * white) / 1.015;
      const pop = Math.random() < 0.0009 ? (Math.random() * 2 - 1) * 0.9 : 0;
      data[i] = last * 1.9 + pop;
    }
    return buffer;
  }

  // rain (pink-ish filtered noise)
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = (b0 + b1 + b2 + white * 0.06) * 1.4;
  }
  return buffer;
}

export function setAmbientVolume(volume0to100: number): void {
  const vol = Math.max(0, Math.min(1, volume0to100 / 100));
  if (masterGain && ctx) {
    masterGain.gain.setTargetAtTime(vol * 0.18, ctx.currentTime, 0.05);
  }
  if (customAudio) {
    customAudio.volume = vol;
  }
}

export async function applyAmbient(
  kind: AmbientKind,
  volume0to100: number,
  trackId?: string,
): Promise<void> {
  if (kind === "off") {
    stopAmbient();
    return;
  }
  if (kind === currentKind && (kind !== "custom" || trackId === currentTrackId)) {
    setAmbientVolume(volume0to100);
    return;
  }
  stopAmbient();
  const vol = Math.max(0, Math.min(1, volume0to100 / 100));
  if (kind === "custom") {
    if (!trackId) return;
    const url = await getAudioObjectUrl(trackId);
    if (!url) return;
    customUrl = url;
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = vol;
    customAudio = audio;
    currentKind = "custom";
    currentTrackId = trackId;
    void audio.play().catch(() => {});
    return;
  }

  const audioCtx = ensureCtx();
  if (!audioCtx) return;
  const source = audioCtx.createBufferSource();
  source.buffer = buildNoiseBuffer(audioCtx, kind);
  source.loop = true;

  const filter = audioCtx.createBiquadFilter();
  if (kind === "rain") {
    filter.type = "lowpass";
    filter.frequency.value = 1800;
  } else if (kind === "brown") {
    filter.type = "lowpass";
    filter.frequency.value = 420;
  } else {
    filter.type = "lowpass";
    filter.frequency.value = 1200;
  }

  const gain = audioCtx.createGain();
  gain.gain.value = vol * 0.18;

  source.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  source.start();

  noiseSource = source;
  masterGain = gain;
  currentKind = kind;
}
