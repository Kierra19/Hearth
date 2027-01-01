import type { ThemeColors, ThemePresetId } from "@/lib/study/types";

export type ThemePreset = {
  id: Exclude<ThemePresetId, "custom">;
  name: string;
  subtitle: string;
  colors: ThemeColors;
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "hearth",
    name: "Hearth",
    subtitle: "Warm parchment & espresso",
    colors: {
      paper: "#f3eee6",
      sheet: "#fbf7f0",
      ink: "#221e1a",
      cover: "#2a2420",
      accent: "#9a4318",
    },
  },
  {
    id: "hof",
    name: "HoF · Flamescion",
    subtitle: "Charcoal ember, gold & solar vermilion",
    colors: {
      paper: "#f7efeb",
      sheet: "#fffaf7",
      ink: "#241614",
      cover: "#1e1214",
      accent: "#c23616",
    },
  },
  {
    id: "dottore",
    name: "Dottore",
    subtitle: "Harbinger navy, frost white & lab teal",
    colors: {
      paper: "#ebf1f5",
      sheet: "#f8fbfd",
      ink: "#141f2d",
      cover: "#142136",
      accent: "#1c748c",
    },
  },
  {
    id: "sage",
    name: "Matcha",
    subtitle: "Soft linen, forest slate & moss",
    colors: {
      paper: "#eef1eb",
      sheet: "#f8faf6",
      ink: "#1d241c",
      cover: "#232e24",
      accent: "#3f6e49",
    },
  },
  {
    id: "midnight",
    name: "Midnight",
    subtitle: "Dark obsidian slate & warm amber",
    colors: {
      paper: "#17181c",
      sheet: "#212329",
      ink: "#edece8",
      cover: "#101114",
      accent: "#d97736",
    },
  },
];

export const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function hexToRgb(hex: string): [number, number, number] {
  const clean = HEX_RE.test(hex) ? hex.slice(1) : "000000";
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, "0")}${clamp(g).toString(16).padStart(2, "0")}${clamp(b)
    .toString(16)
    .padStart(2, "0")}`;
}

function mixHex(a: string, b: string, weightB: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(ar + (br - ar) * w, ag + (bg - ag) * w, ab + (bb - ab) * w);
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrastInk(bg: string): string {
  return luminance(bg) > 0.179 ? "#1b1815" : "#fff8f2";
}

export function resolveThemeColors(presetId: ThemePresetId, custom: ThemeColors): ThemeColors {
  if (presetId === "custom") return custom;
  return THEME_PRESETS.find((p) => p.id === presetId)?.colors ?? THEME_PRESETS[0]!.colors;
}

export function applyTheme(presetId: ThemePresetId, custom: ThemeColors): void {
  if (typeof document === "undefined") return;
  const colors = resolveThemeColors(presetId, custom);
  const isDarkPaper = luminance(colors.paper) < 0.35;
  const root = document.documentElement.style;

  const muted = mixHex(colors.ink, colors.paper, isDarkPaper ? 0.38 : 0.32);
  const line = mixHex(colors.paper, colors.ink, isDarkPaper ? 0.16 : 0.1);
  const coverIsDark = luminance(colors.cover) < 0.45;
  const coverRaise = coverIsDark
    ? mixHex(colors.cover, "#ffffff", 0.1)
    : mixHex(colors.cover, "#000000", 0.08);
  const coverMuted = coverIsDark
    ? mixHex(colors.cover, "#f5f1ec", 0.76)
    : mixHex(colors.cover, "#1b1815", 0.65);
  const coverText = coverIsDark ? "#f6f2ec" : "#1e1a16";
  const accentDeep = mixHex(colors.accent, "#000000", 0.18);
  const accentInk = contrastInk(colors.accent);

  root.setProperty("--color-paper", colors.paper);
  root.setProperty("--color-sheet", colors.sheet);
  root.setProperty("--color-ink", colors.ink);
  root.setProperty("--color-muted", muted);
  root.setProperty("--color-line", line);
  root.setProperty("--color-cover", colors.cover);
  root.setProperty("--color-cover-raise", coverRaise);
  root.setProperty("--color-cover-muted", coverMuted);
  root.setProperty("--color-cover-text", coverText);
  root.setProperty("--color-accent", colors.accent);
  root.setProperty("--color-accent-deep", accentDeep);
  root.setProperty("--color-accent-ink", accentInk);
  root.setProperty(
    "--color-good",
    isDarkPaper ? "#5ec98f" : "#1b5c3a",
  );
  root.setProperty(
    "--color-good-soft",
    isDarkPaper ? "#193326" : "#e5f2ea",
  );
  root.setProperty(
    "--color-bad",
    isDarkPaper ? "#f0857d" : "#8f312b",
  );
  root.setProperty(
    "--color-bad-soft",
    isDarkPaper ? "#3a201f" : "#f8e8e5",
  );

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", colors.cover);
}
