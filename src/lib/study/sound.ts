export type SoundPackId = "chime" | "marimba" | "pop" | "tick" | "retro";

export type SoundCueKind = "correct" | "wrong" | "done" | "flip";

export type CustomSounds = {
  correct?: string;
  wrong?: string;
  done?: string;
};

export const SOUND_PACKS: { id: SoundPackId; name: string; hint: string }[] = [
  { id: "chime", name: "Chime", hint: "Soft sine bells (default)" },
  { id: "marimba", name: "Marimba", hint: "Warm wooden triangle notes" },
  { id: "pop", name: "Soft Pop", hint: "Quick gentle bubble taps" },
  { id: "tick", name: "Crisp Tick", hint: "Minimal subtle clicks" },
  { id: "retro", name: "Retro 8-bit", hint: "Classic square-wave arcade tones" },
];

export const MAX_SOUND_BYTES = 2 * 1024 * 1024; // 2 MB cap per custom clip

export function isValidAudioDataUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  return /^data:audio\/(mpeg|mp3|wav|x-wav|ogg|webm|mp4);base64,[A-Za-z0-9+/=]+$/.test(value);
}

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  durationMs: number,
  type: OscillatorType,
  gainPeak: number,
  delayMs = 0,
): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(Math.max(0.0001, gainPeak), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationMs / 1000 + 0.02);
  } catch {
    // Ignore audio errors cleanly.
  }
}

export type PlaySoundOptions = {
  pack?: SoundPackId;
  volume?: number; // 0..100
  customSounds?: CustomSounds;
  streak?: number;
};

export function playSound(kind: SoundCueKind, options: PlaySoundOptions = {}): void {
  const vol = Math.max(0, Math.min(1, (options.volume ?? 70) / 100));
  if (vol <= 0) return;

  // Prefer user-uploaded clip when present
  const customUrl =
    kind !== "flip" ? options.customSounds?.[kind] : undefined;
  if (customUrl && isValidAudioDataUrl(customUrl)) {
    try {
      const audio = new Audio(customUrl);
      audio.volume = vol;
      void audio.play().catch(() => {
        playSynth(kind, options.pack ?? "chime", vol, options.streak ?? 0);
      });
      return;
    } catch {
      // Fall back to synth
    }
  }

  playSynth(kind, options.pack ?? "chime", vol, options.streak ?? 0);
}

function playSynth(kind: SoundCueKind, pack: SoundPackId, vol: number, streak = 0): void {
  const pitchBoost = kind === "correct" && streak >= 3 ? Math.pow(1.045, Math.min(streak - 2, 10)) : 1;
  const g = vol * 0.1;
  const wave: OscillatorType =
    pack === "marimba"
      ? "triangle"
      : pack === "retro"
        ? "square"
        : "sine";
  const gAdj = pack === "retro" ? g * 0.45 : g;

  if (kind === "flip") {
    tone(pack === "tick" ? 900 : 420, 45, wave, gAdj * 0.55, 0);
    return;
  }

  if (pack === "tick") {
    if (kind === "correct") {
      tone(1040 * pitchBoost, 35, "sine", gAdj * 0.7, 0);
    } else if (kind === "wrong") {
      tone(280, 70, "triangle", gAdj * 0.7, 0);
    } else {
      tone(880, 40, "sine", gAdj * 0.65, 0);
      tone(1174, 55, "sine", gAdj * 0.7, 65);
    }
    return;
  }

  if (pack === "pop") {
    if (kind === "correct") {
      tone(520 * pitchBoost, 65, "sine", gAdj * 0.9, 0);
      tone(740 * pitchBoost, 70, "sine", gAdj * 0.8, 45);
    } else if (kind === "wrong") {
      tone(260, 85, "sine", gAdj * 0.9, 0);
      tone(190, 95, "sine", gAdj * 0.7, 55);
    } else {
      tone(523, 60, "sine", gAdj * 0.8, 0);
      tone(659, 60, "sine", gAdj * 0.8, 55);
      tone(784, 90, "sine", gAdj * 0.9, 110);
    }
    return;
  }

  if (kind === "correct") {
    tone(587.33 * pitchBoost, pack === "marimba" ? 80 : 95, wave, gAdj * 0.85, 0);
    tone(880 * pitchBoost, pack === "marimba" ? 110 : 120, wave, gAdj * 0.75, 70);
  } else if (kind === "wrong") {
    tone(246.94, 130, wave, gAdj * 0.8, 0);
    tone(196, 150, wave, gAdj * 0.65, 85);
  } else {
    tone(523.25, 105, wave, gAdj * 0.75, 0);
    tone(659.25, 105, wave, gAdj * 0.75, 85);
    tone(783.99, 175, wave, gAdj * 0.85, 170);
  }
}
