export type KeybindAction =
  | "palette"
  | "fullscreen"
  | "check"
  | "flag"
  | "flip"
  | "flashAgain"
  | "flashGotIt"
  | "flashUndo";

export type KeybindMap = Record<KeybindAction, string>;

export const DEFAULT_KEYBINDS: KeybindMap = {
  palette: "Ctrl+k",
  fullscreen: "F11",
  check: "Enter",
  flag: "f",
  flip: " ",
  flashAgain: "1",
  flashGotIt: "2",
  flashUndo: "z",
};

export const KEYBIND_LABELS: { action: KeybindAction; label: string; scope: string }[] = [
  { action: "palette", label: "Open Quick Jump palette", scope: "Global" },
  { action: "fullscreen", label: "Toggle fullscreen", scope: "Global" },
  { action: "check", label: "Check answer / Next question", scope: "Quiz" },
  { action: "flag", label: "Flag or unflag question", scope: "Quiz & Flashcards" },
  { action: "flip", label: "Flip flashcard", scope: "Flashcards" },
  { action: "flashAgain", label: "Rate flashcard: Again", scope: "Flashcards" },
  { action: "flashGotIt", label: "Rate flashcard: Got it", scope: "Flashcards" },
  { action: "flashUndo", label: "Undo last flashcard rating", scope: "Flashcards" },
];

export function formatKeyEvent(event: KeyboardEvent): string | null {
  const key = event.key;
  if (key === "Control" || key === "Shift" || key === "Alt" || key === "Meta") {
    return null;
  }
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push("Ctrl");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey && key.length > 1) parts.push("Shift");
  const normalized = key.length === 1 ? (key === " " ? " " : key.toLowerCase()) : key;
  parts.push(normalized);
  return parts.join("+");
}

export function matchesKeybind(event: KeyboardEvent, binding: string): boolean {
  if (!binding) return false;
  const combo = formatKeyEvent(event);
  if (!combo) return false;
  return combo.toLowerCase() === binding.toLowerCase();
}

export function displayKeybind(binding: string): string {
  if (!binding) return "Unbound";
  return binding
    .split("+")
    .map((part) => {
      if (part === " ") return "Space";
      if (part.length === 1) return part.toUpperCase();
      return part;
    })
    .join(" + ");
}
