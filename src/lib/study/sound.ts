let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

function beep(freq: number, durationMs: number, volume = 0.06, delayMs = 0): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationMs / 1000 + 0.02);
  } catch {
    // Ignore audio errors cleanly.
  }
}

export function playSound(kind: "correct" | "wrong" | "done"): void {
  if (kind === "correct") {
    beep(587.33, 95, 0.055, 0);
    beep(880, 120, 0.05, 70);
  } else if (kind === "wrong") {
    beep(246.94, 140, 0.055, 0);
    beep(196, 160, 0.045, 90);
  } else {
    beep(523.25, 110, 0.05, 0);
    beep(659.25, 110, 0.05, 90);
    beep(783.99, 180, 0.055, 180);
  }
}
