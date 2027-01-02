import type { FontPresetId, ThemeColors, ThemePresetId } from "@/lib/study/types";

export type ThemePreset = {
  id: Exclude<ThemePresetId, "custom">;
  name: string;
  subtitle: string;
  colors: ThemeColors;
};

export type FontPreset = {
  id: FontPresetId;
  name: string;
  subtitle: string;
  sans: string;
  serif: string;
};

export const FONT_PRESETS: FontPreset[] = [
  {
    id: "system",
    name: "System",
    subtitle: "Crisp native Windows look (Segoe UI)",
    sans: '"Segoe UI", ui-sans-serif, system-ui, -apple-system, sans-serif',
    serif: '"Segoe UI", ui-sans-serif, system-ui, -apple-system, sans-serif',
  },
  {
    id: "editorial",
    name: "Editorial",
    subtitle: "Georgia headings & Segoe UI body",
    sans: '"Segoe UI", ui-sans-serif, system-ui, sans-serif',
    serif: 'Georgia, "Cambria", ui-serif, serif',
  },
  {
    id: "modern",
    name: "Clean Sans",
    subtitle: "Minimal Calibri / Arial pairing",
    sans: '"Calibri", "Arial", ui-sans-serif, system-ui, sans-serif',
    serif: '"Calibri", "Arial", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: "classic",
    name: "Classic Serif",
    subtitle: "Traditional paper exam style",
    sans: '"Cambria", "Times New Roman", Georgia, serif',
    serif: '"Cambria", "Times New Roman", Georgia, serif',
  },
  {
    id: "mono",
    name: "Monospace",
    subtitle: "Technical Consolas / Cascadia look",
    sans: '"Cascadia Code", "Consolas", ui-monospace, monospace',
    serif: '"Cascadia Code", "Consolas", ui-monospace, monospace',
  },
  {
    id: "warm",
    name: "Rounded",
    subtitle: "Original bundled Fraunces + Outfit",
    sans: '"Outfit", ui-sans-serif, system-ui, sans-serif',
    serif: '"Fraunces", ui-serif, Georgia, serif',
  },
];

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "mono",
    name: "Black & White",
    subtitle: "Crisp plain monochrome (default)",
    colors: {
      paper: "#ffffff",
      sheet: "#f5f5f5",
      ink: "#111111",
      cover: "#0a0a0a",
      accent: "#111111",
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
  return luminance(bg) > 0.179 ? "#111111" : "#ffffff";
}

export function resolveThemeColors(presetId: ThemePresetId, custom: ThemeColors): ThemeColors {
  if (presetId === "custom") return custom;
  return THEME_PRESETS.find((p) => p.id === presetId)?.colors ?? THEME_PRESETS[0]!.colors;
}

export function resolveFontPreset(fontId: FontPresetId): FontPreset {
  return FONT_PRESETS.find((f) => f.id === fontId) ?? FONT_PRESETS[0]!;
}

export function applyTheme(
  presetId: ThemePresetId,
  custom: ThemeColors,
  fontId: FontPresetId = "system",
  darkMode = false,
): void {
  if (typeof document === "undefined") return;
  const base = resolveThemeColors(presetId, custom);
  const font = resolveFontPreset(fontId);
  const baseIsDark = luminance(base.paper) < 0.35;
  const colors: ThemeColors =
    darkMode && !baseIsDark
      ? {
          paper: mixHex("#0f1012", base.accent, 0.05),
          sheet: mixHex("#18191d", base.accent, 0.08),
          ink: "#f3f3f5",
          cover: mixHex("#090a0c", base.cover, 0.25),
          accent:
            luminance(base.accent) < 0.08
              ? "#f2f2f2"
              : luminance(base.accent) < 0.16
                ? mixHex(base.accent, "#ffffff", 0.32)
                : base.accent,
        }
      : base;
  const isDarkPaper = luminance(colors.paper) < 0.35;
  const root = document.documentElement.style;

  const muted = mixHex(colors.ink, colors.paper, isDarkPaper ? 0.38 : 0.42);
  const line = mixHex(colors.paper, colors.ink, isDarkPaper ? 0.18 : 0.12);
  const coverIsDark = luminance(colors.cover) < 0.45;
  const coverRaise = coverIsDark
    ? mixHex(colors.cover, "#ffffff", 0.12)
    : mixHex(colors.cover, "#000000", 0.08);
  const coverMuted = coverIsDark
    ? mixHex(colors.cover, "#f5f5f5", 0.72)
    : mixHex(colors.cover, "#111111", 0.62);
  const coverText = coverIsDark ? "#f5f5f5" : "#111111";
  const accentDeep = mixHex(colors.accent, "#000000", 0.18);
  const accentInk = contrastInk(colors.accent);

  root.setProperty("--font-sans", font.sans);
  root.setProperty("--font-serif", font.serif);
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
