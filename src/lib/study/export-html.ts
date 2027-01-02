import type { Deck } from "@/lib/study/types";

const AMP = "&";

function esc(value: string): string {
  return value
    .replaceAll(AMP, `${AMP}amp;`)
    .replaceAll("<", `${AMP}lt;`)
    .replaceAll(">", `${AMP}gt;`)
    .replaceAll('"', `${AMP}quot;`)
    .replaceAll("'", `${AMP}#39;`);
}

export function reviewerHtml(deck: Deck): string {
  const sections = deck.sections
    .map((section) => {
      const points = section.points.map((point) => `<li>${esc(point)}</li>`).join("");
      const remember = section.remember
        ? `<p class="remember">${esc(section.remember)}</p>`
        : "";
      return `<section><h2>${esc(section.heading)}</h2><p>${esc(section.summary)}</p>${
        points ? `<ul>${points}</ul>` : ""
      }${remember}</section>`;
    })
    .join("");
  const questions = deck.questions
    .map((question, index) => {
      const choices =
        question.choices.length > 0
          ? `<ul>${question.choices.map((choice) => `<li>${esc(choice)}</li>`).join("")}</ul>`
          : "";
      return `<article><h3>${index + 1}. ${esc(question.prompt)}</h3>${choices}<p class="answer"><b>Answer.</b> ${esc(
        question.answer,
      )}</p>${question.explanation ? `<p>${esc(question.explanation)}</p>` : ""}</article>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(deck.title)} — reviewer</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0 auto; max-width: 42rem; padding: 2.5rem 1.25rem 4rem; font: 1.05rem/1.55 Georgia, serif; color: #221e1a; background: #fbf7f0; }
  h1 { font-size: 2.2rem; line-height: 1.1; margin-bottom: 0.25rem; }
  .kicker { letter-spacing: 0.08em; text-transform: uppercase; font: 0.75rem/1.4 system-ui, sans-serif; color: #5e564e; }
  section, article { border-top: 1px solid #e4dacd; padding: 1.1rem 0; }
  h2 { font-size: 1.4rem; margin: 0 0 0.4rem; }
  ul { padding-left: 1.2rem; }
  .remember { border-left: 3px solid #9a4318; padding-left: 0.75rem; font-style: italic; }
  .answer { margin-bottom: 0.2rem; }
  @media print { body { background: white; } }
</style>
<p class="kicker">${esc(deck.subject)}</p>
<h1>${esc(deck.title)}</h1>
<p>${esc(deck.overview)}</p>
${sections}
<h2>Question bank</h2>
${questions || "<p>No questions stored.</p>"}
</html>`;
}

export function deckJson(deck: Deck): string {
  return JSON.stringify(deck, null, 2);
}

export type SaveOutcome = "saved" | "cancelled";

function isTauriDesktop(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function filtersFor(filename: string): { name: string; extensions: string[] }[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".json")) {
    return [{ name: "JSON file", extensions: ["json"] }];
  }
  if (lower.endsWith(".html") || lower.endsWith(".htm")) {
    return [{ name: "HTML document", extensions: ["html", "htm"] }];
  }
  if (lower.endsWith(".txt")) {
    return [{ name: "Text file", extensions: ["txt"] }];
  }
  if (lower.endsWith(".svg")) {
    return [{ name: "SVG image", extensions: ["svg"] }];
  }
  return [{ name: "All files", extensions: ["*"] }];
}

function browserDownload(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Defer revoking so slower browsers/WebView2 don't cancel the blob download mid-stream.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadText(
  filename: string,
  content: string,
  type: string,
): Promise<SaveOutcome> {
  if (isTauriDesktop()) {
    const [{ save }, { writeTextFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const targetPath = await save({
      defaultPath: filename,
      filters: filtersFor(filename),
    });
    if (!targetPath) {
      return "cancelled";
    }
    await writeTextFile(targetPath, content);
    return "saved";
  }
  browserDownload(filename, content, type);
  return "saved";
}

export function slug(value: string): string {
  const clean = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return clean || "hearth";
}

export function cramSheetHtml(title: string, decks: Deck[]): string {
  const body = decks
    .map((deck) => {
      const blocks = deck.sections
        .map((section) => {
          const remember = section.remember
            ? `<p class="remember"><b>Remember:</b> ${esc(section.remember)}</p>`
            : "";
          const keyPoints = section.points.slice(0, 6).map((p) => `<li>${esc(p)}</li>`).join("");
          return `<div class="sec"><h3>${esc(section.heading)}</h3>${remember}${keyPoints ? `<ul>${keyPoints}</ul>` : ""}</div>`;
        })
        .join("");
      return `<section><h2>${esc(deck.title)}</h2><p class="sub">${esc(deck.subject)} · ${deck.questions.length} Qs</p>${blocks}</section>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} — cram sheet</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0 auto; max-width: 54rem; padding: 1.5rem 1.25rem 3rem; font: 0.92rem/1.45 system-ui, sans-serif; color: #1a1816; background: #fff; }
  h1 { font-size: 1.7rem; margin: 0 0 0.25rem; }
  .meta { color: #666; font-size: 0.8rem; margin: 0 0 1rem; }
  .grid { column-count: 2; column-gap: 1.25rem; }
  @media (max-width: 700px) { .grid { column-count: 1; } }
  section { break-inside: avoid; border: 1px solid #ddd; border-radius: 10px; padding: 0.75rem 0.9rem; margin-bottom: 1rem; }
  h2 { font-size: 1.05rem; margin: 0; }
  .sub { font-size: 0.72rem; color: #666; margin: 0.1rem 0 0.5rem; }
  .sec { border-top: 1px solid #eee; padding-top: 0.45rem; margin-top: 0.45rem; }
  h3 { font-size: 0.85rem; margin: 0 0 0.25rem; }
  .remember { background: #f8f4ed; border-left: 3px solid #9a4318; padding: 0.25rem 0.5rem; margin: 0.2rem 0 0.35rem; font-size: 0.8rem; }
  ul { margin: 0.2rem 0 0; padding-left: 1.1rem; font-size: 0.8rem; }
  li { margin-bottom: 0.15rem; }
  @media print { body { padding: 0.5cm; } }
</style>
<h1>${esc(title)}</h1>
<p class="meta">Printable Cram Sheet · ${decks.length} deck${decks.length === 1 ? "" : "s"} · Generated by Hearth</p>
<div class="grid">${body || "<p>No sections yet.</p>"}</div>
</html>`;
}

export function summaryCardSvg(input: {
  title: string;
  seat: string;
  score: number;
  total: number;
  durationSec: number;
  bestStreak: number;
  luckyGuesses?: number;
  dateLabel: string;
}): string {
  const pct = input.total > 0 ? Math.round((input.score / input.total) * 100) : 0;
  const mins = Math.floor(input.durationSec / 60);
  const secs = input.durationSec % 60;
  const timeText = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  const lucky = input.luckyGuesses ?? 0;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="440" viewBox="0 0 800 440">
  <rect width="800" height="440" rx="28" fill="#111111"/>
  <rect x="28" y="28" width="744" height="384" rx="20" fill="#1a1a1a" stroke="#2f2f2f" stroke-width="2"/>
  <text x="64" y="84" fill="#a3a3a3" font-family="system-ui, sans-serif" font-size="16" font-weight="600" letter-spacing="2">HEARTH · STUDY SUMMARY</text>
  <text x="64" y="132" fill="#f5f5f5" font-family="Georgia, serif" font-size="36" font-weight="700">${esc(input.title.slice(0, 34))}</text>
  <text x="64" y="164" fill="#a3a3a3" font-family="system-ui, sans-serif" font-size="16">${esc(input.seat)} · ${esc(input.dateLabel)}</text>
  <text x="64" y="274" fill="#ffffff" font-family="Georgia, serif" font-size="88" font-weight="700">${pct}%</text>
  <text x="64" y="310" fill="#a3a3a3" font-family="system-ui, sans-serif" font-size="20">${input.score} / ${input.total} correct</text>
  <rect x="440" y="200" width="290" height="58" rx="12" fill="#242424"/>
  <text x="462" y="236" fill="#e5e5e5" font-family="system-ui, sans-serif" font-size="18">Time: <tspan font-weight="700">${esc(timeText)}</tspan></text>
  <rect x="440" y="272" width="290" height="58" rx="12" fill="#242424"/>
  <text x="462" y="308" fill="#e5e5e5" font-family="system-ui, sans-serif" font-size="18">Best streak: <tspan font-weight="700">${input.bestStreak}</tspan></text>
  ${lucky > 0 ? `<text x="64" y="366" fill="#d4a373" font-family="system-ui, sans-serif" font-size="15">Lucky guesses to review: ${lucky}</text>` : `<text x="64" y="366" fill="#737373" font-family="system-ui, sans-serif" font-size="15">100% offline · hearth</text>`}
</svg>`;
}
